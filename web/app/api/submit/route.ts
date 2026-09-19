import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { getAirports, type Airport } from "@/src/lib/airports";
import { callGateway } from "@/src/lib/gateway";
import { allow, clientIp } from "@/src/lib/ratelimit";
import { getRateCard } from "@/src/lib/ratecard-cache";
import { buildDetailRows, buildSubmissionRow, computeSubmission, rateCardVersion, roundedKg } from "@/src/lib/rows";
import { submissionSchema } from "@/src/lib/schema";
import { verifyTicket } from "@/src/lib/submitTicket";
import { verifyTurnstile } from "@/src/lib/turnstile";

/**
 * Batas umur function di Vercel, dan ini LOAD-BEARING: pekerjaan after() di bawah ikut dihitung
 * ke jatah yang sama, jamnya TIDAK berhenti walau tamu sudah dibalas. Dengan default (10 detik
 * saat Fluid compute mati), penulisan ke Apps Script -- terukur 6-25 detik sekali panggil --
 * akan dipotong di tengah jalan: tamu melihat layar berhasil, barisnya tidak pernah mendarat,
 * dan tidak ada yang tahu. Angka 120 menutup worst case ~5 percobaan lambat + jeda retry.
 *
 * Syaratnya Fluid compute AKTIF di project Vercel (plan Hobby mengizinkan sampai 300 detik
 * dengan fluid; tanpa fluid plafonnya tetap 10 detik dan setelan ini tidak menolong).
 * Di bawah fluid, tagihan dihitung dari CPU aktif -- menunggu I/O Apps Script tidak mahal.
 */
export const maxDuration = 120;

const APP_VERSION = process.env.npm_package_version ?? "1.0.0";
// 1 percobaan + 4 retry. Retry bisa menyisakan dua baris Staging dengan submissionId sama
// (mis. baris sudah mendarat tapi responsnya hilang), dan itu aman: saat diproses, dedup
// append_ di Apps Script membuat baris kedua jadi no-op.
//
// 5, bukan 3: kegagalan yang benar-benar terukur di stress test itu rebutan lock Apps Script
// yang sesaat, bukan gangguan panjang. Karena semua ini jalan di background (tamu sudah dibalas),
// memperpanjang jendela retry sampai ~4 detik itu gratis dari sisi tamu dan menurunkan peluang
// kiriman hilang diam-diam -- satu-satunya mode gagal yang tidak pernah dilihat siapa pun.
const ATTEMPTS = 5;

function jakartaNow(): string {
  return new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "T") + "+07:00";
}

export async function POST(req: Request) {
  // 60/menit per IP: di event fisik satu IP = seluruh ruangan (NAT WiFi venue), dan submit
  // paling sering menumpuk bersamaan begitu sesi selesai. Lihat tests/event-capacity.test.ts.
  if (!allow(`submit:${clientIp(req)}`, 60, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  const raw = (await req.json().catch(() => null)) as
    | { submissionId?: string; turnstileToken?: string; ticket?: string; honeypot?: string; payload?: unknown }
    | null;
  if (!raw) return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });

  // Honeypot terisi berarti bot. Balas seolah berhasil, tanpa menyimpan apa pun.
  if (raw.honeypot) return NextResponse.json({ ok: true, ignored: true });

  // Kill-switch darurat. Verifikasi bot tidak boleh jadi satu-satunya hal yang bisa menjatuhkan
  // seluruh acara: kalau di lokasi ternyata challenges.cloudflare.com diblok firewall venue,
  // SEMUA tamu mentok di layar terakhir setelah mengisi semuanya. Dibalik lewat env var di
  // dashboard Vercel (TURNSTILE_REQUIRED=false), lalu deployment baru harus dibuat sebelum
  // nilainya aktif. Default tetap wajib --
  // hanya string "false" yang mematikannya, jadi salah ketik tidak diam-diam membuka gerbang.
  if (process.env.TURNSTILE_REQUIRED !== "false") {
    const ip = clientIp(req);
    // Tiket lokal DULU: kalau sah, Cloudflare tidak perlu ditanya lagi karena pertanyaannya sudah
    // dijawab di /api/verify-turnstile selagi tamu membaca ringkasan. Tamu yang mengklik lebih
    // cepat dari pre-verifikasi datang tanpa tiket dan jatuh ke jalur lama: token mentah,
    // diperiksa sekarang.
    //
    // Trade-off yang disengaja: tiket ini TIDAK sekali pakai (tidak ada penyimpanan yang mencatat
    // tiket sudah ditukar), berbeda dari token Turnstile mentah yang ditolak Cloudflare pada
    // pemakaian kedua -- dalam 10 menit, dari IP yang sama, satu tiket bisa mengesahkan lebih dari
    // satu kiriman. Dibendung rate limit per-IP di atas, bukan proteksi sekali pakai penuh.
    let verified = verifyTicket(raw.ticket ?? "", ip);
    if (!verified) {
      const verdict = await verifyTurnstile(raw.turnstileToken ?? "", ip);
      // GAGAL-TERTUTUP, termasuk untuk "unreachable". Melewatkannya otomatis akan mematikan
      // proteksi bot selama seluruh gangguan tanpa ada manusia yang memutuskan, dan baris spam
      // yang lolos mengotori dataset yang diaudit. Satu-satunya jalan keluar adalah kill-switch
      // di atas, yang dibalik secara sadar. Statusnya tetap dibedakan di log karena operator
      // butuh tahu ini gangguan jaringan -- bukan Cloudflare menilai tamunya bot -- untuk
      // memutuskan apakah kill-switch itu perlu dibalik.
      if (verdict === "unreachable") {
        console.warn(
          "[submit] Cloudflare tidak terjangkau, kiriman DITOLAK untuk IP", ip,
          "-- kalau ini terus terjadi saat event, set TURNSTILE_REQUIRED=false di env Vercel",
        );
      }
      verified = verdict === "pass";
    }
    if (!verified) {
      return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
    }
  }

  const parsed = submissionSchema.safeParse(raw.payload);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid input", issues: parsed.error.issues }, { status: 422 });
  }

  // getRateCard() dan getAirports() sekarang dibekukan saat build (lihat ratecard-cache.ts
  // dan airports.ts) -- tidak lagi memanggil gateway, jadi try/catch ini murni jaga-jaga
  // (mis. kalau SNAPSHOT_ROWS suatu saat rusak) alih-alih 500 mentah.
  let rc: Awaited<ReturnType<typeof getRateCard>>;
  let airports: Airport[];
  try {
    [rc, airports] = await Promise.all([
      getRateCard(),
      parsed.data.flights.length > 0 ? getAirports() : Promise.resolve<Airport[]>([]),
    ]);
  } catch (err) {
    console.error("[submit] gagal memuat rate card / bandara:", err);
    return NextResponse.json({ ok: false, error: "Service temporarily unavailable" }, { status: 503 });
  }

  // Hitung ulang di server. Angka apa pun yang dikirim browser diabaikan.
  // computeSubmission bisa MELEMPAR untuk input yang lolos zod tapi semantiknya
  // tidak valid (mis. kode IATA yang tidak ada di tabel bandara). Ini titik pertama
  // input publik mencapai fungsi itu, jadi bungkus supaya lemparannya jadi 422
  // terkendali -- bukan 500 tak terkendali yang bisa menjebak baris "belum tentu
  // tersimpan" tanpa penjelasan.
  let computed: ReturnType<typeof computeSubmission>;
  try {
    computed = computeSubmission(parsed.data, rc, airports);
  } catch (err) {
    console.error("[submit] payload lolos schema tapi ditolak saat dihitung:", err);
    return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 422 });
  }

  const id = raw.submissionId && /^[\w-]{8,64}$/.test(raw.submissionId) ? raw.submissionId : randomUUID();
  const at = jakartaNow();
  const body = {
    submissionId: id,
    rows: buildDetailRows(id, at, parsed.data, computed, APP_VERSION, rateCardVersion(rc)),
    summary: buildSubmissionRow(id, at, parsed.data, computed, APP_VERSION),
  };

  // Optimistic: tamu dibalas SEGERA begitu input lolos verifikasi & hitungan selesai (keduanya
  // cepat, lokal). Penulisan sungguhan ke Apps Script (`stage`) dijadwalkan lewat after() supaya
  // jalan SETELAH respons terkirim -- tamu tidak pernah menunggu Apps Script, dan kalau Apps
  // Script sedang lambat/rebutan lock, itu tidak lagi terasa sebagai jeda di layar.
  //
  // Konsekuensi yang disengaja: kalau ketiga percobaan di background tetap gagal, baris itu
  // BENAR-BENAR tidak tersimpan dan tamu tidak pernah tahu -- tidak ada UI retry/error yang
  // ditunjukkan ke tamu awam yang tidak akan paham harus berbuat apa. Kegagalan itu cuma
  // tercatat lewat console.error (log Vercel) untuk ditindaklanjuti manual.
  after(async () => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        // `stage`, bukan `append`: gateway cuma menulis SATU baris mentah ke tab Staging.
        // Validasi penuh, dedup, dan penulisan Details+Submissions dikerjakan Apps Script
        // sendiri lewat trigger satu menitnya.
        await callGateway<{ staged: boolean; submissionId: string }>("stage", body);
        return;
      } catch (err) {
        lastError = err;
        // Jeda sebelum retry: lock Apps Script yang dipakai `stage` sama dengan yang dipakai
        // `append` di dalam trigger flushStaging-nya sendiri. Tanpa jeda, 3 percobaan beruntun
        // bisa jatuh di jendela sibuk yang sama persis dan gagal semua walau sistemnya sehat --
        // cuma soal antre giliran lock, bukan gangguan nyata.
        if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      }
    }
    console.error("[submit] gagal setelah", ATTEMPTS, "percobaan di background, submissionId:", id, lastError);
  });

  return NextResponse.json({
    ok: true,
    submissionId: id,
    // Angka yang SAMA dengan yang (nanti) ditulis ke sheet (lihat roundedKg di rows.ts), bukan
    // hasil hitungan mentah: layar Result tidak boleh menampilkan total yang berbeda dari baris
    // Submissions, dan bagian-bagiannya harus menjumlah persis ke totalnya.
    result: roundedKg(computed),
  });
}
