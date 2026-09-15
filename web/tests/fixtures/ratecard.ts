import type { RateCardRow } from "@/src/lib/gateway";

const r = (row: number, activity: string, unit: string, factorCategory: string, ef: number): RateCardRow =>
  ({ row, activity, unit, factorCategory, ef, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" });

export const RATE_CARD_ROWS: RateCardRow[] = [
  r(2, "Car", "km", "Petrol", 1.62e-4),
  r(3, "Car", "km", "Diesel", 1.73e-4),
  r(4, "Car", "km", "Electricity", 2.95e-5),
  r(5, "Car", "km", "Unknown", 1.66e-4),
  r(6, "Motorcycle", "km", "Petrol", 7.91e-5),
  r(7, "Motorcycle", "km", "Electricity", 5.65e-6),
  r(8, "Motorcycle", "km", "Unknown", 7.91e-5),
  r(9, "Bus", "passenger.km", "Diesel", 1.45e-4),
  r(10, "Bus", "passenger.km", "Electricity", 1.76e-5),
  r(11, "Bus", "passenger.km", "Unknown", 1.45e-4),
  r(12, "Mini Bus (Angkot/Jaklingko)", "passenger.km", "NO CHOICE", 1.23e-4),
  r(13, "LRT / MRT / KRL", "passenger.km", "NO CHOICE", 2.04e-5),
  r(14, "Flight, Short haul (max 3700 km)", "passenger.km", "Economy class", 1.26e-4),
  r(15, "Flight, Short haul (max 3700 km)", "passenger.km", "Business class", 1.89e-4),
  r(16, "Flight, Long haul (>3700 km)", "passenger.km", "Economy class", 1.17e-4),
  r(17, "Flight, Long haul (>3700 km)", "passenger.km", "Business class", 3.39e-4),
  r(18, "Hotel", "room-night", "2-star", 2.85e-2),
  r(19, "Hotel", "room-night", "3-star", 4.31e-2),
  r(20, "Hotel", "room-night", "4-star", 5.54e-2),
  r(21, "Hotel", "room-night", "5-star", 7.04e-2),
];
