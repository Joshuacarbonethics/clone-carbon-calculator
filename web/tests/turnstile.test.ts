import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { verifyTurnstile } from "@/src/lib/turnstile";

beforeEach(() => {
  process.env.TURNSTILE_SECRET_KEY = "kunci";
  vi.unstubAllGlobals();
});

describe("verifyTurnstile", () => {
  it("true ketika Cloudflare bilang success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true }))));
    expect(await verifyTurnstile("token")).toBe(true);
  });
  it("false ketika Cloudflare menolak", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false }))));
    expect(await verifyTurnstile("token")).toBe(false);
  });
  it("false tanpa memanggil jaringan ketika token kosong", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(await verifyTurnstile("")).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });
});
