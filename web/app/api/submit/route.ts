import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAirports, type Airport } from "@/src/lib/airports";
import { callGateway } from "@/src/lib/gateway";
import { allow, clientIp } from "@/src/lib/ratelimit";
import { getRateCard } from "@/src/lib/ratecard-cache";
import { buildDetailRows, buildSubmissionRow, computeSubmission, rateCardVersion, roundedKg } from "@/src/lib/rows";
import { submissionSchema } from "@/src/lib/schema";
import { verifyTurnstile } from "@/src/lib/turnstile";

const APP_VERSION = process.env.npm_package_version ?? "1.0.0";
const ATTEMPTS = 3; // 1 percobaan + 2 retry. Aman karena append idempoten per submissionId.

function jakartaNow(): string {
  return new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "T") + "+07:00";
}

export async function POST(req: Request) {
  if (!allow(`submit:${clientIp(req)}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  const raw = (await req.json().catch(() => null)) as
    | { submissionId?: string; turnstileToken?: string; honeypot?: string; payload?: unknown }
    | null;
  if (!raw) return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });

  // Honeypot terisi berarti bot. Balas seolah berhasil, tanpa menyimpan apa pun.
  if (raw.honeypot) return NextResponse.json({ ok: true, ignored: true });

  if (!(await verifyTurnstile(raw.turnstileToken ?? "", clientIp(req)))) {
    return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
  }

  const parsed = submissionSchema.safeParse(raw.payload);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid input", issues: parsed.error.issues }, { status: 422 });
  }

  // getAirports() hanya dibutuhkan untuk menyelesaikan segmen penerbangan. Untuk kiriman
  // darat/hotel saja, memanggilnya berarti membaca ~4000 baris dari Apps Script tanpa guna —
  // dan, karena getAirports() TIDAK punya fallback snapshot seperti getRateCard(), satu
  // gangguan gateway dulu bisa menggagalkan kiriman yang sama sekali tidak memuat pesawat.
  // Keduanya dibungkus: kegagalan jadi 503 terkendali, bukan 500 mentah.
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

  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await callGateway<{ written: number; duplicate: boolean }>("append", body);
      return NextResponse.json({
        ok: true,
        submissionId: id,
        duplicate: res.duplicate,
        // Angka yang SAMA dengan yang ditulis ke sheet (lihat roundedKg di rows.ts), bukan
        // hasil hitungan mentah: layar Result tidak boleh menampilkan total yang berbeda
        // dari baris Submissions, dan bagian-bagiannya harus menjumlah persis ke totalnya.
        result: roundedKg(computed),
      });
    } catch (err) {
      lastError = err;
    }
  }
  console.error("[submit] gagal setelah", ATTEMPTS, "percobaan:", lastError);
  return NextResponse.json({ ok: false, error: "Not saved yet" }, { status: 502 });
}
