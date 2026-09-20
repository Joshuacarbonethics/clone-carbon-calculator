import { describe, expect, it } from "vitest";
import {
  buildDetailRows, buildSubmissionRow, computeSubmission, rateCardVersion, roundedKg,
  SNAPSHOT_REVIEW_REASON,
} from "@/src/lib/rows";
import { buildRateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";
import type { Airport } from "@/src/lib/airports";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);
const V = rateCardVersion(rc);
const AT = "2026-09-20T09:00:00+07:00";
const airports: Airport[] = [
  { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" },
  { iata: "SIN", name: "Changi", city: "Singapore", country: "Singapore", lat: 1.36442, lng: 103.991531, type: "large_airport" },
  { iata: "AMS", name: "Schiphol", city: "Amsterdam", country: "Netherlands", lat: 52.308601, lng: 4.76389, type: "large_airport" },
];

const input: Submission = {
  event: "jakarta-summit",
  name: "Test Guest",
  email: "guest@example.com",
  guestCategory: "Peserta",
  phoneNumber: "",
  organization: "",
  ground: [{
    mode: "car", choice: "petrol",
    originTyped: "Sme Tower", originLabel: "Sme Tower, Kuningan", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "Pejaten", destinationLabel: "Pejaten, Jakarta", destinationLatLng: { lat: -6.28, lng: 106.83 },
    oneWayKm: 35.3, distanceSource: "maps",
  }],
  flights: [{ from: "CGK", via: "SIN", to: "AMS", cabinClass: "Economy" }],
  hotels: [{ star: 4, rooms: 1, nights: 2 }],
};

describe("computeSubmission", () => {
  const c = computeSubmission(input, rc, airports);

  it("darat dikali 2", () => expect(c.groundKg).toBeCloseTo(11.4, 1));
  it("pesawat memakai haul per segmen", () => expect(c.flightKg).toBeCloseTo(2682.6, 0));
  it("hotel tidak dikali 2", () => expect(c.hotelKg).toBeCloseTo(110.8, 1));
  it("total konsisten", () => expect(c.totalKg).toBeCloseTo(c.groundKg + c.flightKg + c.hotelKg, 6));
  it("menyimpan tCO2e", () => expect(c.totalTco2e).toBeCloseTo(c.totalKg / 1000, 9));

  it("transit jadi dua baris detail dengan band berbeda", () => {
    const rows = buildDetailRows("id-1", AT, input, c, "1.0.0", V).filter((r) => r[8] === "flight");
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r[22])).toEqual(["short", "long"]);
  });

  it("Submissions 14 kolom, Details 44 kolom (phone_number + organization disisipkan setelah guest_category)", () => {
    const summaryRow = buildSubmissionRow("id-1", AT, input, c, "1.0.0");
    expect(summaryRow).toHaveLength(14);
    expect(summaryRow.slice(0, 8)).toEqual(["id-1", AT, "jakarta-summit", "Test Guest", "guest@example.com", "Peserta", "", ""]);
    for (const r of buildDetailRows("id-1", AT, input, c, "1.0.0", V)) {
      expect(r).toHaveLength(44);
      expect(r.slice(0, 8)).toEqual(["id-1", AT, "jakarta-summit", "Test Guest", "guest@example.com", "Peserta", "", ""]);
    }
  });

  it("total_kg di baris submission = ground_kg + flight_kg + hotel_kg yang sudah dibulatkan (cross-foot exact)", () => {
    const row = buildSubmissionRow("id-1", AT, input, c, "1.0.0");
    const [groundKg, flightKg, hotelKg, totalKg] = [row[8], row[9], row[10], row[11]] as number[];
    // Bukan cek terhadap c.totalKg mentah -- itu bisa beda 0.1 kg dari hasil
    // pembulatan independen. Yang wajib benar adalah penjumlahan tiga nilai
    // yang SUDAH dibulatkan dan tertulis di kolom sebelah-sebelahnya di sheet.
    expect(totalKg).toBe(groundKg + flightKg + hotelKg);
  });

  it("jarak manual ditandai perlu ditinjau", () => {
    const manual: Submission = { ...input, ground: [{ ...input.ground[0], distanceSource: "manual" }] };
    const rows = buildDetailRows("id-2", AT, manual, computeSubmission(manual, rc, airports), "1.0.0", V);
    expect(rows[0][29]).toBe("manual");
    expect(rows[0][41]).toBe(true);
  });

  // Fallback otomatis (garis lurus) saat /api/distance gagal -- guest TIDAK diminta isi
  // apa pun, jadi ini beda dari "manual" (dulu guest yang ketik sendiri angkanya).
  it("jarak haversine (fallback otomatis saat routing gagal) ditandai perlu ditinjau, dengan alasan yang beda dari manual", () => {
    const haversine: Submission = { ...input, ground: [{ ...input.ground[0], distanceSource: "haversine" }] };
    const c = computeSubmission(haversine, rc, airports);
    const rows = buildDetailRows("id-2b", AT, haversine, c, "1.0.0", V);
    expect(rows[0][29]).toBe("haversine");
    expect(rows[0][41]).toBe(true);
    expect(c.items[0].reviewReason).not.toBe("distance entered manually");
    expect(c.items[0].reviewReason).toMatch(/straight-line|haversine/i);
  });

  it("pilihan Unknown tercatat bersama baris rate card yang dipakai", () => {
    const unk: Submission = { ...input, ground: [{ ...input.ground[0], choice: "unknown" }] };
    const rows = buildDetailRows("id-3", AT, unk, computeSubmission(unk, rc, airports), "1.0.0", V);
    expect(rows[0][12]).toBe("Unknown");
    expect(String(rows[0][34])).toBe("5: Car|km|Unknown");
  });

  it("phone_number dan organization terisi kalau input punya nilainya, dan guest_category tidak pernah dipetakan ke organization", () => {
    const withNew: Submission = { ...input, guestCategory: undefined, phoneNumber: "+62 812-345-678", organization: "CarbonEthics" };
    const row = buildSubmissionRow("id-4", AT, withNew, computeSubmission(withNew, rc, airports), "1.0.0");
    expect(row.slice(0, 8)).toEqual(["id-4", AT, "jakarta-summit", "Test Guest", "guest@example.com", "", "+62 812-345-678", "CarbonEthics"]);
  });

  // Field kota sudah dihapus dari form atas permintaan ESG. SLOT kolomnya sengaja dipertahankan:
  // Apps Script menolak baris yang panjangnya bukan 42 atau 44 (lihat normalisasiBarisIdentitas_),
  // jadi membuang kolomnya di sini akan membuat SELURUH kiriman gagal diproses sampai Apps Script
  // dan header sheet ikut diubah. Pembersihan kolomnya jadi pekerjaan terpisah.
  it("kolom kota hotel selalu kosong, tapi slotnya tetap ada supaya baris tetap 44 kolom", () => {
    const hotelRows = buildDetailRows("id-hotel", AT, input, c, "1.0.0", V).filter((r) => r[8] === "accommodation");
    expect(hotelRows.length).toBeGreaterThan(0);
    for (const r of hotelRows) {
      expect(r).toHaveLength(44);
      expect(r[24]).toBe("");
      // Dipasang bersama supaya tes ini gagal kalau slotnya bergeser, bukan diam-diam lolos
      // karena kebetulan menunjuk kolom lain yang memang kosong.
      expect(r[25]).toBe(4);
    }
  });

  it("rateCardVersion stabil untuk isi yang sama", () => {
    expect(rateCardVersion(buildRateCard(RATE_CARD_ROWS))).toBe(V);
  });
});

/**
 * Rate card yang berasal dari snapshot beku (gateway tak terjangkau) menghasilkan angka
 * dari faktor yang bisa sudah basi terhadap sheet. Tanpa penanda, baris itu tidak bisa
 * dibedakan dari baris yang dihitung memakai rate card hidup.
 */
describe("rate card dari snapshot menandai setiap baris perlu ditinjau", () => {
  const snapshotRc = { ...buildRateCard(RATE_CARD_ROWS), source: "snapshot" as const };
  const liveRc = { ...buildRateCard(RATE_CARD_ROWS), source: "live" as const };

  it("semua item (darat, pesawat, hotel) ditandai needsReview dengan alasan fallback", () => {
    const c = computeSubmission(input, snapshotRc, airports);
    expect(c.items).toHaveLength(4); // 1 darat + 2 segmen pesawat + 1 hotel
    expect(c.items.every((i) => i.needsReview)).toBe(true);
    expect(c.items.every((i) => i.reviewReason.includes(SNAPSHOT_REVIEW_REASON))).toBe(true);
  });

  it("alasan yang sudah ada tidak ditimpa, digabung", () => {
    const manual: Submission = { ...input, ground: [{ ...input.ground[0], distanceSource: "manual" }] };
    const c = computeSubmission(manual, snapshotRc, airports);
    expect(c.items[0].reviewReason).toBe(`distance entered manually; ${SNAPSHOT_REVIEW_REASON}`);
  });

  it("menembus ke kolom needs_review / review_reason di baris Details", () => {
    const c = computeSubmission(input, snapshotRc, airports);
    const rows = buildDetailRows("id-snap", AT, input, c, "1.0.0", V);
    for (const r of rows) {
      expect(r[41]).toBe(true);
      expect(r[42]).toBe(SNAPSHOT_REVIEW_REASON);
    }
  });

  it("rate card hidup TIDAK ditandai oleh alasan ini", () => {
    const c = computeSubmission(input, liveRc, airports);
    expect(c.items.some((i) => i.needsReview)).toBe(false);
    expect(c.items.some((i) => i.reviewReason.includes(SNAPSHOT_REVIEW_REASON))).toBe(false);
  });

  it("rate card tanpa penanda source (mis. dari tes lama) berperilaku seperti live", () => {
    const c = computeSubmission(input, buildRateCard(RATE_CARD_ROWS), airports);
    expect(c.items.some((i) => i.needsReview)).toBe(false);
  });
});

describe("roundedKg", () => {
  it("dipakai bersama baris sheet dan respons API, dan selalu cross-foot", () => {
    const c = computeSubmission(input, rc, airports);
    const r = roundedKg(c);
    expect(r.totalKg).toBe(r.groundKg + r.flightKg + r.hotelKg);
    const row = buildSubmissionRow("id-1", AT, input, c, "1.0.0");
    expect([row[8], row[9], row[10], row[11]]).toEqual([r.groundKg, r.flightKg, r.hotelKg, r.totalKg]);
  });
});

/**
 * Penjaga tambahan. Kasus CGK-SIN-AMS di atas menghasilkan band yang sama
 * ("short", "long") baik band dihitung dari jarak sekali jalan maupun dari
 * jarak pulang-pergi, jadi tes itu TIDAK bisa menangkap kesalahan urutan.
 * CGK-HKG sekali jalan 3259 km (short), pulang-pergi 6518 km (long):
 * kalau band salah dihitung setelah dikali 2, band jadi "long" dan tes ini merah.
 */
describe("haul band dihitung sebelum dikali LEGS", () => {
  const ap: Airport[] = [
    { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" },
    { iata: "HKG", name: "Hong Kong Intl", city: "Hong Kong", country: "Hong Kong", lat: 22.308919, lng: 113.914603, type: "large_airport" },
  ];
  const s: Submission = {
    event: "", name: "Guest", email: "g@example.com", guestCategory: "Peserta",
    phoneNumber: "", organization: "",
    ground: [], flights: [{ from: "CGK", to: "HKG", cabinClass: "Economy" }], hotels: [],
  };
  const c = computeSubmission(s, rc, ap);

  it("band short, bukan long", () => {
    expect(c.items[0].haulBand).toBe("short");
    expect(c.items[0].oneWayKm).toBeCloseTo(3259.0, 1);
  });

  it("quantity tetap pulang-pergi", () => {
    expect(c.items[0].quantity).toBeCloseTo(Number(c.items[0].oneWayKm) * 2, 9);
    // 6518.08 passenger.km x 1.26e-4 tCO2e = 0.8213 tCO2e = 821.3 kg
    expect(c.flightKg).toBeCloseTo(821.3, 1);
  });
});
