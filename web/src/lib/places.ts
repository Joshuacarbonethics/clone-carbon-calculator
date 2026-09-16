import "server-only";

export interface PlaceCandidate { label: string; lat: number; lng: number }

const PHOTON_BASE = "https://photon.komoot.io";
const TIMEOUT_MS = 8_000;

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

interface PhotonResponse { features?: PhotonFeature[] }

function labelOf(properties: PhotonFeature["properties"]): string {
  return [properties.name, properties.street, properties.city, properties.state, properties.country]
    .filter(Boolean)
    .join(", ");
}

async function fetchPhoton(path: string, params: Record<string, string>): Promise<PhotonResponse> {
  const url = new URL(path, PHOTON_BASE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw new Error(`Photon ${path} returned ${response.status}`);
    return (await response.json()) as PhotonResponse;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchPlaces(query: string): Promise<PlaceCandidate[]> {
  const data = await fetchPhoton("/api", {
    q: query,
    limit: "5",
    lang: "en",
    countrycode: "ID",
    lat: "-2.5",
    lon: "118",
    zoom: "5",
  });

  return (data.features ?? [])
    .map((feature) => ({
      label: labelOf(feature.properties),
      lat: feature.geometry.coordinates[1],
      lng: feature.geometry.coordinates[0],
    }))
    .filter((candidate) => candidate.label);
}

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
