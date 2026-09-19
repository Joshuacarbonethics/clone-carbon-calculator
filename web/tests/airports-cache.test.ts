import { beforeEach, describe, expect, it, vi } from "vitest";

const { callGateway } = vi.hoisted(() => ({ callGateway: vi.fn() }));

vi.mock("@/src/lib/gateway", () => ({
  callGateway,
  GatewayError: class extends Error {},
}));

beforeEach(() => {
  vi.resetModules();
  callGateway.mockReset();
});

describe("getAirports", () => {
  it("dibekukan saat build -- tidak pernah memanggil gateway", async () => {
    const { getAirports } = await import("@/src/lib/airports");
    const list = await getAirports();
    expect(callGateway).not.toHaveBeenCalled();
    expect(list.length).toBeGreaterThan(1000);
    expect(list.find((a) => a.iata === "CGK")).toMatchObject({ city: "Jakarta", country: "Indonesia" });
  });
});
