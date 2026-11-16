import { describe, expect, it, vi } from "vitest";

const { reversePlace } = vi.hoisted(() => ({
  reversePlace: vi.fn(async () => ({ label: "Venue", lat: -6.2, lng: 106.8 })),
}));

// Yang diuji di file ini KEBIJAKAN RATE LIMIT-nya, bukan pencarian bandara. Tanpa mock ini tiap
// panggilan memfilter+mengurutkan 4038 baris snapshot, dan 200 panggilan cukup menyita CPU
// sampai file tes lain yang jalan paralel ikut kena timeout.
vi.mock("@/src/lib/airports", () => ({
  getAirports: async () => [],
  searchAirports: () => [],
  defaultAirports: () => [],
}));

vi.mock("@/src/lib/places", () => ({
  reversePlace,
  searchPlaces: async () => [],
}));

/**
 * Di event fisik SEMUA tamu keluar sebagai SATU IP publik (NAT WiFi venue), jadi seluruh jatah
 * rate limit dibagi rame-rame. Tes ini sengaja TIDAK me-mock @/src/lib/ratelimit -- yang diuji
 * justru kebijakan asli tiap route: berapa banyak request dari satu IP yang masih dilayani
 * sebelum 429 muncul.
 *
 * Body-nya sengaja tidak valid: pengecekan rate limit terjadi SEBELUM parsing/validasi di semua
 * route ini, jadi 400 itu hasil yang wajar dan yang diuji cuma "belum kena 429".
 */
import { POST as distancePost } from "@/app/api/distance/route";
import { POST as geocodePost } from "@/app/api/geocode/route";
import { GET as airportsGet } from "@/app/api/airports/route";
import { POST as submitPost } from "@/app/api/submit/route";
import { POST as verifyPost } from "@/app/api/verify-turnstile/route";

/** Tiap tes pakai IP sendiri supaya bucket-nya tidak bocor antar tes (Map-nya level modul). */
function post(url: string, ip: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

async function statusesOf(n: number, make: () => Promise<Response>): Promise<number[]> {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push((await make()).status);
  return out;
}

describe("kapasitas satu IP (WiFi venue) — tamu tidak boleh kena 429 di beban event wajar", () => {
  it("/api/distance melayani 150 request dari satu IP (≈50 tamu x 3 trip darat)", async () => {
    const statuses = await statusesOf(150, () =>
      distancePost(post("http://localhost/api/distance", "203.0.113.1", { from: null, to: null })),
    );
    expect(statuses).not.toContain(429);
  });

  it("/api/geocode (ketik alamat) melayani 150 request dari satu IP", async () => {
    const statuses = await statusesOf(150, () =>
      geocodePost(post("http://localhost/api/geocode", "203.0.113.2", { query: 123 })),
    );
    expect(statuses).not.toContain(429);
  });

  it("/api/geocode 'Search more' (kuota Apps Script) melayani 40 request dari satu IP", async () => {
    const statuses = await statusesOf(40, () =>
      geocodePost(post("http://localhost/api/geocode", "203.0.113.3", { query: 123, provider: "google" })),
    );
    expect(statuses).not.toContain(429);
  });

  it("/api/geocode reverse (klik peta) melayani 150 request dari satu IP", async () => {
    const statuses = await statusesOf(151, () =>
      geocodePost(post("http://localhost/api/geocode", "203.0.113.4", { lat: -6.2, lng: 106.8 })),
    );
    expect(statuses.slice(0, 150)).not.toContain(429);
    expect(statuses[150]).toBe(429);
    expect(reversePlace).toHaveBeenCalledTimes(150);
  });

  it("/api/airports melayani 200 request dari satu IP (tiap ketikan kode bandara)", async () => {
    const statuses = await statusesOf(200, () =>
      airportsGet(new Request("http://localhost/api/airports?q=CG", { headers: { "x-forwarded-for": "203.0.113.5" } })),
    );
    expect(statuses).not.toContain(429);
  });

  it("/api/submit melayani 60 kiriman dari satu IP (satu sesi event bisa submit barengan)", async () => {
    const statuses = await statusesOf(60, () =>
      submitPost(post("http://localhost/api/submit", "203.0.113.6", null)),
    );
    expect(statuses).not.toContain(429);
  });

  it("/api/verify-turnstile melayani 60 request dari satu IP", async () => {
    const statuses = await statusesOf(60, () =>
      verifyPost(post("http://localhost/api/verify-turnstile", "203.0.113.7", { token: "" })),
    );
    expect(statuses).not.toContain(429);
  });
});
