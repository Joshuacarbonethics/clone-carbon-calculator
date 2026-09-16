import { beforeEach, describe, expect, it, vi } from "vitest";

const { searchPlaces, reversePlace } = vi.hoisted(() => ({ searchPlaces: vi.fn(), reversePlace: vi.fn() }));
vi.mock("@/src/lib/places", () => ({ searchPlaces, reversePlace }));

const { geocode } = vi.hoisted(() => ({ geocode: vi.fn() }));
vi.mock("@/src/lib/distance", () => ({ geocode }));

const { allow } = vi.hoisted(() => ({ allow: vi.fn((_key: string, _limit?: number) => true) }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "test-ip" }));

import { POST } from "@/app/api/geocode/route";

beforeEach(() => {
  searchPlaces.mockReset();
  reversePlace.mockReset();
  geocode.mockReset();
  allow.mockReset();
  allow.mockReturnValue(true);
});

function req(body: unknown) {
  return new Request("http://localhost/api/geocode", { method: "POST", body: JSON.stringify(body) });
}

describe("POST /api/geocode — body cacat", () => {
  it("body JSON null tidak melempar dan mengembalikan 400", async () => {
    const res = await POST(new Request("http://localhost/api/geocode", { method: "POST", body: "null" }));
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(searchPlaces).not.toHaveBeenCalled();
  });

  it("query berupa angka (bukan string) tidak melempar dan mengembalikan 400", async () => {
    const res = await POST(req({ query: 123 }));
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(searchPlaces).not.toHaveBeenCalled();
  });
});

describe("POST /api/geocode — forward search", () => {
  it("query valid memanggil searchPlaces dan mengembalikan candidates", async () => {
    searchPlaces.mockResolvedValueOnce([{ label: "Monas", lat: -6.2, lng: 106.8 }]);
    const res = await POST(req({ query: "Monas Jakarta" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ candidates: [{ label: "Monas", lat: -6.2, lng: 106.8 }] });
    expect(searchPlaces).toHaveBeenCalledWith("Monas Jakarta");
  });

  it("searchPlaces melempar -> 503 Lookup unavailable", async () => {
    searchPlaces.mockRejectedValueOnce(new Error("boom"));
    const res = await POST(req({ query: "Monas Jakarta" }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("Lookup unavailable");
  });
});

describe("POST /api/geocode — 'Search more' (provider google, lewat Apps Script)", () => {
  it("query + provider google memanggil geocode (Apps Script), bukan searchPlaces", async () => {
    geocode.mockResolvedValueOnce([{ label: "Monas (Google)", lat: -6.2, lng: 106.8 }]);
    const res = await POST(req({ query: "Monas Jakarta", provider: "google" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ candidates: [{ label: "Monas (Google)", lat: -6.2, lng: 106.8 }] });
    expect(geocode).toHaveBeenCalledWith("Monas Jakarta");
    expect(searchPlaces).not.toHaveBeenCalled();
  });

  it("geocode (Apps Script) melempar -> 503", async () => {
    geocode.mockRejectedValueOnce(new Error("boom"));
    const res = await POST(req({ query: "Monas Jakarta", provider: "google" }));
    expect(res.status).toBe(503);
  });

  it("query kosong dengan provider google tetap 400, tidak memanggil geocode", async () => {
    const res = await POST(req({ query: "ab", provider: "google" }));
    expect(res.status).toBe(400);
    expect(geocode).not.toHaveBeenCalled();
  });

  it("rate limit provider google pakai key terpisah dari forward search biasa", async () => {
    await POST(req({ query: "Monas Jakarta", provider: "google" }));
    expect(allow).toHaveBeenCalledWith(expect.stringContaining("geocode-google:"), expect.any(Number));
  });
});

describe("POST /api/geocode — reverse (klik peta)", () => {
  it("lat/lng valid memanggil reversePlace dan mengembalikan candidate", async () => {
    reversePlace.mockResolvedValueOnce({ label: "Titik dekat Monas", lat: -6.2, lng: 106.8 });
    const res = await POST(req({ lat: -6.2, lng: 106.8 }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ candidate: { label: "Titik dekat Monas", lat: -6.2, lng: 106.8 } });
    expect(reversePlace).toHaveBeenCalledWith(-6.2, 106.8);
    expect(searchPlaces).not.toHaveBeenCalled();
  });

  it("reversePlace null (tidak ketemu label) -> candidate null, tetap 200", async () => {
    reversePlace.mockResolvedValueOnce(null);
    const res = await POST(req({ lat: -6.2, lng: 106.8 }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ candidate: null });
  });

  it("reversePlace melempar -> 503", async () => {
    reversePlace.mockRejectedValueOnce(new Error("boom"));
    const res = await POST(req({ lat: -6.2, lng: 106.8 }));
    expect(res.status).toBe(503);
  });

  // Bug nyata: klik peta jatuh ke fallback koordinat padahal Photon PUNYA hasil, karena reverse-
  // geocode berbagi bucket rate-limit yang sama dengan live-suggestion ketik. Di dev lokal semua
  // request berbagi satu key "anon" (tidak ada x-forwarded-for) -- ngetik+cari beberapa kali bisa
  // menghabiskan jatah sebelum klik peta sempat jalan. Key-nya sekarang dipisah.
  it("rate limit reverse (klik peta) pakai key terpisah dari forward search ketik", async () => {
    reversePlace.mockResolvedValueOnce({ label: "Titik dekat Monas", lat: -6.2, lng: 106.8 });
    await POST(req({ lat: -6.2, lng: 106.8 }));
    expect(allow).toHaveBeenCalledWith(expect.stringContaining("geocode-reverse:"), expect.any(Number));
  });

  it("menghabiskan jatah forward search TIDAK memblokir reverse (klik peta)", async () => {
    allow.mockImplementation((key: string) => !key.startsWith("geocode:"));
    reversePlace.mockResolvedValueOnce({ label: "Titik dekat Monas", lat: -6.2, lng: 106.8 });
    const res = await POST(req({ lat: -6.2, lng: 106.8 }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ candidate: { label: "Titik dekat Monas", lat: -6.2, lng: 106.8 } });
  });
});

describe("POST /api/geocode — rate limit", () => {
  it("melebihi batas -> 429, tidak memanggil searchPlaces", async () => {
    allow.mockReturnValue(false);
    const res = await POST(req({ query: "Monas Jakarta" }));
    expect(res.status).toBe(429);
    expect(searchPlaces).not.toHaveBeenCalled();
  });
});
