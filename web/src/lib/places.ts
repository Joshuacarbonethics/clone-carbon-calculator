import "server-only";

export interface PlaceCandidate { label: string; lat: number; lng: number }

/**
 * Adapter pencarian & reverse-geocode tempat. Pakai Photon (instans publik komoot, berbasis
 * OpenStreetMap) -- gratis, tanpa API key, tanpa akun GCP/billing. Kalau nanti pindah provider,
 * cukup berkas ini yang berubah (lihat pola yang sama di distance.ts untuk rute/jarak).
 */

const PHOTON_BASE = process.env.PHOTON_BASE_URL?.trim() || "https://photon.komoot.io";
const TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_LIMIT = 250;

const searchCache = new Map<string, {
  expiresAt: number;
  value: Promise<PlaceCandidate[]>;
}>();

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

interface PhotonResponse { features?: PhotonFeature[] }

function labelOf(properties: PhotonFeature["properties"]): string {
  const parts = [
    properties.name,
    properties.street,
    properties.district ?? properties.locality,
    properties.city ?? properties.county,
    properties.state,
    properties.country,
  ].filter((part): part is string => Boolean(part));
  return [...new Set(parts)].join(", ");
}

async function fetchPhoton(path: string, params: Record<string, string>): Promise<PhotonResponse> {
  const url = new URL(path, PHOTON_BASE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CarbonEthics-Calculator/1.0" },
      next: { revalidate: 3_600 },
    });
    if (!response.ok) throw new Error(`Photon ${path} returned ${response.status}`);
    return (await response.json()) as PhotonResponse;
  } finally {
    clearTimeout(timer);
  }
}

// Restrict ke Indonesia (bukan cuma bias): scope form ini cuma trip darat, yang selalu domestik.
export async function searchPlaces(query: string): Promise<PlaceCandidate[]> {
  const normalized = query.trim().replace(/\s+/g, " ").toLocaleLowerCase("en");
  const cached = searchCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) searchCache.delete(normalized);

  const request = fetchPhoton("/api", {
    q: query.trim(),
    limit: "5",
    lang: "en",
    countrycode: "ID",
    lat: "-2.5",
    lon: "118",
    zoom: "5",
  }).then((data) => (data.features ?? [])
    .map((feature) => ({
      label: labelOf(feature.properties),
      lat: feature.geometry.coordinates[1],
      lng: feature.geometry.coordinates[0],
    }))
    .filter((candidate) => candidate.label));

  if (searchCache.size >= CACHE_LIMIT) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined) searchCache.delete(oldest);
  }
  searchCache.set(normalized, { expiresAt: Date.now() + CACHE_TTL_MS, value: request });

  try {
    return await request;
  } catch (error) {
    if (searchCache.get(normalized)?.value === request) searchCache.delete(normalized);
    throw error;
  }
}

// Koordinat yang dibalikin SELALU koordinat yang diklik (persis), bukan titik snap Photon --
// biar presisi klik peta tidak hilang. Reverse geocode di sini cuma buat cari label tampilan.
export async function reversePlace(lat: number, lng: number): Promise<PlaceCandidate | null> {
  const data = await fetchPhoton("/reverse", {
    lat: String(lat),
    lon: String(lng),
    limit: "1",
    lang: "en",
  });
  const label = labelOf(data.features?.[0]?.properties ?? {});
  return label ? { label, lat, lng } : null;
}
