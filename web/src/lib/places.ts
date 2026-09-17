import "server-only";

export interface PlaceCandidate { label: string; lat: number; lng: number }

/**
 * Adapter pencarian & reverse-geocode tempat. Pakai Photon (instans publik komoot, berbasis
 * OpenStreetMap) -- gratis, tanpa API key, tanpa akun GCP/billing. Kalau nanti pindah provider,
 * cukup berkas ini yang berubah (lihat pola yang sama di distance.ts untuk rute/jarak).
 */

const PHOTON_BASE = "https://photon.komoot.io";
const TIMEOUT_MS = 8_000;

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string; street?: string; city?: string; state?: string; country?: string;
  };
}
interface PhotonResponse { features?: PhotonFeature[] }

function labelOf(p: PhotonFeature["properties"]): string {
  return [p.name, p.street, p.city, p.state, p.country].filter(Boolean).join(", ");
}

async function fetchPhoton(path: string, params: Record<string, string>): Promise<PhotonResponse> {
  const url = new URL(path, PHOTON_BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`Photon ${path} balas status ${res.status}`);
    return (await res.json()) as PhotonResponse;
  } finally {
    clearTimeout(timer);
  }
}

// Restrict ke Indonesia (bukan cuma bias): scope form ini cuma trip darat, yang selalu domestik.
export async function searchPlaces(query: string): Promise<PlaceCandidate[]> {
  const data = await fetchPhoton("/api", {
    q: query, limit: "5", lang: "en", countrycode: "ID", lat: "-2.5", lon: "118", zoom: "5",
  });
  return (data.features ?? [])
    .map((f) => ({ label: labelOf(f.properties), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }))
    .filter((c) => c.label);
}

// Koordinat yang dibalikin SELALU koordinat yang diklik (persis), bukan titik snap Photon --
// biar presisi klik peta tidak hilang. Reverse geocode di sini cuma buat cari label tampilan.
export async function reversePlace(lat: number, lng: number): Promise<PlaceCandidate | null> {
  const data = await fetchPhoton("/reverse", { lat: String(lat), lon: String(lng), limit: "1", lang: "en" });
  const label = labelOf(data.features?.[0]?.properties ?? {});
  return label ? { label, lat, lng } : null;
}
