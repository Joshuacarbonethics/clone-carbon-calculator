import { callGateway } from "@/src/lib/gateway";
import type { LatLng } from "@/src/lib/calc";
import type { PlaceCandidate } from "@/src/lib/places";

/**
 * Adapter ke layanan Maps bawaan Apps Script (Maps.newGeocoder / Maps.newDirectionFinder) --
 * gratis, tanpa GCP/billing, tapi kuotanya dibagi dengan akun script owner. getDistanceKm dipakai
 * terus buat tiap trip. geocode() cuma dipakai sebagai fallback "Search more" di PlaceField --
 * live-suggestion sehari-hari lewat places.ts (Photon), yang tidak berbagi kuota ini.
 */
export async function getDistanceKm(from: LatLng, to: LatLng): Promise<number> {
  const d = await callGateway<{ found: boolean; meters: number | null; km: number | null }>("route", {
    from: { lat: from.lat, lng: from.lng },
    to: { lat: to.lat, lng: to.lng },
  });
  if (!d.found || d.meters == null) throw new Error("rute tidak ditemukan");
  return Math.round(d.meters / 100) / 10;
}

export async function geocode(query: string): Promise<PlaceCandidate[]> {
  const d = await callGateway<{ status: string; candidates: (PlaceCandidate & { placeId: string | null })[] }>(
    "geocode",
    { query },
  );
  return (d.candidates ?? []).slice(0, 3).map(({ label, lat, lng }) => ({ label, lat, lng }));
}
