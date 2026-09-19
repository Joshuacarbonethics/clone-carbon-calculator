import { unstable_cache } from "next/cache";
import { callGateway } from "@/src/lib/gateway";
import type { LatLng } from "@/src/lib/calc";
import type { PlaceCandidate } from "@/src/lib/places";

/**
 * Adapter ke layanan Maps bawaan Apps Script (Maps.newGeocoder / Maps.newDirectionFinder) --
 * gratis, tanpa GCP/billing, tapi kuotanya dibagi dengan akun script owner. geocode() cuma
 * dipakai sebagai fallback "Search more" di PlaceField -- live-suggestion sehari-hari lewat
 * places.ts (Photon), yang tidak berbagi kuota ini.
 */
export async function geocode(query: string): Promise<PlaceCandidate[]> {
  const d = await callGateway<{ status: string; candidates: (PlaceCandidate & { placeId: string | null })[] }>(
    "geocode",
    { query },
  );
  return (d.candidates ?? []).slice(0, 3).map(({ label, lat, lng }) => ({ label, lat, lng }));
}

/** ~11m -- cukup rapat buat titik "praktis sama" (parkiran vs pintu gerbang), cukup renggang
 * buat klik ulang di lokasi yang sama menghasilkan cache-hit yang sama. */
function roundCoord(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

const PROVIDER_TIMEOUT_MS = 5_000;

/** Timeout pendek KHUSUS ORS/OSRM (beda dari gateway.ts yang 30 detik buat Apps Script) --
 * ini cuma langkah 1-2 dari rantai fallback, jadi kalau salah satu ngambang, harus cepat
 * menyerah dan lanjut ke penyedia berikutnya, bukan ikut menahan seluruh rantai. */
async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** https://openrouteservice.org -- gratis (butuh API key, daftar di dashboard mereka),
 * berbasis OpenStreetMap, quota harian milik sendiri (tidak dibagi kuota lain seperti
 * Apps Script). Sumber utama karena quotanya paling terjamin di antara ketiganya. */
async function fetchOrsMeters(from: LatLng, to: LatLng): Promise<number> {
  const key = process.env.ORS_API_KEY;
  if (!key) throw new Error("ORS_API_KEY belum diisi");
  const url = `https://api.openrouteservice.org/v2/directions/driving-car?start=${from.lng},${from.lat}&end=${to.lng},${to.lat}`;
  const res = await fetchWithTimeout(url, { headers: { Authorization: key } });
  if (!res.ok) throw new Error(`ORS gagal: ${res.status}`);
  const data = (await res.json().catch(() => ({}))) as { features?: { properties?: { summary?: { distance?: number } } }[] };
  const meters = data.features?.[0]?.properties?.summary?.distance;
  if (typeof meters !== "number") throw new Error("ORS: distance tidak ditemukan di respons");
  return meters;
}

/** https://project-osrm.org -- server demo publik, gratis, TANPA API key (satu level
 * kepercayaan dengan Photon di places.ts: layanan komunitas, best-effort, bukan produk
 * dengan SLA). Fallback kalau ORS gagal atau ORS_API_KEY belum diisi. */
async function fetchOsrmMeters(from: LatLng, to: LatLng): Promise<number> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`OSRM gagal: ${res.status}`);
  const data = (await res.json().catch(() => ({}))) as { code?: string; routes?: { distance?: number }[] };
  const meters = data.routes?.[0]?.distance;
  if (data.code !== "Ok" || typeof meters !== "number") throw new Error("OSRM: rute tidak ditemukan");
  return meters;
}

/** Jalur lama: Apps Script (Maps.newDirectionFinder(), gratis tapi kuotanya dibagi). Sekarang
 * jadi penyedia TERAKHIR, bukan satu-satunya -- lihat komentar getDistanceKmUncached di bawah. */
async function fetchAppsScriptMeters(from: LatLng, to: LatLng): Promise<number> {
  const d = await callGateway<{ found: boolean; meters: number | null; km: number | null }>("route", { from, to });
  if (!d.found || d.meters == null) throw new Error("rute tidak ditemukan");
  return d.meters;
}

/**
 * ENABLE_DISTANCE_FALLBACK belum di-set/kosong (default) -> Apps Script saja, PERSIS seperti
 * sebelum ORS/OSRM ditambahkan -- dipakai supaya perilaku produksi bisa tetap stabil (mis.
 * pas demo langsung ke klien) sementara rantai baru masih dites, tinggal di-set "true" kalau
 * sudah siap pindah, tanpa perlu deploy ulang kode.
 */
function providerChain(): Array<(from: LatLng, to: LatLng) => Promise<number>> {
  return process.env.ENABLE_DISTANCE_FALLBACK === "true"
    ? [fetchOrsMeters, fetchOsrmMeters, fetchAppsScriptMeters]
    : [fetchAppsScriptMeters];
}

/**
 * Rantai fallback (kalau ENABLE_DISTANCE_FALLBACK=true): OpenRouteService -> OSRM -> Apps
 * Script/Google Maps. Kalau semua penyedia yang aktif gagal, lempar -- Ground.tsx sudah punya
 * fallback-nya sendiri di sisi klien (estimasi garis lurus/haversine) begitu /api/distance
 * akhirnya mengembalikan error.
 */
async function getDistanceKmUncached(from: LatLng, to: LatLng): Promise<number> {
  const providers = providerChain();
  let lastError: unknown;
  for (const provider of providers) {
    try {
      const meters = await provider(from, to);
      return Math.round(meters / 100) / 10;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("semua penyedia jarak gagal");
}

/**
 * Jarak jalan raya antar dua titik praktis tidak berubah, jadi cache-nya sengaja panjang (30
 * hari) dan dibagi lintas SEMUA tamu/event -- bukan cuma dalam satu sesi. Ini yang paling sering
 * menembak Apps Script (satu call per ground trip), jadi cache-hit di sini langsung mengurangi
 * beban kuota yang dulu bikin /api/distance 503 pas banyak trip diisi bersamaan.
 */
const cachedGetDistanceKm = unstable_cache(getDistanceKmUncached, ["route-km"], {
  tags: ["route"],
  revalidate: 2_592_000,
});

export async function getDistanceKm(from: LatLng, to: LatLng): Promise<number> {
  return cachedGetDistanceKm(
    { lat: roundCoord(from.lat), lng: roundCoord(from.lng) },
    { lat: roundCoord(to.lat), lng: roundCoord(to.lng) },
  );
}
