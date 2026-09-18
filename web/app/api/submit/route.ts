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

const APP_VERSION = process.env.npm_package_version ?? "1.0.0";
// 1 percobaan + 2 retry. Retry bisa menyisakan dua baris Staging dengan submissionId sama
// (mis. baris sudah mendarat tapi responsnya hilang), dan itu aman: saat diproses, dedup
// append_ di Apps Script membuat baris kedua jadi no-op.
const ATTEMPTS = 3;

function jakartaNow(): string {
  return new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "T") + "+07:00";
}

export async function POST(req: Request) {
  if (!allow(`submit:${clientIp(req)}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  const raw = (await req.json().catch(() => null)) as
    | { submissionId?: string; turnstileToken?: string; ticket?: string; honeypot?: string; payload?: unknown }
    | null;
  if (!raw) return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });

  // Honeypot terisi berarti bot. Balas seolah berhasil, tanpa menyimpan apa pun.
  if (raw.honeypot) return NextResponse.json({ ok: true, ignored: true });

  // Tiket lokal DULU: kalau sah, Cloudflare tidak perlu ditanya lagi karena pertanyaannya sudah
  // dijawab di /api/verify-turnstile selagi tamu membaca ringkasan (|| memang short-circuit --
  // itu inti percepatannya). Tamu yang mengklik lebih cepat dari pre-verifikasi datang tanpa
  // tiket dan jatuh ke jalur lama persis seperti sebelumnya: token mentah, diperiksa sekarang.
  //
  // Trade-off yang disengaja: tiket ini TIDAK sekali pakai (tidak ada penyimpanan yang mencatat
  // tiket sudah ditukar), berbeda dari token Turnstile mentah yang ditolak Cloudflare pada
  // pemakaian kedua -- dalam 10 menit, dari IP yang sama, satu tiket bisa mengesahkan lebih dari
  // satu kiriman. Dibendung rate limit per-IP di atas, bukan proteksi sekali pakai penuh.
  const verified =
    verifyTicket(raw.ticket ?? "", clientIp(req)) ||
    (await verifyTurnstile(raw.turnstileToken ?? "", clientIp(req)));
  if (!verified) {
    return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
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
