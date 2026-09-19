import type { RateCardRow } from "@/src/lib/gateway";

/**
 * Dibekukan dari tab Emission Factor, 2026-09-17. Ini SEKARANG jadi sumber utama (bukan lagi
 * fallback darurat) -- tabel EF dianggap final untuk waktu yang lama, perubahan lewat developer
 * (regenerate file ini dari sheet), bukan ESG edit langsung. Karena itu getRateCard() tidak lagi
 * memanggil gateway sama sekali.
 *
 * PROVENANCE (geography/source/datasetYear) diambil APA ADANYA dari sheet, per baris -- bukan
 * digeneralisasi ke satu sumber per negara. Baris Car (Petrol) dan Car (Diesel/Electricity/
 * Unknown) sengaja punya string `source` yang beda karena memang begitu di sheet aslinya.
 * Lihat CLAUDE.md: jangan mengarang faktor emisi maupun metadata provenance-nya.
 */
export const SNAPSHOT_ROWS: RateCardRow[] = [
  { row: 2, activity: "Car", unit: "km", factorCategory: "Petrol", ef: 0.00016151999999999998, geography: "United Kingdom", source: "UK Government (BEIS, DEFRA, DESNZ)", datasetYear: "2026" },
  { row: 3, activity: "Car", unit: "km", factorCategory: "Diesel", ef: 0.00017265, geography: "United Kingdom", source: "UK Government GHG Conversion Factors for Company Reporting", datasetYear: "2026" },
  { row: 4, activity: "Car", unit: "km", factorCategory: "Electricity", ef: 0.00002951, geography: "United Kingdom", source: "UK Government GHG Conversion Factors for Company Reporting", datasetYear: "2026" },
  { row: 5, activity: "Car", unit: "km", factorCategory: "Unknown", ef: 0.00016591, geography: "United Kingdom", source: "UK Government GHG Conversion Factors for Company Reporting", datasetYear: "2026" },
  { row: 6, activity: "Motorcycle", unit: "km", factorCategory: "Petrol", ef: 0.0000791461, geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" },
  { row: 7, activity: "Motorcycle", unit: "km", factorCategory: "Electricity", ef: 0.000005653835, geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" },
  { row: 8, activity: "Motorcycle", unit: "km", factorCategory: "Unknown", ef: 0.0000791461, geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" },
  { row: 9, activity: "Bus", unit: "passenger.km", factorCategory: "Diesel", ef: 0.000144925, geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" },
  { row: 10, activity: "Bus", unit: "passenger.km", factorCategory: "Electricity", ef: 0.0000175734, geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" },
  { row: 11, activity: "Bus", unit: "passenger.km", factorCategory: "Unknown", ef: 0.000144925, geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" },
  { row: 12, activity: "Mini Bus (Angkot/Jaklingko)", unit: "passenger.km", factorCategory: "NO CHOICE", ef: 0.000123, geography: "Netherlands", source: "CO2emissiefactoren.nl", datasetYear: "2026" },
  { row: 13, activity: "LRT / MRT / KRL", unit: "passenger.km", factorCategory: "NO CHOICE", ef: 0.0000204306, geography: "New Zealand", source: "New Zealand Ministry for the Environment", datasetYear: "2026" },
  { row: 14, activity: "Flight, Short haul (max 3700 km)", unit: "passenger.km", factorCategory: "Economy class", ef: 0.00012576000000000002, geography: "United Kingdom", source: "UK Government (BEIS, DEFRA, DESNZ)", datasetYear: "2026" },
  { row: 15, activity: "Flight, Short haul (max 3700 km)", unit: "passenger.km", factorCategory: "Business class", ef: 0.00018863, geography: "United Kingdom", source: "UK Government (BEIS, DEFRA, DESNZ)", datasetYear: "2026" },
  { row: 16, activity: "Flight, Long haul (>3700 km)", unit: "passenger.km", factorCategory: "Economy class", ef: 0.00011704, geography: "United Kingdom", source: "UK Government (BEIS, DEFRA, DESNZ)", datasetYear: "2026" },
  { row: 17, activity: "Flight, Long haul (>3700 km)", unit: "passenger.km", factorCategory: "Business class", ef: 0.00033939999999999996, geography: "United Kingdom", source: "UK Government (BEIS, DEFRA, DESNZ)", datasetYear: "2026" },
  { row: 18, activity: "Hotel", unit: "room-night", factorCategory: "2-star", ef: 0.02852664207609734, geography: "Guangdong Province", source: "Greenview", datasetYear: "2026" },
  { row: 19, activity: "Hotel", unit: "room-night", factorCategory: "3-star", ef: 0.04308913254630811, geography: "Jakarta", source: "Greenview", datasetYear: "2026" },
  { row: 20, activity: "Hotel", unit: "room-night", factorCategory: "4-star", ef: 0.05538054976084976, geography: "Jakarta", source: "Greenview", datasetYear: "2026" },
  { row: 21, activity: "Hotel", unit: "room-night", factorCategory: "5-star", ef: 0.07044041618037514, geography: "Malaysia", source: "Greenview", datasetYear: "2026" },
];
