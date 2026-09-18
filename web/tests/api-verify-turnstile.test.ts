import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyTurnstile, allow, clientIp } = vi.hoisted(() => ({
  verifyTurnstile: vi.fn(),
  allow: vi.fn(),
  clientIp: vi.fn(),
}));

vi.mock("@/src/lib/turnstile", () => ({ verifyTurnstile }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp }));

// submitTicket SENGAJA tidak di-mock: tiket yang dibalas route ini harus benar-benar bisa
// diperiksa verifyTicket yang sama dengan yang dipakai /api/submit.
import { POST } from "@/app/api/verify-turnstile/route";
import { verifyTicket } from "@/src/lib/submitTicket";

const SECRET = "rahasia-uji-yang-cukup-panjang";
const IP = "203.0.113.7";

const req = (body: unknown) =>
  new Request("http://localhost/api/verify-turnstile", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  process.env.SUBMIT_TICKET_SECRET = SECRET;
  verifyTurnstile.mockReset();
  verifyTurnstile.mockResolvedValue("pass");
  allow.mockReset();
  allow.mockReturnValue(true);
  clientIp.mockReset();
  clientIp.mockReturnValue(IP);
});

afterEach(() => {
  delete process.env.SUBMIT_TICKET_SECRET;
});

describe("POST /api/verify-turnstile", () => {
  it("token sah -> 200 dengan tiket yang benar-benar lolos verifyTicket untuk IP itu", async () => {
    const res = await POST(req({ token: "token-widget" }));
    expect(res.status).toBe(200);

    const json = (await res.json()) as { ok: boolean; ticket: string };
    expect(json.ok).toBe(true);
    expect(typeof json.ticket).toBe("string");
    expect(verifyTicket(json.ticket, IP)).toBe(true);

    // Pemeriksaan ke Cloudflare tetap terjadi -- cuma pindah waktu, bukan dilonggarkan.
    expect(verifyTurnstile).toHaveBeenCalledTimes(1);
    expect(verifyTurnstile).toHaveBeenCalledWith("token-widget", IP);
  });

  it("tiket terkunci ke IP pemanggil, tidak berguna dari alamat lain", async () => {
    const res = await POST(req({ token: "token-widget" }));
    const { ticket } = (await res.json()) as { ticket: string };
    expect(verifyTicket(ticket, "198.51.100.1")).toBe(false);
  });

  it("rate limit terlampaui -> 429, Cloudflare tidak ditanya dan tidak ada tiket", async () => {
    allow.mockReturnValue(false);
    const res = await POST(req({ token: "token-widget" }));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, error: "Too many requests" });
    expect(verifyTurnstile).not.toHaveBeenCalled();
  });

  // Angka kuotanya sendiri diuji secara perilaku di tests/event-capacity.test.ts (pakai limiter
  // asli, bukan mock) -- di sini yang penting cuma key-nya per IP dan jendelanya satu menit.
  it("rate limit dipakai per IP dengan jendela satu menit", async () => {
    await POST(req({ token: "token-widget" }));
    expect(allow).toHaveBeenCalledWith(`verify-turnstile:${IP}`, expect.any(Number), 60_000);
  });

  // Inti dari early-return: token Turnstile SEKALI PAKAI. Kalau route ini menukarnya ke
  // Cloudflare padahal tidak bisa membalas tiket, token yang sebentar lagi dikirim ke
  // /api/submit sudah terbakar dan submit itu PASTI gagal.
  describe("SUBMIT_TICKET_SECRET belum diisi", () => {
    beforeEach(() => {
      delete process.env.SUBMIT_TICKET_SECRET;
    });

    it("-> 200 ok tanpa tiket, dan verifyTurnstile TIDAK dipanggil (token tidak dibakar)", async () => {
      const res = await POST(req({ token: "token-widget" }));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
      expect(verifyTurnstile).not.toHaveBeenCalled();
    });

    it("pulang lebih awal bahkan sebelum body diurai (body rusak pun tetap no-op)", async () => {
      const res = await POST(req("{bukan json"));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
      expect(verifyTurnstile).not.toHaveBeenCalled();
    });

    it("rate limit tetap berlaku lebih dulu daripada early-return", async () => {
      allow.mockReturnValue(false);
      const res = await POST(req({ token: "token-widget" }));
      expect(res.status).toBe(429);
    });
  });

  // Important #2 (review paket tiket): clientIp() jatuh ke "anon" kalau x-forwarded-for tidak
  // ada. Kalau tiket tetap diterbitkan untuk "anon", SEMUA pemanggil ber-IP "anon" akan lolos
  // memakainya -- satu solve Turnstile membuka gerbang untuk semua orang, sama persis dengan
  // kasus secret kosong: pulang lebih awal SEBELUM siteverify dipanggil, supaya token yang
  // sebentar lagi dipakai /api/submit tidak ikut terbakar untuk nol tiket yang dihasilkan.
  describe('clientIp() jatuh ke "anon"', () => {
    beforeEach(() => {
      clientIp.mockReturnValue("anon");
    });

    it("-> 200 ok tanpa tiket, dan verifyTurnstile TIDAK dipanggil", async () => {
      const res = await POST(req({ token: "token-widget" }));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
      expect(verifyTurnstile).not.toHaveBeenCalled();
    });

    it("pulang lebih awal bahkan sebelum body diurai", async () => {
      const res = await POST(req("{bukan json"));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
      expect(verifyTurnstile).not.toHaveBeenCalled();
    });
  });

  describe("body tidak layak -> 400, Cloudflare tidak ditanya", () => {
    it.each([
      ["body bukan JSON", "{bukan json"],
      ["body JSON null", "null"],
      ["tanpa field token", JSON.stringify({})],
      ["token string kosong", JSON.stringify({ token: "" })],
      ["token bukan string (angka)", JSON.stringify({ token: 12345 })],
      ["token bukan string (objek)", JSON.stringify({ token: { a: 1 } })],
      ["token null", JSON.stringify({ token: null })],
      ["body array", JSON.stringify([{ token: "x" }])],
    ])("%s", async (_nama, body) => {
      const res = await POST(req(body));
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ ok: false, error: "Bad request" });
      expect(verifyTurnstile).not.toHaveBeenCalled();
    });
  });

  it("Cloudflare menolak token -> 400 Verification failed, tanpa tiket", async () => {
    verifyTurnstile.mockResolvedValue("fail");
    const res = await POST(req({ token: "token-palsu" }));
    expect(res.status).toBe(400);

    const json = (await res.json()) as { ok: boolean; error: string; ticket?: string };
    expect(json).toMatchObject({ ok: false, error: "Verification failed" });
    expect(json.ticket).toBeUndefined();
  });

  // Cloudflare tidak terjangkau itu gangguan jaringan kita, bukan penilaian soal tamu. Di sini
  // SENGAJA tidak menerbitkan tiket (tiket = bukti sudah diverifikasi, dan itu belum terjadi) --
  // tapi juga tidak menggagalkan apa pun: tamu pulang dengan 200 tanpa tiket, lalu /api/submit
  // yang memutuskan lewat token mentah. Satu titik keputusan fail-open, bukan dua.
  it("Cloudflare tidak terjangkau -> 200 tanpa tiket (bukan 400), keputusan diserahkan ke /api/submit", async () => {
    verifyTurnstile.mockResolvedValue("unreachable");
    const res = await POST(req({ token: "token-widget" }));
    expect(res.status).toBe(200);

    const json = (await res.json()) as { ok: boolean; ticket?: string };
    expect(json.ok).toBe(true);
    expect(json.ticket).toBeUndefined();
  });
});
