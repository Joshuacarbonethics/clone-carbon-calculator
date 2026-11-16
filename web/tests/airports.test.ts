import { describe, expect, it } from "vitest";
import { browseAirports, defaultAirports, parseAirports, searchAirports } from "@/src/lib/airports";

const headers = ["IATA", "Airport", "City / Municipality", "Country", "Latitude", "Longitude", "Airport Type", "Data Updated"];
const rows = [
  ["CGK", "Soekarno-Hatta International Airport", "Jakarta", "Indonesia", -6.125567, 106.655897, "large_airport", "2026-01-01"],
  ["HLP", "Halim Perdanakusuma International Airport", "Jakarta", "Indonesia", -6.26661, 106.891014, "medium_airport", "2026-01-01"],
  ["YIA", "Yogyakarta International Airport", "Yogyakarta", "Indonesia", -7.9007, 110.0573, "large_airport", "2026-01-01"],
  ["", "Tanpa kode", "Entah", "Indonesia", 0, 0, "small_airport", ""],
];

const rowsBlankCoord = [
  ...rows,
  ["ABC", "Bandara Uji", "Kota Uji", "Indonesia", "", 106.655897, "small_airport", "2026-01-01"],
];

describe("parseAirports", () => {
  it("membaca lewat nama header, bukan posisi", () => {
    const list = parseAirports(headers, rows);
    expect(list).toHaveLength(3);
    expect(list[0].iata).toBe("CGK");
    expect(list[0].lat).toBeCloseTo(-6.125567, 6);
  });

  it("membuang baris dengan IATA valid tapi sel koordinat kosong (bukan jadi 0,0)", () => {
    const list = parseAirports(headers, rowsBlankCoord);
    expect(list).toHaveLength(3);
    expect(list.find((a) => a.iata === "ABC")).toBeUndefined();
  });
});

describe("defaultAirports", () => {
  const defaultRows = [
    ["ZZZ", "Zurich-ish Intl", "Zurich-ish", "Switzerland", 1, 1, "large_airport", ""],
    ["CGK", "Soekarno-Hatta International Airport", "Jakarta", "Indonesia", -6.1, 106.7, "large_airport", ""],
    ["DPS", "Ngurah Rai International Airport", "Denpasar", "Indonesia", -8.7, 115.2, "large_airport", ""],
    ["ABC", "Small Field", "Nowhere", "Indonesia", 0, 0, "small_airport", ""],
    ["AAA", "Aaa Intl", "Aaaville", "Wonderland", 2, 2, "large_airport", ""],
  ];

  it("lists only large airports with Indonesia first and cities alphabetical", () => {
    const list = parseAirports(headers, defaultRows);
    expect(defaultAirports(list).map((airport) => airport.iata)).toEqual(["DPS", "CGK", "AAA", "ZZZ"]);
  });

  it("honours the browse limit", () => {
    const list = parseAirports(headers, defaultRows);
    expect(defaultAirports(list, 2).map((airport) => airport.iata)).toEqual(["DPS", "CGK"]);
  });
});

describe("searchAirports", () => {
  const list = parseAirports(headers, rows);
  it("cocok dengan kode IATA persis lebih dulu", () => {
    expect(searchAirports(list, "hlp")[0].iata).toBe("HLP");
  });
  it("cocok dengan nama kota", () => {
    expect(searchAirports(list, "yogya").map((a) => a.iata)).toEqual(["YIA"]);
  });
  it("large_airport diutamakan saat kota sama", () => {
    expect(searchAirports(list, "jakarta")[0].iata).toBe("CGK");
  });
  it("membatasi jumlah hasil", () => {
    expect(searchAirports(list, "a", 2).length).toBeLessThanOrEqual(2);
  });
});

describe("browseAirports", () => {
  it("returns a stable limited list with larger airports first", () => {
    const list = parseAirports(headers, rows);
    expect(browseAirports(list, 2).map((airport) => airport.iata)).toEqual(["CGK", "YIA"]);
  });
});
