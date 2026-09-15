import { describe, expect, it, vi } from "vitest";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

vi.mock("@/src/lib/gateway", () => ({
  callGateway: vi.fn(async () => { throw new Error("Apps Script mati"); }),
  GatewayError: class extends Error {},
}));

describe("getRateCard", () => {
  it("jatuh ke snapshot build ketika gateway gagal", async () => {
    vi.doMock("@/src/lib/ratecard-snapshot", () => ({ SNAPSHOT_ROWS: RATE_CARD_ROWS }));
    const { getRateCard } = await import("@/src/lib/ratecard-cache");
    const rc = await getRateCard();
    expect(rc.groundModes).toHaveLength(4);
  });
});
