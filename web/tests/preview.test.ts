import { describe, expect, it } from "vitest";
import type { Airport } from "@/src/lib/airports";
import { previewSubmissionKg } from "@/src/lib/preview";
import { buildRateCard } from "@/src/lib/ratecard";
import { computeSubmission, roundedKg } from "@/src/lib/rows";
import type { Submission } from "@/src/lib/schema";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rateCard = buildRateCard(RATE_CARD_ROWS);
const airports: Record<string, Airport> = {
  CGK: { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" },
  SIN: { iata: "SIN", name: "Changi", city: "Singapore", country: "Singapore", lat: 1.36442, lng: 103.991531, type: "large_airport" },
};

const input: Submission = {
  event: "event",
  name: "Budi",
  email: "budi@example.com",
  phoneNumber: "+62 812 3456",
  organization: "CarbonEthics",
  ground: [{
    mode: "car",
    choice: "petrol",
    originTyped: "Jakarta",
    originLabel: "Jakarta",
    originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "Bogor",
    destinationLabel: "Bogor",
    destinationLatLng: { lat: -6.6, lng: 106.8 },
    oneWayKm: 50,
    distanceSource: "maps",
  }],
  flights: [{ from: "CGK", to: "SIN", cabinClass: "Economy" }],
  hotels: [{ city: "Jakarta", star: 4, rooms: 1, nights: 2 }],
};

describe("previewSubmissionKg", () => {
  it("cocok persis dengan computeSubmission server begitu semua bandara sudah resolved", () => {
    const expected = roundedKg(computeSubmission(input, rateCard, Object.values(airports)));
    expect(previewSubmissionKg(input, rateCard, airports)).toEqual(expected);
  });

  it("membuang flight yang bandaranya belum ke-resolve, tapi tetap hitung ground dan hotel", () => {
    const cacheBelumLengkap = { CGK: airports.CGK };
    const actual = previewSubmissionKg(input, rateCard, cacheBelumLengkap);
    const expected = roundedKg(computeSubmission({ ...input, flights: [] }, rateCard, Object.values(cacheBelumLengkap)));

    expect(actual).toEqual(expected);
    expect(actual.flightKg).toBe(0);
    expect(actual.groundKg).toBeGreaterThan(0);
    expect(actual.hotelKg).toBeGreaterThan(0);
  });
});
