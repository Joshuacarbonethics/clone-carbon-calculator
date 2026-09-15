export type LatLng = { lat: number; lng: number };

/** Ambang haul band. Nilai ini keputusan ESG, bukan definisi geografis DEFRA. */
export const HAUL_KM = 3700;
/** Semua perjalanan dianggap pulang-pergi. */
export const LEGS = 2;
const R_KM = 6371;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle, R = 6371. TANPA uplift 8%: faktor DESNZ sudah memuatnya. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat) - rad(a.lat);
  const dLng = rad(b.lng) - rad(a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R_KM * 2 * Math.asin(Math.sqrt(h));
}

/** Dinilai dari jarak SEKALI JALAN per segmen, sebelum dikali 2. */
export function haulOf(oneWayKm: number): "short" | "long" {
  return oneWayKm <= HAUL_KM ? "short" : "long";
}

export function travelQuantity(oneWayKm: number): number {
  return oneWayKm * LEGS;
}

/** Malam menginap bukan perjalanan, jadi tidak dikali 2. */
export function hotelQuantity(rooms: number, nights: number): number {
  return rooms * nights;
}

export function emissionTco2e(quantity: number, efTco2ePerUnit: number): number {
  return quantity * efTco2ePerUnit;
}
