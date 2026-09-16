import type { RateCardRow } from "@/src/lib/gateway";

/**
 * Snapshot rate card yang dibekukan saat build, 2026-09-15.
 *
 * Dipakai HANYA sebagai fallback ketika gateway Apps Script tidak terjangkau.
 * Kalau rate card di sheet berubah, snapshot ini akan basi — itu risiko yang
 * disengaja, lebih baik daripada form mati total saat sheet tak terjangkau.
 * Karena itu SETIAP baris yang dihitung memakai snapshot ini otomatis ditandai
 * needs_review = true (lihat `RateCard.source` di ratecard.ts dan penandaan di
 * rows.ts) — reviewer tidak perlu tahu harus mencurigai rate_card_version dulu.
 *
 * PROVENANCE (kolom geography/source/datasetYear) BUKAN placeholder. Nilai di sini
 * harus sama dengan rate card asli. Baris yang provenance-nya belum pernah
 * dikonfirmasi — Mini Bus (Angkot/Jaklingko) dan LRT / MRT / KRL, keduanya
 * ditambahkan belakangan oleh tim ESG klien lewat tampilan yang tidak memuat kolom
 * ini — sengaja DIKOSONGKAN, bukan ditebak. Lihat CLAUDE.md: jangan mengarang
 * faktor emisi maupun metadata provenance-nya; kosong lebih jujur daripada
 * string yang terlihat bisa disitasi padahal karangan.
 *
 * Catatan: nilai `ef` di bawah identik dengan tests/fixtures/ratecard.ts (fixture
 * yang sama dipakai untuk memverifikasi buildRateCard), TAPI provenance-nya tidak —
 * fixture memakai nilai seragam sebagai placeholder tes, file ini memakai yang asli.
 */
const UK = { geography: "United Kingdom", source: "UK Government (BEIS, DEFRA, DESNZ)", datasetYear: "2026" };
const NZ = { geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" };
const GREENVIEW = (geography: string) => ({ geography, source: "Greenview", datasetYear: "2026" });
/** Provenance belum pernah dikonfirmasi. Dikosongkan, JANGAN diisi tebakan. */
const UNKNOWN_PROVENANCE = { geography: "", source: "", datasetYear: "" };

export const SNAPSHOT_ROWS: RateCardRow[] = [
  { row: 2, activity: "Car", unit: "km", factorCategory: "Petrol", ef: 1.62e-4, ...UK },
  { row: 3, activity: "Car", unit: "km", factorCategory: "Diesel", ef: 1.73e-4, ...UK },
  { row: 4, activity: "Car", unit: "km", factorCategory: "Electricity", ef: 2.95e-5, ...UK },
  { row: 5, activity: "Car", unit: "km", factorCategory: "Unknown", ef: 1.66e-4, ...UK },
  { row: 6, activity: "Motorcycle", unit: "km", factorCategory: "Petrol", ef: 7.91e-5, ...NZ },
  { row: 7, activity: "Motorcycle", unit: "km", factorCategory: "Electricity", ef: 5.65e-6, ...NZ },
  { row: 8, activity: "Motorcycle", unit: "km", factorCategory: "Unknown", ef: 7.91e-5, ...NZ },
  { row: 9, activity: "Bus", unit: "passenger.km", factorCategory: "Diesel", ef: 1.45e-4, ...NZ },
  { row: 10, activity: "Bus", unit: "passenger.km", factorCategory: "Electricity", ef: 1.76e-5, ...NZ },
  { row: 11, activity: "Bus", unit: "passenger.km", factorCategory: "Unknown", ef: 1.45e-4, ...NZ },
  { row: 12, activity: "Mini Bus (Angkot/Jaklingko)", unit: "passenger.km", factorCategory: "NO CHOICE", ef: 1.23e-4, ...UNKNOWN_PROVENANCE },
  { row: 13, activity: "LRT / MRT / KRL", unit: "passenger.km", factorCategory: "NO CHOICE", ef: 2.04e-5, ...UNKNOWN_PROVENANCE },
  { row: 14, activity: "Flight, Short haul (max 3700 km)", unit: "passenger.km", factorCategory: "Economy class", ef: 1.26e-4, ...UK },
  { row: 15, activity: "Flight, Short haul (max 3700 km)", unit: "passenger.km", factorCategory: "Business class", ef: 1.89e-4, ...UK },
  { row: 16, activity: "Flight, Long haul (>3700 km)", unit: "passenger.km", factorCategory: "Economy class", ef: 1.17e-4, ...UK },
  { row: 17, activity: "Flight, Long haul (>3700 km)", unit: "passenger.km", factorCategory: "Business class", ef: 3.39e-4, ...UK },
  { row: 18, activity: "Hotel", unit: "room-night", factorCategory: "2-star", ef: 2.85e-2, ...GREENVIEW("Guangdong Province") },
  { row: 19, activity: "Hotel", unit: "room-night", factorCategory: "3-star", ef: 4.31e-2, ...GREENVIEW("Jakarta") },
  { row: 20, activity: "Hotel", unit: "room-night", factorCategory: "4-star", ef: 5.54e-2, ...GREENVIEW("Jakarta") },
  { row: 21, activity: "Hotel", unit: "room-night", factorCategory: "5-star", ef: 7.04e-2, ...GREENVIEW("Malaysia") },
];
