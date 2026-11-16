import snapshot from "@/src/lib/airports-snapshot.json";

export interface Airport {
  iata: string; name: string; city: string; country: string;
  lat: number; lng: number; type: string;
}

const RANK: Record<string, number> = { large_airport: 0, medium_airport: 1, small_airport: 2 };

export function browseAirports(list: Airport[], limit = 8): Airport[] {
  return [...list]
    .sort((a, b) =>
      (RANK[a.type] ?? 9) - (RANK[b.type] ?? 9)
      || a.city.localeCompare(b.city)
      || a.iata.localeCompare(b.iata))
    .slice(0, limit);
}

export function parseAirports(headers: string[], rows: unknown[][]): Airport[] {
  const i = (nama: string) => headers.findIndex((h) => h.trim().toLowerCase() === nama.toLowerCase());
  const iIata = i("IATA"), iName = i("Airport"), iCity = i("City / Municipality");
  const iCountry = i("Country"), iLat = i("Latitude"), iLng = i("Longitude"), iType = i("Airport Type");
  if (iIata < 0 || iLat < 0 || iLng < 0) throw new Error("tab Airport Data kehilangan kolom wajib");
  if (iName < 0) console.warn("parseAirports: kolom 'Airport' tidak ditemukan, name akan kosong");
  if (iCity < 0) console.warn("parseAirports: kolom 'City / Municipality' tidak ditemukan, city akan kosong");
  if (iCountry < 0) console.warn("parseAirports: kolom 'Country' tidak ditemukan, country akan kosong");
  if (iType < 0) console.warn("parseAirports: kolom 'Airport Type' tidak ditemukan, type akan kosong");

  const out: Airport[] = [];
  for (const r of rows) {
    const iata = String(r[iIata] ?? "").trim().toUpperCase();
    const rawLat = String(r[iLat] ?? "").trim();
    const rawLng = String(r[iLng] ?? "").trim();
    const lat = rawLat === "" ? NaN : Number(rawLat);
    const lng = rawLng === "" ? NaN : Number(rawLng);
    if (!iata || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    out.push({
      iata,
      name: String(r[iName] ?? "").trim(),
      city: String(r[iCity] ?? "").trim(),
      country: String(r[iCountry] ?? "").trim(),
      lat, lng,
      type: String(r[iType] ?? "").trim(),
    });
  }
  return out;
}

/**
 * Daftar begitu field bandara diklik, SEBELUM tamu ketik apa pun -- bukan "populer" (tidak
 * ada data traffic yang bisa disitasi buat itu), cuma large_airport supaya dropdown-nya
 * relevan dan tetap masuk akal untuk di-scroll, bukan menumpahkan ribuan baris sekaligus.
 * Indonesia duluan karena event yang pakai kalkulator ini berbasis Indonesia.
 */
export function defaultAirports(list: Airport[], limit = 50): Airport[] {
  const large = list.filter((a) => a.type === "large_airport");
  const indonesia = large.filter((a) => a.country === "Indonesia").sort((a, b) => a.city.localeCompare(b.city));
  const rest = large.filter((a) => a.country !== "Indonesia").sort((a, b) => a.city.localeCompare(b.city));
  return [...indonesia, ...rest].slice(0, limit);
}

export function searchAirports(list: Airport[], q: string, limit = 8): Airport[] {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  const skor = (a: Airport): number | null => {
    if (a.iata.toLowerCase() === s) return 0;
    if (a.city.toLowerCase().startsWith(s)) return 1;
    if (a.name.toLowerCase().includes(s)) return 2;
    if (a.city.toLowerCase().includes(s)) return 3;
    return null;
  };
  return list
    .map((a) => ({ a, s: skor(a) }))
    .filter((x): x is { a: Airport; s: number } => x.s !== null)
    .sort((x, y) => x.s - y.s || (RANK[x.a.type] ?? 9) - (RANK[y.a.type] ?? 9) || x.a.iata.localeCompare(y.a.iata))
    .slice(0, limit)
    .map((x) => x.a);
}

/**
 * Dibekukan saat build dari tab Airport Data, 2026-09-17. Tabel bandara dianggap final
 * untuk waktu yang lama -- perubahan lewat developer (regenerate file ini), bukan ESG
 * edit sheet langsung. Karena itu tidak ada lagi panggilan gateway di jalur baca ini.
 */
const AIRPORTS: Airport[] = parseAirports(snapshot.headers, snapshot.rows);

export async function getAirports(): Promise<Airport[]> {
  return AIRPORTS;
}
