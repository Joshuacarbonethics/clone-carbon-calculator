import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { verifyTurnstile } from "@/src/lib/turnstile";

beforeEach(() => {
  process.env.TURNSTILE_SECRET_KEY = "kunci";
  vi.unstubAllGlobals();
});

describe("verifyTurnstile", () => {
  it("'pass' ketika Cloudflare bilang success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true }))));
    expect(await verifyTurnstile("token")).toBe("pass");
  });
  it("'fail' ketika Cloudflare menolak", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false }))));
    expect(await verifyTurnstile("token")).toBe("fail");
  });
  it("'fail' tanpa memanggil jaringan ketika token kosong", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(await verifyTurnstile("")).toBe("fail");
    expect(spy).not.toHaveBeenCalled();
  });

  // Bedanya load-bearing: "Cloudflare bilang kamu bot" itu penilaian, sedangkan "kami tidak bisa
  // menghubungi Cloudflare" itu gangguan infrastruktur KAMI. Yang kedua tidak boleh menghukum
  // tamu yang sudah menyelesaikan tantangan -- lihat /api/submit yang memperlakukannya lolos.
  it("'unreachable' ketika jaringan ke Cloudflare gagal", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("ENOTFOUND"); }));
    expect(await verifyTurnstile("token")).toBe("unreachable");
  });

  it("'unreachable' ketika Cloudflare balas 5xx", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad gateway", { status: 502 })));
    expect(await verifyTurnstile("token")).toBe("unreachable");
  });

  it("'fail' ketika secret belum diisi -- itu salah konfigurasi kita, bukan gangguan jaringan", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(await verifyTurnstile("token")).toBe("fail");
    expect(spy).not.toHaveBeenCalled();
  });
});
