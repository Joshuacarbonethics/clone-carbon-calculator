import { beforeEach, describe, expect, it, vi } from "vitest";

const { callGateway } = vi.hoisted(() => ({ callGateway: vi.fn() }));
vi.mock("@/src/lib/gateway", () => ({ callGateway, GatewayError: class extends Error {} }));

import { geocode, getDistanceKm } from "@/src/lib/distance";

beforeEach(() => callGateway.mockReset());

describe("distance", () => {
  it("mengubah meter jadi km satu desimal", async () => {
    callGateway.mockResolvedValueOnce({ found: true, meters: 12_345, km: 12.3 });
    expect(await getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).toBe(12.3);
  });

  it("melempar ketika rute tidak ditemukan", async () => {
    callGateway.mockResolvedValueOnce({ found: false, meters: null, km: null });
    await expect(getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).rejects.toThrow(/rute/i);
  });

  it("geocode (fallback 'Search more') mengembalikan maksimal 3 kandidat, placeId dibuang", async () => {
    callGateway.mockResolvedValueOnce({
      status: "OK",
      candidates: [1, 2, 3, 4].map((n) => ({ label: `L${n}`, lat: n, lng: n, placeId: `p${n}` })),
    });
    const result = await geocode("sme tower");
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ label: "L1", lat: 1, lng: 1 });
  });
});
