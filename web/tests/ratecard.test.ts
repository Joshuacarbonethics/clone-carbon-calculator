import { describe, expect, it } from "vitest";
import { buildRateCard, efKey } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);

describe("buildRateCard", () => {
  it("menyembunyikan LRT / MRT / KRL", () => {
    expect(rc.groundModes.map((m) => m.label)).toEqual([
      "Car", "Motorcycle", "Bus", "Mini Bus (Angkot/Jaklingko)",
    ]);
  });

  it("Car punya empat pilihan bahan bakar", () => {
    const car = rc.groundModes.find((m) => m.label === "Car")!;
    expect(car.choices.map((c) => c.label)).toEqual(["Petrol", "Diesel", "Electricity", "Unknown"]);
  });

  it("Mini Bus NO CHOICE jadi satu pilihan, sehingga form tidak bertanya", () => {
    const mini = rc.groundModes.find((m) => m.label.startsWith("Mini Bus"))!;
    expect(mini.choices).toHaveLength(1);
    expect(mini.choices[0].row.ef).toBe(1.23e-4);
  });

  it("empat baris pesawat dipetakan ke haul dan kelas kabin", () => {
    expect(rc.flight.short.Economy.ef).toBe(1.26e-4);
    expect(rc.flight.short.Business.ef).toBe(1.89e-4);
    expect(rc.flight.long.Economy.ef).toBe(1.17e-4);
    expect(rc.flight.long.Business.ef).toBe(3.39e-4);
  });

  it("hotel terurut 2 sampai 5 bintang", () => {
    expect(rc.hotel.map((h) => h.star)).toEqual([2, 3, 4, 5]);
  });

  it("efKey unik untuk tiap baris", () => {
    const keys = new Set(RATE_CARD_ROWS.map(efKey));
    expect(keys.size).toBe(RATE_CARD_ROWS.length);
  });

  it("menolak rate card tanpa baris pesawat", () => {
    const tanpaPesawat = RATE_CARD_ROWS.filter((x) => !x.activity.startsWith("Flight"));
    expect(() => buildRateCard(tanpaPesawat)).toThrow(/pesawat/i);
  });
});

/**
 * Aturan tunggal yang mengatur domain ini (CLAUDE.md): kolom Unit menentukan pengali
 * quantity. Unit yang salah untuk suatu aktivitas membuat hasil meleset berkali lipat
 * TANPA error apa pun — jadi buildRateCard harus gagal keras, bukan meneruskannya diam-diam.
 */
describe("buildRateCard asersi konsistensi unit", () => {
  const ubah = (predicate: (r: (typeof RATE_CARD_ROWS)[number]) => boolean, unit: string) =>
    RATE_CARD_ROWS.map((r) => (predicate(r) ? { ...r, unit } : r));

  it("fixture yang sah tetap terbangun (tanpa regresi)", () => {
    expect(() => buildRateCard(RATE_CARD_ROWS)).not.toThrow();
  });

  it("baris darat ber-unit room-night ditolak", () => {
    const rows = ubah((r) => r.activity === "Car" && r.factorCategory === "Petrol", "room-night");
    expect(() => buildRateCard(rows)).toThrow(/unit "room-night"/);
  });

  it("baris darat menerima km maupun passenger.km", () => {
    expect(() => buildRateCard(ubah((r) => r.activity === "Car", "passenger.km"))).not.toThrow();
    expect(() => buildRateCard(ubah((r) => r.activity === "Bus", "km"))).not.toThrow();
  });

  it("baris pesawat ber-unit km ditolak", () => {
    const rows = ubah((r) => r.activity.startsWith("Flight") && /Economy/.test(r.factorCategory), "km");
    expect(() => buildRateCard(rows)).toThrow(/pesawat harus ber-unit passenger\.km/);
  });

  it("baris hotel ber-unit passenger.km ditolak", () => {
    const rows = ubah((r) => r.activity === "Hotel" && r.factorCategory === "3-star", "passenger.km");
    expect(() => buildRateCard(rows)).toThrow(/hotel harus ber-unit room-night/);
  });

  it("baris yang disembunyikan dari form pun tetap diperiksa", () => {
    const rows = ubah((r) => r.activity === "LRT / MRT / KRL", "room-night");
    expect(() => buildRateCard(rows)).toThrow(/LRT \/ MRT \/ KRL/);
  });
});
