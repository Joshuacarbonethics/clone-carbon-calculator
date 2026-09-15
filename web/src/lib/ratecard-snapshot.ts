import type { RateCardRow } from "@/src/lib/gateway";

/**
 * Snapshot rate card yang dibekukan saat build, 2026-09-15.
 *
 * Dipakai HANYA sebagai fallback ketika gateway Apps Script tidak terjangkau.
 * Isinya sengaja disalin dari `tests/fixtures/ratecard.ts` (fixture yang sama
 * dipakai untuk memverifikasi `buildRateCard`) supaya keduanya tetap konsisten.
 * Kalau rate card di sheet berubah, snapshot ini akan basi — itu risiko yang
 * disengaja, lebih baik daripada form mati total saat sheet tak terjangkau.
 */
export const SNAPSHOT_ROWS: RateCardRow[] = [
  { row: 2, activity: "Car", unit: "km", factorCategory: "Petrol", ef: 1.62e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 3, activity: "Car", unit: "km", factorCategory: "Diesel", ef: 1.73e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 4, activity: "Car", unit: "km", factorCategory: "Electricity", ef: 2.95e-5, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 5, activity: "Car", unit: "km", factorCategory: "Unknown", ef: 1.66e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 6, activity: "Motorcycle", unit: "km", factorCategory: "Petrol", ef: 7.91e-5, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 7, activity: "Motorcycle", unit: "km", factorCategory: "Electricity", ef: 5.65e-6, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 8, activity: "Motorcycle", unit: "km", factorCategory: "Unknown", ef: 7.91e-5, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 9, activity: "Bus", unit: "passenger.km", factorCategory: "Diesel", ef: 1.45e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 10, activity: "Bus", unit: "passenger.km", factorCategory: "Electricity", ef: 1.76e-5, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 11, activity: "Bus", unit: "passenger.km", factorCategory: "Unknown", ef: 1.45e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 12, activity: "Mini Bus (Angkot/Jaklingko)", unit: "passenger.km", factorCategory: "NO CHOICE", ef: 1.23e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 13, activity: "LRT / MRT / KRL", unit: "passenger.km", factorCategory: "NO CHOICE", ef: 2.04e-5, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 14, activity: "Flight, Short haul (max 3700 km)", unit: "passenger.km", factorCategory: "Economy class", ef: 1.26e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 15, activity: "Flight, Short haul (max 3700 km)", unit: "passenger.km", factorCategory: "Business class", ef: 1.89e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 16, activity: "Flight, Long haul (>3700 km)", unit: "passenger.km", factorCategory: "Economy class", ef: 1.17e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 17, activity: "Flight, Long haul (>3700 km)", unit: "passenger.km", factorCategory: "Business class", ef: 3.39e-4, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 18, activity: "Hotel", unit: "room-night", factorCategory: "2-star", ef: 2.85e-2, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 19, activity: "Hotel", unit: "room-night", factorCategory: "3-star", ef: 4.31e-2, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 20, activity: "Hotel", unit: "room-night", factorCategory: "4-star", ef: 5.54e-2, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
  { row: 21, activity: "Hotel", unit: "room-night", factorCategory: "5-star", ef: 7.04e-2, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" },
];
