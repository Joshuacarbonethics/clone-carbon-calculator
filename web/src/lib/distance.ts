import { callGateway } from "@/src/lib/gateway";
import type { LatLng } from "@/src/lib/calc";
import type { PlaceCandidate } from "@/src/lib/places";

/**
 * Adapter jarak. Hari ini memanggil layanan Maps bawaan Apps Script.
 * Kalau nanti pindah ke Google Maps Platform, hanya berkas ini yang berubah.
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
  const data = await callGateway<{
    status: string;
    candidates: (PlaceCandidate & { placeId: string | null })[];
  }>("geocode", { query });
  return (data.candidates ?? [])
    .slice(0, 3)
    .map(({ label, lat, lng }) => ({ label, lat, lng }));
}
