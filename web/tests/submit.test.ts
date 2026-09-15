import { beforeEach, describe, expect, it, vi } from "vitest";

const { callGateway, verifyTurnstile, allow } = vi.hoisted(() => ({
  callGateway: vi.fn(),
  verifyTurnstile: vi.fn(),
  allow: vi.fn(),
}));

vi.mock("@/src/lib/gateway", () => ({ callGateway, GatewayError: class extends Error {} }));
vi.mock("@/src/lib/turnstile", () => ({ verifyTurnstile }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "127.0.0.1" }));
vi.mock("@/src/lib/airports", () => ({ getAirports: async () => [] }));
vi.mock("@/src/lib/ratecard-cache", async () => {
  const { buildRateCard } = await import("@/src/lib/ratecard");
  const { RATE_CARD_ROWS } = await import("./fixtures/ratecard");
  return { getRateCard: async () => buildRateCard(RATE_CARD_ROWS) };
});

import { POST } from "@/app/api/submit/route";

const payload = {
  event: "",
  name: "Guest",
  email: "guest@example.com",
  guestCategory: "Peserta",
  ground: [{
    mode: "car", choice: "petrol",
    originTyped: "a", originLabel: "A", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "b", destinationLabel: "B", destinationLatLng: { lat: -6.3, lng: 106.8 },
    oneWayKm: 10, distanceSource: "maps",
  }],
  flights: [],
  hotels: [],
};

const req = (body: unknown) =>
  new Request("http://localhost/api/submit", { method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
  callGateway.mockReset();
  verifyTurnstile.mockReset();
  allow.mockReset();
  allow.mockReturnValue(true);
});

describe("POST /api/submit", () => {
  it("rate limit terlampaui -> 429, verifyTurnstile dan gateway tidak dipanggil", async () => {
    allow.mockReturnValue(false);
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, error: "Too many requests" });
    expect(verifyTurnstile).not.toHaveBeenCalled();
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("token Turnstile salah -> 400, gateway tidak dipanggil", async () => {
    verifyTurnstile.mockResolvedValue(false);
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "x", payload }));
    expect(res.status).toBe(400);
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("honeypot terisi -> diabaikan tanpa menyimpan", async () => {
    const res = await POST(req({ honeypot: "bot", payload }));
    expect(await res.json()).toMatchObject({ ok: true, ignored: true });
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("payload tidak valid -> 422", async () => {
    verifyTurnstile.mockResolvedValue(true);
    const res = await POST(req({ turnstileToken: "ok", payload: { ...payload, email: "bukan-email" } }));
    expect(res.status).toBe(422);
  });

  it("jalur normal memanggil append sekali dengan rows dan summary", async () => {
    verifyTurnstile.mockResolvedValue(true);
    callGateway.mockResolvedValue({ written: 1, duplicate: false });
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(200);
    expect(callGateway).toHaveBeenCalledTimes(1);
    const [action, body] = callGateway.mock.calls[0];
    expect(action).toBe("append");
    expect(body.rows).toHaveLength(1);
    expect(body.summary).toHaveLength(12);
  });

  it("gateway terus gagal -> dicoba 3 kali lalu 502 Not saved yet", async () => {
    verifyTurnstile.mockResolvedValue(true);
    callGateway.mockRejectedValue(new Error("down"));
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ ok: false, error: "Not saved yet" });
    expect(callGateway).toHaveBeenCalledTimes(3);
  });

  it("total kiriman browser diabaikan, hasil dihitung ulang di server", async () => {
    verifyTurnstile.mockResolvedValue(true);
    callGateway.mockResolvedValue({ written: 1, duplicate: false });
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload: { ...payload, totalKg: 0 } }));
    const json = await res.json();
    expect(json.result.totalKg).toBeCloseTo(10 * 2 * 1.62e-4 * 1000, 6);
  });

  // Task 8 review: computeSubmission bisa lolos zod (mis. panjang IATA benar) tapi
  // MELEMPAR saat lookup semantik gagal (bandara tak dikenal). Endpoint ini adalah
  // titik pertama input publik mencapai fungsi itu -- pastikan lemparannya jadi
  // 422 terkendali, bukan 500 tak tertangani yang mengaburkan status penyimpanan.
  it("computeSubmission menolak input yang lolos schema (bandara tidak dikenal) -> 422, bukan 500, gateway tidak dipanggil", async () => {
    verifyTurnstile.mockResolvedValue(true);
    const withUnknownAirport = {
      ...payload,
      ground: [],
      flights: [{ from: "CGK", to: "SIN", cabinClass: "Economy" }],
    };
    const res = await POST(req({ turnstileToken: "ok", payload: withUnknownAirport }));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ ok: false, error: "Invalid input" });
    expect(callGateway).not.toHaveBeenCalled();
  });
});
