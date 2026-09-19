import { beforeEach, describe, expect, it, vi } from "vitest";

const { searchPlaces, reversePlace } = vi.hoisted(() => ({ searchPlaces: vi.fn(), reversePlace: vi.fn() }));
vi.mock("@/src/lib/places", () => ({ searchPlaces, reversePlace }));

const { geocode } = vi.hoisted(() => ({ geocode: vi.fn() }));
vi.mock("@/src/lib/distance", () => ({ geocode }));

const { allow } = vi.hoisted(() => ({
  allow: vi.fn((key: string, limit?: number) => {
    void key;
    void limit;
    return true;
  }),
}));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "test-ip" }));

import { POST } from "@/app/api/geocode/route";

beforeEach(() => {
  searchPlaces.mockReset();
  reversePlace.mockReset();
  geocode.mockReset();
  allow.mockReset();
  allow.mockReturnValue(true);
});

function request(body: unknown) {
  return new Request("http://localhost/api/geocode", { method: "POST", body: JSON.stringify(body) });
}

describe("POST /api/geocode forward search", () => {
  it("rejects invalid queries without calling a provider", async () => {
    const response = await POST(request({ query: 123 }));
    expect(response.status).toBe(400);
    expect(searchPlaces).not.toHaveBeenCalled();
  });

  it("rejects excessively long queries", async () => {
    const response = await POST(request({ query: "a".repeat(201) }));
    expect(response.status).toBe(400);
    expect(searchPlaces).not.toHaveBeenCalled();
  });

  it("uses Photon for automatic suggestions", async () => {
    searchPlaces.mockResolvedValueOnce([{ label: "Monas", lat: -6.2, lng: 106.8 }]);
    const response = await POST(request({ query: "Monas Jakarta" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ candidates: [{ label: "Monas", lat: -6.2, lng: 106.8 }] });
    expect(searchPlaces).toHaveBeenCalledWith("Monas Jakarta");
    expect(geocode).not.toHaveBeenCalled();
  });

  it("uses the Apps Script geocoder for Search more", async () => {
    geocode.mockResolvedValueOnce([{ label: "Monas (Google)", lat: -6.2, lng: 106.8 }]);
    const response = await POST(request({ query: "Monas Jakarta", provider: "google" }));

    expect(response.status).toBe(200);
    expect(geocode).toHaveBeenCalledWith("Monas Jakarta");
    expect(searchPlaces).not.toHaveBeenCalled();
    expect(allow).toHaveBeenCalledWith(expect.stringContaining("geocode-google:"), 40);
  });
});

describe("POST /api/geocode reverse search", () => {
  it("reverse-geocodes a point selected on the map", async () => {
    reversePlace.mockResolvedValueOnce({ label: "Near Monas", lat: -6.2, lng: 106.8 });
    const response = await POST(request({ lat: -6.2, lng: 106.8 }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ candidate: { label: "Near Monas", lat: -6.2, lng: 106.8 } });
    expect(reversePlace).toHaveBeenCalledWith(-6.2, 106.8);
    expect(allow).toHaveBeenCalledWith(expect.stringContaining("geocode-reverse:"), 150);
  });

  it("keeps reverse search on a separate rate-limit bucket", async () => {
    allow.mockImplementation((key: string) => !key.startsWith("geocode:"));
    reversePlace.mockResolvedValueOnce(null);

    const response = await POST(request({ lat: -6.2, lng: 106.8 }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ candidate: null });
  });

  it("rejects coordinates outside valid latitude and longitude ranges", async () => {
    const response = await POST(request({ lat: 91, lng: 181 }));
    expect(response.status).toBe(400);
    expect(reversePlace).not.toHaveBeenCalled();
    expect(searchPlaces).not.toHaveBeenCalled();
  });
});
