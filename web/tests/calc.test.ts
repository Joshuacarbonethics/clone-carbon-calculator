import { describe, expect, it } from "vitest";
import { emissionTco2e, haulOf, haversineKm, hotelQuantity, travelQuantity } from "@/src/lib/calc";

const AAP = { lat: -0.374478, lng: 117.250128 };
const CGK = { lat: -6.125567, lng: 106.655897 };
const SIN = { lat: 1.364420, lng: 103.991531 };
const AMS = { lat: 52.308601, lng: 4.763890 };

describe("haversineKm", () => {
  it("sama dengan sheet inventory ESG untuk AAP -> CGK", () => {
    expect(haversineKm(AAP, CGK)).toBeCloseTo(1338.30, 1);
  });
  it("simetris", () => {
    expect(haversineKm(CGK, SIN)).toBeCloseTo(haversineKm(SIN, CGK), 6);
  });
});

describe("haulOf", () => {
  it("3700 km tepat masih short-haul", () => expect(haulOf(3700)).toBe("short"));
  it("di atas 3700 km long-haul", () => expect(haulOf(3700.1)).toBe("long"));
});

describe("kuantitas", () => {
  it("perjalanan dikali 2", () => expect(travelQuantity(35.3)).toBeCloseTo(70.6, 6));
  it("hotel TIDAK dikali 2", () => expect(hotelQuantity(1, 2)).toBe(2));
});

describe("emisi", () => {
  it("mobil bensin 35,3 km sekali jalan = 11,4 kg", () => {
    const t = emissionTco2e(travelQuantity(35.3), 1.62e-4);
    expect(t * 1000).toBeCloseTo(11.4, 1);
  });
  it("transit CGK-SIN-AMS economy = 2,6826 tCO2e", () => {
    const s1 = haversineKm(CGK, SIN);
    const s2 = haversineKm(SIN, AMS);
    const ef = (km: number) => (haulOf(km) === "short" ? 1.26e-4 : 1.17e-4);
    const total = emissionTco2e(travelQuantity(s1), ef(s1)) + emissionTco2e(travelQuantity(s2), ef(s2));
    expect(total).toBeCloseTo(2.6826, 3);
  });
  it("hotel bintang 4, 1 kamar 2 malam = 110,8 kg", () => {
    expect(emissionTco2e(hotelQuantity(1, 2), 5.54e-2) * 1000).toBeCloseTo(110.8, 1);
  });
});
