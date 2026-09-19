import { describe, expect, it } from "vitest";
import { allFunFactSentences, equivalences, funFactSentences } from "@/src/lib/funfacts";

describe("equivalences", () => {
  const e = equivalences(250);
  it("mangrove dibulatkan ke atas", () => expect(e.mangroveTrees).toBe(3));
  it("AC memakai 0,8 kW, bukan 0,08", () => expect(e.acNights).toBe(49));
  it("lampu LED 10 watt", () => expect(e.ledDays).toBe(1303));
  it("laptop 50 watt", () => expect(e.laptopDays).toBe(782));
  it("pengisian ponsel", () => expect(e.phoneCharges).toBe(20162));
});

describe("funFactSentences", () => {
  it("mangrove selalu ada, dan pilihan acak ditentukan indeks", () => {
    const s = funFactSentences(equivalences(250), 3);
    expect(s.mangrove).toContain("3 mangrove trees");
    expect(s.random).toContain("49 nights");
  });

  it("returns all five comparisons in deterministic order for the result carousel", () => {
    const facts = allFunFactSentences(equivalences(250));
    expect(facts).toHaveLength(5);
    expect(facts[0]).toContain("mangrove trees");
    expect(facts[1]).toContain("smartphone");
    expect(facts[2]).toContain("LED light");
    expect(facts[3]).toContain("laptop");
    expect(facts[4]).toContain("air conditioner");
  });
});
