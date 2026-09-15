import { callGateway } from "@/src/lib/gateway";
import type { LatLng } from "@/src/lib/calc";

export interface GeocodeCandidate { label: string; lat: number; lng: number; placeId: string | null }

/**
 * Adapter jarak. Hari ini memanggil layanan Maps bawaan Apps Script.
 * Kalau nanti pindah ke Google Maps Platform, hanya berkas ini yang berubah.
 */
export async function geocode(query: string): Promise<GeocodeCandidate[]> {
  const d = await callGateway<{ status: string; candidates: GeocodeCandidate[] }>("geocode", { query });
  return (d.candidates ?? []).slice(0, 3);
}

export async function getDistanceKm(from: LatLng, to: LatLng): Promise<number> {
  const d = await callGateway<{ found: boolean; meters: number | null; km: number | null }>("route", {
    from: { lat: from.lat, lng: from.lng },
    to: { lat: to.lat, lng: to.lng },
  });
  if (!d.found || d.meters == null) throw new Error("rute tidak ditemukan");
  return Math.round(d.meters / 100) / 10;
}
