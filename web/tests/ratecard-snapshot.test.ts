import { describe, expect, it } from "vitest";
import { buildRateCard } from "@/src/lib/ratecard";
import { SNAPSHOT_ROWS } from "@/src/lib/ratecard-snapshot";

/**
 * Snapshot fallback menulis geography/source/dataset_year LANGSUNG ke kolom provenance
 * (34-36) sheet Details, yang dipakai untuk pelaporan yang diaudit. Sebelumnya seluruh
 * 20 baris memakai nilai placeholder fixture tes ("United Kingdom" / "DESNZ") — sekitar
 * 14 di antaranya salah. Tes ini mengunci nilai yang benar per baris, dan mengunci pula
 * dua baris yang provenance-nya memang belum pernah dikonfirmasi tetap KOSONG.
 */
const UK_SOURCE = "UK Government (BEIS, DEFRA, DESNZ)";
const NZ_SOURCE = "New Zealand Ministry for the Environment";

const pick = (activity: string, factorCategory?: string) =>
  SNAPSHOT_ROWS.filter((r) => r.activity === activity && (!factorCategory || r.factorCategory === factorCategory));

describe("SNAPSHOT_ROWS provenance", () => {
  it("tidak ada lagi baris yang memakai placeholder fixture 'DESNZ'", () => {
    expect(SNAPSHOT_ROWS.filter((r) => r.source === "DESNZ")).toHaveLength(0);
  });

  it("Car: United Kingdom / UK Government", () => {
    const rows = pick("Car");
    expect(rows).toHaveLength(4);
    for (const r of rows) {
      expect(r.geography).toBe("United Kingdom");
      expect(r.source).toBe(UK_SOURCE);
      expect(r.datasetYear).toBe("2026");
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

  it("Flight (4 baris): United Kingdom / UK Government", () => {
    const rows = SNAPSHOT_ROWS.filter((r) => r.activity.startsWith("Flight"));
    expect(rows).toHaveLength(4);
    for (const r of rows) {
      expect(r.geography).toBe("United Kingdom");
      expect(r.source).toBe(UK_SOURCE);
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

  it("Mini Bus dan LRT/MRT/KRL: provenance KOSONG, bukan tebakan", () => {
    const rows = [...pick("Mini Bus (Angkot/Jaklingko)"), ...pick("LRT / MRT / KRL")];
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r.geography).toBe("");
      expect(r.source).toBe("");
      expect(r.datasetYear).toBe("");
    }
  });

  it("faktor emisi tidak ikut berubah saat provenance diperbaiki", () => {
    expect(pick("Car", "Petrol")[0].ef).toBe(1.62e-4);
    expect(pick("Hotel", "5-star")[0].ef).toBe(7.04e-2);
    expect(SNAPSHOT_ROWS).toHaveLength(20);
  });

  it("snapshot masih lolos buildRateCard (termasuk asersi unit)", () => {
    const rc = buildRateCard(SNAPSHOT_ROWS);
    expect(rc.groundModes).toHaveLength(4);
    expect(rc.hotel).toHaveLength(4);
  });
});
