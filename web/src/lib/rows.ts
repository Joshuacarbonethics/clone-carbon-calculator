import type { Airport } from "@/src/lib/airports";
import { emissionTco2e, haulOf, haversineKm, hotelQuantity, LEGS, travelQuantity } from "@/src/lib/calc";
import type { RateCardRow } from "@/src/lib/gateway";
import { efKey, type RateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";

export type Scope = "ground" | "flight" | "accommodation";

export interface ComputedItem {
  scope: Scope;
  itemNo: number;
  segmentNo: number | "";
  row: RateCardRow;
  oneWayKm: number | "";
  haulBand: "short" | "long" | "";
  quantity: number;
  tco2e: number;
  needsReview: boolean;
  reviewReason: string;
}

export interface Computed {
  items: ComputedItem[];
  groundKg: number;
  flightKg: number;
  hotelKg: number;
  totalKg: number;
  totalTco2e: number;
}

/** Alasan tinjau ketika hitungan memakai snapshot beku, bukan rate card hidup. */
export const SNAPSHOT_REVIEW_REASON = "rate card snapshot fallback";

export function computeSubmission(input: Submission, rc: RateCard, airports: Airport[]): Computed {
  const items: ComputedItem[] = [];
  const ap = new Map(airports.map((a) => [a.iata, a]));

  input.ground.forEach((g, i) => {
    const mode = rc.groundModes.find((m) => m.id === g.mode);
    const choice = mode?.choices.find((c) => c.id === g.choice);
    if (!mode || !choice) throw new Error(`pilihan darat tidak dikenal: ${g.mode}/${g.choice}`);
    // Unit = km -> pengali jarak adalah jumlah leg (satu kendaraan per tamu).
    const quantity = travelQuantity(g.oneWayKm);
    const manual = g.distanceSource === "manual";
    const haversineFallback = g.distanceSource === "haversine";
    const reviewReason = manual
      ? "distance entered manually"
      : haversineFallback
        ? "distance estimated via straight-line (haversine) fallback -- route lookup failed"
        : "";
    items.push({
      scope: "ground", itemNo: i + 1, segmentNo: "", row: choice.row,
      oneWayKm: g.oneWayKm, haulBand: "", quantity,
      tco2e: emissionTco2e(quantity, choice.row.ef),
      needsReview: manual || haversineFallback, reviewReason,
    });
  });

  input.flights.forEach((f, i) => {
    const legs = f.via ? [[f.from, f.via], [f.via, f.to]] : [[f.from, f.to]];
    legs.forEach(([a, b], s) => {
      const A = ap.get(a);
      const B = ap.get(b);
      if (!A || !B) throw new Error(`bandara tidak dikenal: ${A ? b : a}`);
      // Band dari jarak SEKALI JALAN per segmen, sebelum dikali 2.
      const km = haversineKm({ lat: A.lat, lng: A.lng }, { lat: B.lat, lng: B.lng });
      const band = haulOf(km);
      const row = rc.flight[band][f.cabinClass];
      // Unit = passenger.km -> pengali jarak adalah leg x penumpang (satu tamu per submission).
      const quantity = travelQuantity(km);
      items.push({
        scope: "flight", itemNo: i + 1, segmentNo: s + 1, row,
        oneWayKm: km, haulBand: band, quantity,
        tco2e: emissionTco2e(quantity, row.ef),
        needsReview: false, reviewReason: "",
      });
    });
  });

  input.hotels.forEach((h, i) => {
    const opt = rc.hotel.find((o) => o.star === h.star);
    if (!opt) throw new Error(`bintang hotel tidak dikenal: ${h.star}`);
    // Unit = room-night -> kamar x malam. Menginap bukan perjalanan: TIDAK dikali LEGS.
    const quantity = hotelQuantity(h.rooms, h.nights);
    items.push({
      scope: "accommodation", itemNo: i + 1, segmentNo: "", row: opt.row,
      oneWayKm: "", haulBand: "", quantity,
      tco2e: emissionTco2e(quantity, opt.row.ef),
      needsReview: false, reviewReason: "",
    });
  });

  // Rate card diambil dari snapshot beku (gateway tak terjangkau) -> SEMUA baris hasil
  // hitungan ini perlu ditinjau, apa pun alasannya sendiri. Faktornya bisa sudah basi
  // terhadap sheet, dan tanpa penanda ini baris snapshot tidak bisa dibedakan dari baris
  // yang dihitung memakai rate card hidup. Alasan lain (mis. jarak manual) TIDAK ditimpa,
  // digabung supaya jejak tinjauannya lengkap.
  if (rc.source === "snapshot") {
    for (const it of items) {
      it.reviewReason = it.reviewReason ? `${it.reviewReason}; ${SNAPSHOT_REVIEW_REASON}` : SNAPSHOT_REVIEW_REASON;
      it.needsReview = true;
    }
  }

  const kg = (s: Scope) => items.filter((x) => x.scope === s).reduce((t, x) => t + x.tco2e, 0) * 1000;
  const groundKg = kg("ground");
  const flightKg = kg("flight");
  const hotelKg = kg("accommodation");
  const totalKg = groundKg + flightKg + hotelKg;
  return { items, groundKg, flightKg, hotelKg, totalKg, totalTco2e: totalKg / 1000 };
}

/** Sidik jari isi rate card (FNV-1a 32 bit). Isi identik -> versi identik. */
export function rateCardVersion(rc: RateCard): string {
  const text = JSON.stringify([...rc.byKey.values()].map((r) => [r.activity, r.unit, r.factorCategory, r.ef]));
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const latlng = (p?: { lat: number; lng: number }) => (p ? `${p.lat},${p.lng}` : "");

/**
 * Urutan kolom WAJIB sama dengan DETAIL_HEADERS di apps-script/Code.js (44 kolom).
 * Komentar indeks di bawah memakai nama kolom persis seperti di array itu.
 *
 * phone_number/organization (7-8) disisipkan SETELAH guest_category (6), bukan menggantikannya
 * -- guest_category legacy compatibility field buat kiriman dari UI lama, tidak pernah dipetakan
 * ke organization. guestCategory sekarang opsional di schema, jadi default ke "" di sini.
 */
export function buildDetailRows(
  id: string, at: string, input: Submission, c: Computed, appVersion: string, rcVersion: string,
): unknown[][] {
  const base = [
    id, at, input.event, input.name, input.email,
    input.guestCategory ?? "", input.phoneNumber, input.organization,
  ];
  return c.items.map((it) => {
    const g = it.scope === "ground" ? input.ground[it.itemNo - 1] : undefined;
    const f = it.scope === "flight" ? input.flights[it.itemNo - 1] : undefined;
    const h = it.scope === "accommodation" ? input.hotels[it.itemNo - 1] : undefined;
    const seg = !f ? ["", ""] : !f.via ? [f.from, f.to] : it.segmentNo === 1 ? [f.from, f.via] : [f.via, f.to];
    return [
      // 0-7   submission_id, submitted_at, event, name, email, guest_category, phone_number, organization
      ...base,
      // 8-10  scope, item_no, segment_no
      it.scope, it.itemNo, it.segmentNo,
      // 11    mode
      g?.mode ?? "",
      // 12    fuel
      g && it.row.factorCategory !== "NO CHOICE" ? it.row.factorCategory : "",
      // 13-15 origin_typed, origin_selected, origin_latlng
      g?.originTyped ?? "", g?.originLabel ?? "", latlng(g?.originLatLng),
      // 16-18 destination_typed, destination_selected, destination_latlng
      g?.destinationTyped ?? "", g?.destinationLabel ?? "", latlng(g?.destinationLatLng),
      // 19-23 origin_airport, transit_airport, destination_airport, haul_band, cabin_class
      seg[0], f?.via ?? "", seg[1], it.haulBand, f?.cabinClass ?? "",
      // 24-27 city, star_rating, rooms, nights
      // Kolom kota SENGAJA dipertahankan sebagai slot kosong walau isiannya sudah dihapus dari
      // form: Apps Script menolak baris yang panjangnya bukan 42 atau 44 (normalisasiBarisIdentitas_),
      // jadi membuangnya di sini akan menggagalkan SELURUH kiriman sampai Apps Script dan header
      // sheet ikut diubah. Riwayat baris lama yang sudah berisi kota juga tetap sejajar.
      "", h?.star ?? "", h?.rooms ?? "", h?.nights ?? "",
      // 28    one_way_km
      it.oneWayKm,
      // 29    distance_source
      g ? g.distanceSource : f ? "haversine" : "",
      // 30    legs
      it.scope === "accommodation" ? "" : LEGS,
      // 31-32 quantity, unit
      it.quantity, it.row.unit,
      // 33-35 ef_key, ef_row, ef_tco2e_per_unit
      efKey(it.row), `${it.row.row}: ${efKey(it.row)}`, it.row.ef,
      // 36-38 ef_source, ef_geography, ef_dataset_year
      it.row.source, it.row.geography, it.row.datasetYear,
      // 39-40 rate_card_version, emission_tco2e
      rcVersion, it.tco2e,
      // 41-43 needs_review, review_reason, app_version
      it.needsReview, it.reviewReason, appVersion,
    ];
  });
}

/**
 * Angka kg yang dibulatkan satu desimal — SATU-SATUNYA sumber angka kg yang dipublikasikan.
 * total_kg WAJIB sama dengan ground_kg + flight_kg + hotel_kg yang SUDAH dibulatkan (bukan
 * hasil pembulatan terpisah dari totalKg mentah) supaya baris sheet cross-foot persis untuk
 * audit ESG. Lihat OPEN_ISSUES / task-8 fix round 1.
 *
 * Dipakai bersama oleh baris Submissions DAN respons /api/submit: kalau respons memakai
 * angka mentah, layar Result bisa menampilkan total yang berbeda 0,1 kg dari yang tersimpan
 * di sheet — persis kelas selisih diam-diam yang proyek ini ada untuk mencegah.
 */
export function roundedKg(c: Computed): { groundKg: number; flightKg: number; hotelKg: number; totalKg: number } {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const groundKg = r1(c.groundKg);
  const flightKg = r1(c.flightKg);
  const hotelKg = r1(c.hotelKg);
  return { groundKg, flightKg, hotelKg, totalKg: groundKg + flightKg + hotelKg };
}

/**
 * Urutan kolom WAJIB sama dengan SUBMISSION_HEADERS di apps-script/Code.js (14 kolom):
 * submission_id, submitted_at, event, name, email, guest_category, phone_number, organization,
 * ground_kg, flight_kg, hotel_kg, total_kg, total_tco2e, app_version.
 */
export function buildSubmissionRow(
  id: string, at: string, input: Submission, c: Computed, appVersion: string,
): unknown[] {
  const { groundKg, flightKg, hotelKg, totalKg } = roundedKg(c);
  return [
    id, at, input.event, input.name, input.email,
    input.guestCategory ?? "", input.phoneNumber, input.organization,
    groundKg, flightKg, hotelKg, totalKg, c.totalTco2e, appVersion,
  ];
}
