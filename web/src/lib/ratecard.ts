import type { RateCardRow } from "@/src/lib/gateway";

export type CabinClass = "Economy" | "Business";

export interface GroundChoice { id: string; label: string; row: RateCardRow }
export interface GroundMode { id: string; label: string; unit: string; choices: GroundChoice[] }
export interface HotelOption { star: 2 | 3 | 4 | 5; row: RateCardRow }
export interface FlightFactors {
  short: Record<CabinClass, RateCardRow>;
  long: Record<CabinClass, RateCardRow>;
}
export interface RateCard {
  groundModes: GroundMode[];
  flight: FlightFactors;
  hotel: HotelOption[];
  byKey: Map<string, RateCardRow>;
}

/** Aktivitas yang ada di rate card tapi belum ditampilkan di form. */
const HIDDEN_ACTIVITIES = new Set(["LRT / MRT / KRL"]);

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function efKey(row: RateCardRow): string {
  return [row.activity, row.unit, row.factorCategory].join("|");
}

export function buildRateCard(rows: RateCardRow[]): RateCard {
  const byKey = new Map(rows.map((r) => [efKey(r), r]));
  const ground = new Map<string, GroundMode>();
  const hotel: HotelOption[] = [];
  const flight: Partial<Record<"short" | "long", Partial<Record<CabinClass, RateCardRow>>>> = {};

  for (const row of rows) {
    if (HIDDEN_ACTIVITIES.has(row.activity)) continue;

    if (row.activity.startsWith("Flight")) {
      const band = /short haul/i.test(row.activity) ? "short" : "long";
      const cabin: CabinClass = /business/i.test(row.factorCategory) ? "Business" : "Economy";
      (flight[band] ??= {})[cabin] = row;
      continue;
    }

    if (row.activity === "Hotel") {
      const star = Number(row.factorCategory.replace(/\D/g, ""));
      if (star >= 2 && star <= 5) hotel.push({ star: star as 2 | 3 | 4 | 5, row });
      continue;
    }

    const mode = ground.get(row.activity) ?? {
      id: slug(row.activity), label: row.activity, unit: row.unit, choices: [],
    };
    mode.choices.push({ id: slug(row.factorCategory), label: row.factorCategory, row });
    ground.set(row.activity, mode);
  }

  if (!flight.short?.Economy || !flight.short?.Business || !flight.long?.Economy || !flight.long?.Business) {
    throw new Error("rate card tidak lengkap: butuh 4 baris pesawat (short/long x Economy/Business)");
  }
  if (hotel.length === 0) throw new Error("rate card tidak lengkap: tidak ada baris hotel");

  hotel.sort((a, b) => a.star - b.star);

  return {
    groundModes: [...ground.values()],
    flight: flight as FlightFactors,
    hotel,
    byKey,
  };
}
