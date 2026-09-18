import type { Airport } from "@/src/lib/airports";
import type { RateCard } from "@/src/lib/ratecard";
import { computeSubmission, roundedKg } from "@/src/lib/rows";
import type { Submission } from "@/src/lib/schema";
import type { Result } from "@/src/features/calculator/state";

/**
 * Preview di browser yang SENGAJA reuse jalur hitung otoritatif (computeSubmission yang
 * sama dipakai /api/submit) -- bukan reimplementasi terpisah yang bisa perlahan menyimpang.
 * Flight yang bandaranya belum ke-resolve (belum ada di airportCache) dibuang dulu sampai
 * cache-nya terisi; server tetap yang otoritatif saat submit.
 */
export function previewSubmissionKg(
  input: Submission,
  rateCard: RateCard,
  airportCache: Record<string, Airport>,
): Result {
  const flights = input.flights.filter((flight) =>
    [flight.from, flight.via, flight.to]
      .filter((iata): iata is string => Boolean(iata))
      .every((iata) => Boolean(airportCache[iata])),
  );
  const computed = computeSubmission(
    { ...input, flights },
    rateCard,
    Object.values(airportCache),
  );
  return roundedKg(computed);
}
