import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Tiket submit: bukti "Turnstile untuk klien ini SUDAH ditanyakan ke Cloudflare dan lolos",
 * ditandatangani HMAC oleh server kita sendiri sehingga /api/submit bisa memeriksanya lokal
 * tanpa panggilan jaringan apa pun.
 *
 * Ini murni soal latensi, bukan pelonggaran pemeriksaan: panggilan siteverify ke Cloudflare
 * tetap terjadi persis seperti dulu, cuma dipindah ke saat token tiba dari widget (tamu masih
 * membaca ringkasan) alih-alih saat ia menekan Submit lalu menunggu. Isi tiket bukan PII:
 * hanya IP pemiliknya dan waktu kedaluwarsa.
 */

// Selebar mungkin waktu wajar tamu duduk di layar Review sebelum klik Submit. Lebih pendek
// berisiko tiket mati di bawah tamu yang membaca pelan (ia lalu jatuh ke jalur lama dan
// menunggu seperti sebelumnya); lebih panjang memperlebar jendela pakai-ulang yang dicatat
// di /api/submit.
const TTL_MS = 10 * 60 * 1000;

/**
 * Tanpa SUBMIT_TICKET_SECRET, seluruh fitur ini mati dan semua verifikasi kembali ke jalur
 * lama (token mentah diperiksa saat submit). Sengaja opsional: deployment yang belum mengisi
 * env ini tidak boleh rusak, cuma tidak dapat jalur cepatnya.
 */
export function ticketSigningEnabled(): boolean {
  return Boolean(process.env.SUBMIT_TICKET_SECRET);
}

export function signTicket(ip: string): string {
  const secret = process.env.SUBMIT_TICKET_SECRET;
  if (!secret) throw new Error("SUBMIT_TICKET_SECRET belum diisi");
  // "anon" bukan IP sungguhan (lihat clientIp di ratelimit.ts) -- kalau diterbitkan, satu tiket
  // berlaku untuk SEMUA pemanggil yang juga jatuh ke "anon", karena verifyTicket menyamakan
  // string ini apa adanya. Pemanggil saat ini (verify-turnstile/route.ts) sudah menyaring ini
  // lebih dulu; dijaga lagi di sini supaya pemanggil lain di masa depan tidak lupa.
  if (ip === "anon") throw new Error("tidak menerbitkan tiket untuk IP anon");
  const encoded = Buffer.from(JSON.stringify({ ip, exp: Date.now() + TTL_MS })).toString("base64url");
  const mac = createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${mac}`;
}

export function verifyTicket(ticket: string, ip: string): boolean {
  const secret = process.env.SUBMIT_TICKET_SECRET;
  if (!secret || !ticket) return false;

  // base64url tidak pernah memuat titik, jadi tiket yang sah PERSIS dua bagian. Tiga bagian
  // berarti cacat -- jangan diam-diam mengabaikan sisanya.
  const parts = ticket.split(".");
  if (parts.length !== 2) return false;
  const [encoded, mac] = parts;
  if (!encoded || !mac) return false;

  const expected = createHmac("sha256", secret).update(encoded).digest("base64url");
  // Dibandingkan sebagai byte MENTAH dari string base64url-nya, bukan hasil decode-nya:
  // decoder base64url Node itu longgar (karakter di luar alfabet diabaikan, padding opsional),
  // sehingga string yang berbeda bisa decode ke byte yang sama -- membandingkan hasil decode
  // akan menerima tanda tangan yang sebenarnya tidak identik. Panjang yang berbeda membuat
  // timingSafeEqual MELEMPAR, bukan membocorkan info lewat waktu; itu ditangkap dan dihitung
  // sebagai tidak valid.
  try {
    if (!timingSafeEqual(Buffer.from(mac, "utf8"), Buffer.from(expected, "utf8"))) return false;
  } catch {
    return false;
  }

  // Tanda tangan cocok -> isinya pasti buatan kita sendiri. Tetap diurai defensif: JSON.parse
  // bisa mengembalikan null/angka, dan membaca field dari null akan melempar.
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString());
  } catch {
    return false;
  }
  if (!payload || typeof payload !== "object") return false;

  const { ip: ticketIp, exp } = payload as { ip?: unknown; exp?: unknown };
  if (typeof exp !== "number" || Date.now() > exp) return false;
  return ticketIp === ip;
}
