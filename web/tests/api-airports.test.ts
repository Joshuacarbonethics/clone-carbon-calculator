import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAirports, searchAirports, defaultAirports } = vi.hoisted(() => ({
  getAirports: vi.fn(),
  searchAirports: vi.fn(),
  defaultAirports: vi.fn(),
}));
vi.mock("@/src/lib/airports", () => ({ getAirports, searchAirports, defaultAirports }));

const { allow } = vi.hoisted(() => ({ allow: vi.fn(() => true) }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "test-ip" }));

import { GET } from "@/app/api/airports/route";

const AIRPORTS = [{ iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.1, lng: 106.7, type: "large_airport" }];

beforeEach(() => {
  getAirports.mockReset();
  getAirports.mockResolvedValue(AIRPORTS);
  searchAirports.mockReset();
  defaultAirports.mockReset();
  allow.mockReset();
  allow.mockReturnValue(true);
});

function req(q: string | null) {
  const url = q === null ? "http://localhost/api/airports" : `http://localhost/api/airports?q=${encodeURIComponent(q)}`;
  return new Request(url);
}

// Field bandara sekarang menembak endpoint ini begitu diklik (query kosong), bukan cuma
// setelah tamu ketik >=2 huruf -- server-nya harus balikin daftar telusur, bukan array kosong.
describe("GET /api/airports — query kosong/pendek balikin daftar default (bukan array kosong)", () => {
  it("query kosong memanggil defaultAirports, bukan searchAirports", async () => {
    defaultAirports.mockReturnValue(AIRPORTS);
    const res = await GET(req(null));
    expect(await res.json()).toEqual({ results: AIRPORTS });
    expect(defaultAirports).toHaveBeenCalledWith(AIRPORTS);
    expect(searchAirports).not.toHaveBeenCalled();
  });

  it("query 1 huruf juga masih dianggap 'belum cukup', tetap balikin daftar default", async () => {
    defaultAirports.mockReturnValue(AIRPORTS);
    const res = await GET(req("j"));
    expect(await res.json()).toEqual({ results: AIRPORTS });
    expect(defaultAirports).toHaveBeenCalled();
    expect(searchAirports).not.toHaveBeenCalled();
  });

  it("query >=2 huruf tetap lewat searchAirports seperti biasa, bukan daftar default", async () => {
    searchAirports.mockReturnValue(AIRPORTS);
    const res = await GET(req("jak"));
    expect(await res.json()).toEqual({ results: AIRPORTS });
    expect(searchAirports).toHaveBeenCalledWith(AIRPORTS, "jak");
    expect(defaultAirports).not.toHaveBeenCalled();
  });

  it("defaultAirports melempar -> 503 terkendali, bukan 500 mentah", async () => {
    getAirports.mockRejectedValueOnce(new Error("gateway mati"));
    const res = await GET(req(null));
    expect(res.status).toBe(503);
  });

  it("rate limit tetap berlaku buat query kosong", async () => {
    allow.mockReturnValue(false);
    const res = await GET(req(null));
    expect(res.status).toBe(429);
    expect(defaultAirports).not.toHaveBeenCalled();
  });
});
