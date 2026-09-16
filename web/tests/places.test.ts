import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

import { reversePlace, searchPlaces } from "@/src/lib/places";

beforeEach(() => fetchMock.mockReset());

function photonResponse(features: unknown[]) {
  return Promise.resolve(new Response(JSON.stringify({ features }), { status: 200 }));
}

describe("searchPlaces", () => {
  it("mengubah koordinat Photon [lon,lat] jadi {lat,lng} dan menyusun label dari properties", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([
      { geometry: { coordinates: [106.8234493, -6.2024081] }, properties: { name: "Monas", city: "Jakarta", country: "Indonesia" } },
    ]));
    const result = await searchPlaces("Monas");
    expect(result).toEqual([{ label: "Monas, Jakarta, Indonesia", lat: -6.2024081, lng: 106.8234493 }]);
  });

  it("memanggil endpoint forward Photon dengan query dan restrict ke Indonesia", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([]));
    await searchPlaces("sme tower");
    const calledUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(calledUrl.hostname).toBe("photon.komoot.io");
    expect(calledUrl.pathname).toBe("/api");
    expect(calledUrl.searchParams.get("q")).toBe("sme tower");
    expect(calledUrl.searchParams.get("countrycode")).toBe("ID");
  });

  it("membuang kandidat yang tidak punya label sama sekali", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([
      { geometry: { coordinates: [1, 2] }, properties: {} },
    ]));
    expect(await searchPlaces("test")).toEqual([]);
  });

  it("melempar error kalau respons Photon bukan 2xx", async () => {
    fetchMock.mockReturnValueOnce(Promise.resolve(new Response("boom", { status: 500 })));
    await expect(searchPlaces("test")).rejects.toThrow();
  });
});

describe("reversePlace", () => {
  it("mempertahankan lat/lng yang DIKLIK, bukan titik snap dari Photon", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([
      { geometry: { coordinates: [106.9, -6.3] }, properties: { name: "Nearby place" } },
    ]));
    const result = await reversePlace(-6.2024081, 106.8234493);
    expect(result).toEqual({ label: "Nearby place", lat: -6.2024081, lng: 106.8234493 });
  });

  it("memanggil endpoint /reverse dengan lat/lon yang diklik", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([]));
    await reversePlace(-6.2, 106.8);
    const calledUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(calledUrl.pathname).toBe("/reverse");
    expect(calledUrl.searchParams.get("lat")).toBe("-6.2");
    expect(calledUrl.searchParams.get("lon")).toBe("106.8");
  });

  it("null kalau Photon tidak punya hasil", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([]));
    expect(await reversePlace(-6.2, 106.8)).toBeNull();
  });
});
