import type { Airport } from "@/src/lib/airports";
import type { RateCard } from "@/src/lib/ratecard";
import { computeSubmission, roundedKg } from "@/src/lib/rows";
import type { Submission } from "@/src/lib/schema";
import type { Result } from "@/src/features/calculator/state";

/**
 * Browser preview that deliberately reuses the authoritative calculation path.
 * Flights whose airport coordinates have not been selected yet are omitted until
 * their cache entries are available; the server remains authoritative on submit.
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
