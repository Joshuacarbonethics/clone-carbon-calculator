import "server-only";

const ENDPOINT = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * `unreachable` sengaja dipisah dari `fail`: yang satu penilaian Cloudflare ("token ini tidak
 * sah"), yang satu lagi gangguan di sisi KAMI (jaringan Vercel tidak bisa menghubungi Cloudflare,
 * atau Cloudflare balas 5xx). Menyamakan keduanya berarti menolak tamu yang sudah benar-benar
 * menyelesaikan tantangan cuma karena jaringan sedang bermasalah -- lihat /api/submit.
 */
export type TurnstileVerdict = "pass" | "fail" | "unreachable";

export async function verifyTurnstile(token: string, ip?: string): Promise<TurnstileVerdict> {
  if (!token) return "fail";
  const secret = process.env.TURNSTILE_SECRET_KEY;
  // Secret kosong itu salah konfigurasi kita sendiri, bukan gangguan sesaat -- "unreachable"
  // (yang diperlakukan lolos) akan membuat deploy tanpa secret diam-diam berjalan tanpa
  // verifikasi sama sekali. Tetap "fail" supaya salah konfigurasi ketahuan.
  if (!secret) return "fail";
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await fetch(ENDPOINT, { method: "POST", body: form });
    if (res.status >= 500) return "unreachable";
    const data = (await res.json()) as { success?: boolean };
    return data.success === true ? "pass" : "fail";
  } catch {
    return "unreachable";
  }
}
