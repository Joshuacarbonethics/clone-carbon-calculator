import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { callGateway } = vi.hoisted(() => ({ callGateway: vi.fn() }));
vi.mock("@/src/lib/gateway", () => ({ callGateway, GatewayError: class extends Error {} }));

import { geocode, getDistanceKm } from "@/src/lib/distance";

const ORIGINAL_ORS_KEY = process.env.ORS_API_KEY;
const ORIGINAL_FALLBACK_FLAG = process.env.ENABLE_DISTANCE_FALLBACK;

beforeEach(() => {
  callGateway.mockReset();
  delete process.env.ORS_API_KEY;
  delete process.env.ENABLE_DISTANCE_FALLBACK;
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (ORIGINAL_ORS_KEY === undefined) delete process.env.ORS_API_KEY;
  else process.env.ORS_API_KEY = ORIGINAL_ORS_KEY;
  if (ORIGINAL_FALLBACK_FLAG === undefined) delete process.env.ENABLE_DISTANCE_FALLBACK;
  else process.env.ENABLE_DISTANCE_FALLBACK = ORIGINAL_FALLBACK_FLAG;
});

function orsResponse(meters: number) {
  return Promise.resolve(new Response(JSON.stringify({ features: [{ properties: { summary: { distance: meters } } }] }), { status: 200 }));
}

function osrmResponse(meters: number) {
  return Promise.resolve(new Response(JSON.stringify({ code: "Ok", routes: [{ distance: meters }] }), { status: 200 }));
}

describe("getDistanceKm — default (ENABLE_DISTANCE_FALLBACK belum di-set): Apps Script saja, seperti sebelum ada ORS/OSRM", () => {
  it("cuma Apps Script yang dipanggil -- ORS/OSRM sama sekali tidak disentuh walau ORS_API_KEY ada isinya", async () => {
    process.env.ORS_API_KEY = "test-key";
    const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(() => orsResponse(12_345));
    vi.stubGlobal("fetch", fetchMock);
    callGateway.mockResolvedValueOnce({ found: true, meters: 17_100, km: 17.1 });

    expect(await getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).toBe(17.1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(callGateway).toHaveBeenCalledWith("route", { from: { lat: 1, lng: 1 }, to: { lat: 2, lng: 2 } });
  });

  it("Apps Script bilang rute tidak ditemukan -> tetap dianggap gagal (bukan 0 km)", async () => {
    callGateway.mockResolvedValueOnce({ found: false, meters: null, km: null });

    await expect(getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).rejects.toThrow();
  });

  it("Apps Script gagal -> melempar, supaya Ground.tsx bisa pakai estimasi haversine-nya sendiri", async () => {
    callGateway.mockRejectedValueOnce(new Error("Apps Script mati"));

    await expect(getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).rejects.toThrow();
  });

  it("membulatkan koordinat ke 4 desimal (~11m) sebelum manggil Apps Script, supaya titik yang praktis sama jadi cache-hit yang sama", async () => {
    callGateway.mockResolvedValueOnce({ found: true, meters: 1000, km: 1 });

    await getDistanceKm({ lat: 1.000_04, lng: 2.000_049 }, { lat: -6.123_456_7, lng: 106.999_95 });
    expect(callGateway).toHaveBeenCalledWith("route", {
      from: { lat: 1.0, lng: 2.0 },
      to: { lat: -6.1235, lng: 107.0 },
    });
  });
});

describe("getDistanceKm — ENABLE_DISTANCE_FALLBACK=true: rantai OpenRouteService -> OSRM -> Apps Script", () => {
  beforeEach(() => {
    process.env.ENABLE_DISTANCE_FALLBACK = "true";
  });

  it("ORS berhasil (dan ORS_API_KEY terisi) -> dipakai duluan, OSRM dan Apps Script tidak ditanya", async () => {
    process.env.ORS_API_KEY = "test-key";
    const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(() => orsResponse(12_345));
    vi.stubGlobal("fetch", fetchMock);

    expect(await getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).toBe(12.3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("api.openrouteservice.org");
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("tanpa ORS_API_KEY -> ORS dilewati tanpa memanggil fetch sama sekali, langsung coba OSRM", async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(() => osrmResponse(5_000));
    vi.stubGlobal("fetch", fetchMock);

    expect(await getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).toBe(5.0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("router.project-osrm.org");
  });

  it("ORS gagal (mis. key ditolak) -> jatuh ke OSRM, OSRM berhasil -> dipakai, Apps Script tidak ditanya", async () => {
    process.env.ORS_API_KEY = "test-key";
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("openrouteservice")) return Promise.resolve(new Response(JSON.stringify({ error: "Access to this API has been disallowed" }), { status: 403 }));
      return osrmResponse(8_000);
    });
    vi.stubGlobal("fetch", fetchMock);

    expect(await getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).toBe(8.0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("ORS dan OSRM keduanya gagal -> jatuh ke Apps Script (gateway)", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("boom", { status: 500 }))));
    callGateway.mockResolvedValueOnce({ found: true, meters: 12_345, km: 12.3 });

    expect(await getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).toBe(12.3);
    expect(callGateway).toHaveBeenCalledWith("route", { from: { lat: 1, lng: 1 }, to: { lat: 2, lng: 2 } });
  });

  it("ketiga-tiganya gagal -> melempar, supaya Ground.tsx bisa pakai estimasi haversine-nya sendiri", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("boom", { status: 500 }))));
    callGateway.mockRejectedValueOnce(new Error("Apps Script mati"));

    await expect(getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).rejects.toThrow();
  });

  it("membulatkan koordinat ke 4 desimal (~11m) sebelum manggil penyedia mana pun, supaya titik yang praktis sama jadi cache-hit yang sama", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("boom", { status: 500 }))));
    callGateway.mockResolvedValueOnce({ found: true, meters: 1000, km: 1 });

    await getDistanceKm({ lat: 1.000_04, lng: 2.000_049 }, { lat: -6.123_456_7, lng: 106.999_95 });
    expect(callGateway).toHaveBeenCalledWith("route", {
      from: { lat: 1.0, lng: 2.0 },
      to: { lat: -6.1235, lng: 107.0 },
    });
  });
});

describe("geocode (fallback 'Search more', tidak berubah)", () => {
  it("mengembalikan maksimal 3 kandidat, placeId dibuang", async () => {
    callGateway.mockResolvedValueOnce({
      status: "OK",
      candidates: [1, 2, 3, 4].map((n) => ({ label: `L${n}`, lat: n, lng: n, placeId: `p${n}` })),
    });
    const result = await geocode("sme tower");
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ label: "L1", lat: 1, lng: 1 });
  });
});
