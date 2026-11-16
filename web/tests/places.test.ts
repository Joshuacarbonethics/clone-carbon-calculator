import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

import { reversePlace, searchPlaces } from "@/src/lib/places";

beforeEach(() => fetchMock.mockReset());

function photonResponse(features: unknown[]) {
  return Promise.resolve(new Response(JSON.stringify({ features }), { status: 200 }));
}

describe("searchPlaces", () => {
  it("converts Photon coordinates and builds a readable label", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([
      {
        geometry: { coordinates: [106.8234493, -6.2024081] },
        properties: { name: "Monas", city: "Jakarta", country: "Indonesia" },
      },
    ]));

    await expect(searchPlaces("Monas")).resolves.toEqual([
      { label: "Monas, Jakarta, Indonesia", lat: -6.2024081, lng: 106.8234493 },
    ]);
  });

  it("restricts forward search to Indonesia", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([]));
    await searchPlaces("sme tower");

    const calledUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(calledUrl.hostname).toBe("photon.komoot.io");
    expect(calledUrl.pathname).toBe("/api");
    expect(calledUrl.searchParams.get("q")).toBe("sme tower");
    expect(calledUrl.searchParams.get("countrycode")).toBe("ID");
  });

  it("caches equivalent normalized queries to avoid duplicate provider traffic", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([
      { geometry: { coordinates: [106.8, -6.2] }, properties: { name: "Cached place" } },
    ]));

    await searchPlaces("Cache Me 123");
    await searchPlaces("  cache   me 123  ");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("reversePlace", () => {
  it("keeps the exact clicked coordinates while using Photon's label", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([
      { geometry: { coordinates: [106.9, -6.3] }, properties: { name: "Nearby place" } },
    ]));

    await expect(reversePlace(-6.2024081, 106.8234493)).resolves.toEqual({
      label: "Nearby place",
      lat: -6.2024081,
      lng: 106.8234493,
    });
  });

  it("returns null when Photon has no label", async () => {
    fetchMock.mockReturnValueOnce(photonResponse([]));
    await expect(reversePlace(-6.2, 106.8)).resolves.toBeNull();
  });
});
