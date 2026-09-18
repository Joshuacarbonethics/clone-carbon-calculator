import { NextResponse } from "next/server";
import { allow, clientIp } from "@/src/lib/ratelimit";
import { signTicket, ticketSigningEnabled } from "@/src/lib/submitTicket";
import { verifyTurnstile } from "@/src/lib/turnstile";

/**
 * Menukar token Turnstile dengan tiket pendek bertanda tangan, dipanggil layar Review begitu
 * widget selesai (tamu biasanya masih membaca ringkasan). Pemeriksaan ke Cloudflare-nya SAMA
 * dengan yang dulu terjadi di /api/submit -- cuma tidak lagi di dalam detik-detik tunggu
 * setelah tamu menekan Submit.
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  // Satu panggilan Cloudflare per request, kelas biaya yang sama dengan /api/geocode dan
  // /api/distance. Normalnya satu tamu cuma butuh sekali (atau beberapa kali kalau ia
  // menyelesaikan tantangan ulang) -- tapi di event fisik satu IP menampung seluruh ruangan
  // (NAT WiFi venue), jadi jatahnya disamakan dengan /api/submit. Lihat
  // tests/event-capacity.test.ts.
  if (!allow(`verify-turnstile:${ip}`, 60, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  // Tanpa secret, tidak ada tiket yang bisa dibuat -- dan penting: siteverify JANGAN dipanggil
  // di sini. Token Turnstile SEKALI PAKAI; menukarnya sekarang tanpa bisa membalas tiket akan
  // membakar token yang sebentar lagi dikirim ke /api/submit, sehingga submit itu pasti gagal.
  // Pulang lebih awal membuat fitur ini benar-benar no-op saat env belum diisi.
  //
  // ip === "anon" berarti clientIp() tidak menemukan x-forwarded-for (proxy yang tidak
  // menyetelnya, atau deploy tanpa proxy) -- kalau tiket tetap diterbitkan, SEMUA pengunjung
  // ber-IP "anon" akan lolos memakainya, karena pengecekan tiket di /api/submit menyamakan
  // string IP, bukan alamat asli. Sama seperti secret kosong, ini juga harus pulang lebih awal
  // sebelum siteverify dipanggil.
  if (!ticketSigningEnabled() || ip === "anon") return NextResponse.json({ ok: true });

  // `as` hanya berlaku saat kompilasi. Body JSON `null` lolos dari .catch() (parse-nya
  // berhasil), lalu destructuring null melempar TypeError -> 500 tak terkendali. Pola dua
  // baris yang sama sudah dipakai di /api/revalidate, /api/geocode, dan /api/distance.
  const parsed = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const token = parsed && typeof parsed.token === "string" ? parsed.token : "";
  if (!token) return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });

  const verdict = await verifyTurnstile(token, ip);
  if (verdict === "fail") {
    return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
  }
  // "unreachable": jaringan kita tidak sampai ke Cloudflare. Tidak menerbitkan tiket (tiket =
  // bukti sudah diverifikasi, dan itu belum terjadi), tapi juga tidak menggagalkan apa pun --
  // tamu lanjut tanpa tiket dan /api/submit yang memutuskan lewat token mentah. Satu titik
  // keputusan fail-open, bukan dua.
  if (verdict === "unreachable") return NextResponse.json({ ok: true });

  // IP dikunci ke dalam tiket memakai clientIp yang SAMA dengan yang dipakai /api/submit,
  // jadi tiket ini tidak berguna dari alamat lain.
  return NextResponse.json({ ok: true, ticket: signTicket(ip) });
}
