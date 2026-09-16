import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const { revalidateTag, fetchFreshRateCard, allow } = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  fetchFreshRateCard: vi.fn(),
  allow: vi.fn(() => true),
}));

vi.mock("next/cache", () => ({
  revalidateTag,
  unstable_cache: <T extends (...a: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("@/src/lib/ratecard-cache", () => ({ fetchFreshRateCard, RATE_CARD_TAG: "rate-card" }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "test-ip" }));

import { POST } from "@/app/api/revalidate/route";

const SECRET = "rahasia-uji";
const req = (body: string) => new Request("http://localhost/api/revalidate", { method: "POST", body });

beforeEach(() => {
  revalidateTag.mockReset();
  fetchFreshRateCard.mockReset();
  fetchFreshRateCard.mockResolvedValue(buildRateCard(RATE_CARD_ROWS));
  allow.mockReset();
  allow.mockReturnValue(true);
  vi.stubEnv("REVALIDATE_SECRET", SECRET);
});

afterEach(() => vi.unstubAllEnvs());

describe("POST /api/revalidate — body cacat", () => {
  it("body JSON null tidak melempar dan mengembalikan 401, bukan 500", async () => {
    const res = await POST(req("null"));
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(fetchFreshRateCard).not.toHaveBeenCalled();
  });

  it("secret bukan string tidak melempar dan mengembalikan 401", async () => {
    const res = await POST(req(JSON.stringify({ secret: 123 })));
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("body bukan JSON sama sekali -> 401", async () => {
    const res = await POST(req("bukan json"));
    expect(res.status).toBe(401);
  });

  it("secret salah -> 401, cache tidak disentuh", async () => {
    const res = await POST(req(JSON.stringify({ secret: "salah" })));
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("POST /api/revalidate — validasi sebelum invalidasi", () => {
  it("rate card baru rusak -> 422 dan revalidateTag TIDAK dipanggil (cache lama dipertahankan)", async () => {
    fetchFreshRateCard.mockRejectedValue(new Error("rate card tidak lengkap: tidak ada baris hotel"));
    const res = await POST(req(JSON.stringify({ secret: SECRET })));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ ok: false });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("rate card baru sehat -> 200 dan revalidateTag dipanggil dengan expire 0", async () => {
    const res = await POST(req(JSON.stringify({ secret: SECRET })));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, groundModes: 4, hotel: 4 });
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("rate-card", { expire: 0 });
  });

  it("validasi berjalan SEBELUM invalidasi (urutan, bukan sekadar keduanya terpanggil)", async () => {
    const urutan: string[] = [];
    fetchFreshRateCard.mockImplementation(async () => {
      urutan.push("validate");
      return buildRateCard(RATE_CARD_ROWS);
    });
    revalidateTag.mockImplementation(() => { urutan.push("revalidate"); });
    await POST(req(JSON.stringify({ secret: SECRET })));
    expect(urutan).toEqual(["validate", "revalidate"]);
  });
});

describe("POST /api/revalidate — rate limit", () => {
  it("batas terlampaui -> 429, secret tidak diperiksa dan gateway tidak dipanggil", async () => {
    allow.mockReturnValue(false);
    const res = await POST(req(JSON.stringify({ secret: SECRET })));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, error: "Too many requests" });
    expect(fetchFreshRateCard).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("memakai prefix kunci 'revalidate' dengan batas rendah", async () => {
    await POST(req(JSON.stringify({ secret: SECRET })));
    expect(allow).toHaveBeenCalledWith("revalidate:test-ip", 10, 60_000);
  });
});
