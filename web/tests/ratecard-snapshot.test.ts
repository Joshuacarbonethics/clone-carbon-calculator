import { describe, expect, it } from "vitest";
import { buildRateCard } from "@/src/lib/ratecard";
import { SNAPSHOT_ROWS } from "@/src/lib/ratecard-snapshot";

/**
 * SNAPSHOT_ROWS sekarang SUMBER UTAMA (getRateCard() tidak lagi memanggil gateway), jadi
 * provenance di sini langsung menentukan kolom 34-36 tab Details yang dipakai pelaporan
 * yang diaudit. Nilai di bawah dikunci PERSIS seperti hasil tarik live dari sheet
 * 2026-09-17 -- termasuk dua hal yang gampang salah tebak: (1) baris Car TIDAK semuanya
 * pakai satu string source yang sama walau sama-sama United Kingdom, dan (2) Mini
 * Bus/LRT-MRT-KRL SEKARANG punya provenance asli (dulu sengaja dikosongkan karena belum
 * terkonfirmasi -- sudah terkonfirmasi di tarikan ini).
 */
const UK_BEIS = "UK Government (BEIS, DEFRA, DESNZ)";
const UK_GHG_COMPANY = "UK Government GHG Conversion Factors for Company Reporting";
const NZ_SOURCE = "New Zealand Ministry for the Environment";

const pick = (activity: string, factorCategory?: string) =>
  SNAPSHOT_ROWS.filter((r) => r.activity === activity && (!factorCategory || r.factorCategory === factorCategory));

describe("SNAPSHOT_ROWS provenance", () => {
  it("tidak ada lagi baris yang memakai placeholder fixture 'DESNZ'", () => {
    expect(SNAPSHOT_ROWS.filter((r) => r.source === "DESNZ")).toHaveLength(0);
  });

  it("Car/Petrol: sumbernya beda dari Car/Diesel-Electricity-Unknown, walau sama-sama UK", () => {
    expect(pick("Car", "Petrol")[0]).toMatchObject({ geography: "United Kingdom", source: UK_BEIS, datasetYear: "2026" });
    for (const cat of ["Diesel", "Electricity", "Unknown"]) {
      expect(pick("Car", cat)[0]).toMatchObject({ geography: "United Kingdom", source: UK_GHG_COMPANY, datasetYear: "2026" });
    }
  });

  it("Motorcycle dan Bus: New Zealand / NZ Ministry for the Environment", () => {
    const rows = [...pick("Motorcycle"), ...pick("Bus")];
    expect(rows).toHaveLength(6);
    for (const r of rows) {
      expect(r.geography).toBe("New Zealand");
      expect(r.source).toBe(NZ_SOURCE);
    }
  });

  it("Flight (4 baris): United Kingdom / UK Government BEIS-DEFRA-DESNZ", () => {
    const rows = SNAPSHOT_ROWS.filter((r) => r.activity.startsWith("Flight"));
    expect(rows).toHaveLength(4);
    for (const r of rows) {
      expect(r.geography).toBe("United Kingdom");
      expect(r.source).toBe(UK_BEIS);
    }
  });

  it("Hotel: Greenview, geografinya campur per bintang", () => {
    const geo = Object.fromEntries(pick("Hotel").map((r) => [r.factorCategory, r.geography]));
    expect(geo).toEqual({
      "2-star": "Guangdong Province",
      "3-star": "Jakarta",
      "4-star": "Jakarta",
      "5-star": "Malaysia",
    });
    for (const r of pick("Hotel")) expect(r.source).toBe("Greenview");
  });

  it("Mini Bus: Netherlands / CO2emissiefactoren.nl (sudah terkonfirmasi, bukan lagi kosong)", () => {
    expect(pick("Mini Bus (Angkot/Jaklingko)")[0]).toMatchObject({
      geography: "Netherlands", source: "CO2emissiefactoren.nl", datasetYear: "2026",
    });
  });

  it("LRT/MRT/KRL: New Zealand / NZ Ministry (sudah terkonfirmasi, bukan lagi kosong)", () => {
    expect(pick("LRT / MRT / KRL")[0]).toMatchObject({
      geography: "New Zealand", source: NZ_SOURCE, datasetYear: "2026",
    });
  });

  it("faktor emisi persis presisi penuh dari sheet, bukan dibulatkan 3 angka penting", () => {
    expect(pick("Car", "Petrol")[0].ef).toBe(0.00016151999999999998);
    expect(pick("Hotel", "5-star")[0].ef).toBe(0.07044041618037514);
    expect(SNAPSHOT_ROWS).toHaveLength(20);
  });

  it("snapshot masih lolos buildRateCard (termasuk asersi unit)", () => {
    const rc = buildRateCard(SNAPSHOT_ROWS);
    expect(rc.groundModes).toHaveLength(4);
    expect(rc.hotel).toHaveLength(4);
  });
});
