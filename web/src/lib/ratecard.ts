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
  /**
   * Asal data kartu ini: "live" = baru diambil dari sheet lewat gateway,
   * "snapshot" = fallback beku dari ratecard-snapshot.ts karena gateway tak terjangkau.
   * Diisi oleh getRateCard(), bukan oleh buildRateCard(). Jangan tertukar dengan
   * `RateCardRow.source` yang artinya penerbit faktor emisi (DESNZ, Greenview, ...).
   */
  source?: "live" | "snapshot";
}

/** Aktivitas yang ada di rate card tapi belum ditampilkan di form. */
const HIDDEN_ACTIVITIES = new Set(["LRT / MRT / KRL"]);

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Unit yang sah untuk baris darat. Lihat assertUnit di bawah. */
const GROUND_UNITS = new Set(["km", "passenger.km"]);

/**
 * Aturan tunggal yang mengatur seluruh domain ini (CLAUDE.md): kolom Unit menentukan
 * field mana yang jadi pengali quantity — km -> jumlah kendaraan, passenger.km ->
 * jumlah penumpang, room-night -> kamar x malam. Unit yang salah untuk suatu aktivitas
 * membuat hasil meleset berkali lipat TANPA error apa pun, jadi di sini kita gagal keras
 * sedini mungkin, sikap yang sama dengan pemeriksaan kelengkapan pesawat/hotel di bawah.
 */
function assertUnit(row: RateCardRow): void {
  const kind = row.activity.startsWith("Flight") ? "pesawat" : row.activity === "Hotel" ? "hotel" : "darat";
  const expected = kind === "pesawat" ? "passenger.km" : kind === "hotel" ? "room-night" : "km atau passenger.km";
  const ok = kind === "pesawat" ? row.unit === "passenger.km"
    : kind === "hotel" ? row.unit === "room-night"
    : GROUND_UNITS.has(row.unit);
  if (!ok) {
    throw new Error(
      `rate card tidak konsisten: baris ${row.row} "${row.activity}" unit "${row.unit}", ` +
      `baris ${kind} harus ber-unit ${expected}`,
    );
  }
}

export function efKey(row: RateCardRow): string {
  return [row.activity, row.unit, row.factorCategory].join("|");
}

export function buildRateCard(rows: RateCardRow[]): RateCard {
  const byKey = new Map(rows.map((r) => [efKey(r), r]));
  const ground = new Map<string, GroundMode>();
  const hotel: HotelOption[] = [];
  const flight: Partial<Record<"short" | "long", Partial<Record<CabinClass, RateCardRow>>>> = {};

  for (const row of rows) {
    // Sengaja SEBELUM filter HIDDEN_ACTIVITIES: baris yang belum ditampilkan di form pun
    // tetap harus konsisten unit-nya, supaya salahnya ketahuan sekarang — bukan nanti
    // saat aktivitas itu mulai ditawarkan ke tamu.
    assertUnit(row);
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
