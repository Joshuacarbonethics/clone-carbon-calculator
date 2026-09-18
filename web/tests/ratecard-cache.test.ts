import { beforeEach, describe, expect, it, vi } from "vitest";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const { callGateway } = vi.hoisted(() => ({ callGateway: vi.fn() }));

vi.mock("@/src/lib/gateway", () => ({
  callGateway,
  GatewayError: class extends Error {},
}));

beforeEach(() => {
  vi.resetModules();
  callGateway.mockReset();
});

describe("getRateCard", () => {
  it("dibekukan saat build -- tidak pernah memanggil gateway, dan source tetap 'live'", async () => {
    const { getRateCard } = await import("@/src/lib/ratecard-cache");
    const rc = await getRateCard();
    expect(callGateway).not.toHaveBeenCalled();
    expect(rc.groundModes).toHaveLength(4);
    expect(rc.source).toBe("live");
  });
});

describe("fetchFreshRateCard", () => {
  it("MELEMPAR kalau gateway gagal (tidak ada fallback snapshot)", async () => {
    callGateway.mockRejectedValue(new Error("Apps Script mati"));
    const { fetchFreshRateCard } = await import("@/src/lib/ratecard-cache");
    await expect(fetchFreshRateCard()).rejects.toThrow(/mati/);
  });

  it("MELEMPAR kalau rate card baru tidak lolos validasi buildRateCard", async () => {
    const tanpaPesawat = RATE_CARD_ROWS.filter((r) => !r.activity.startsWith("Flight"));
    callGateway.mockResolvedValue({ rowCount: tanpaPesawat.length, rows: tanpaPesawat });
    const { fetchFreshRateCard } = await import("@/src/lib/ratecard-cache");
    await expect(fetchFreshRateCard()).rejects.toThrow(/pesawat/i);
  });

  it("mengembalikan rate card terbangun kalau datanya sehat", async () => {
    callGateway.mockResolvedValue({ rowCount: RATE_CARD_ROWS.length, rows: RATE_CARD_ROWS });
    const { fetchFreshRateCard } = await import("@/src/lib/ratecard-cache");
    await expect(fetchFreshRateCard()).resolves.toMatchObject({ hotel: expect.any(Array) });
  });
});
