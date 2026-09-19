import { describe, expect, it } from "vitest";
import { submissionSchema } from "@/src/lib/schema";

const groundTrip = {
  mode: "car", choice: "petrol",
  originTyped: "a", originLabel: "A", originLatLng: { lat: -6.2, lng: 106.8 },
  destinationTyped: "b", destinationLabel: "B", destinationLatLng: { lat: -6.3, lng: 106.8 },
  oneWayKm: 10, distanceSource: "maps",
};

const base = {
  event: "", name: "Guest", email: "guest@example.com",
  ground: [groundTrip], flights: [], hotels: [],
};

describe("submissionSchema — payload lama (guestCategory) tetap kompatibel", () => {
  it("payload lama tanpa phoneNumber/organization lolos, dua field baru default ke string kosong", () => {
    const parsed = submissionSchema.parse({ ...base, guestCategory: "Peserta" });
    expect(parsed.guestCategory).toBe("Peserta");
    expect(parsed.phoneNumber).toBe("");
    expect(parsed.organization).toBe("");
  });

  it("guestCategory sekarang opsional -- payload baru tanpa guestCategory tetap lolos", () => {
    const parsed = submissionSchema.parse({ ...base, phoneNumber: "+62 812-345-678", organization: "CarbonEthics" });
    expect(parsed.guestCategory).toBeUndefined();
    expect(parsed.phoneNumber).toBe("+62 812-345-678");
    expect(parsed.organization).toBe("CarbonEthics");
  });
});

describe("submissionSchema — phoneNumber", () => {
  it("di-trim", () => {
    expect(submissionSchema.parse({ ...base, phoneNumber: "  +62 812 345 678  " }).phoneNumber).toBe("+62 812 345 678");
  });

  it("string kosong (tidak diisi) tetap lolos", () => {
    expect(submissionSchema.parse({ ...base, phoneNumber: "" }).phoneNumber).toBe("");
  });

  it("boleh mengandung +, spasi, tanda kurung, dan -", () => {
    expect(() => submissionSchema.parse({ ...base, phoneNumber: "+62 (812) 345-678" })).not.toThrow();
  });

  it("kurang dari 6 karakter ditolak", () => {
    expect(() => submissionSchema.parse({ ...base, phoneNumber: "12345" })).toThrow();
  });

  it("lebih dari 30 karakter ditolak", () => {
    expect(() => submissionSchema.parse({ ...base, phoneNumber: "1".repeat(31) })).toThrow();
  });

  it("mengandung huruf ditolak (bukan format nomor telepon)", () => {
    expect(() => submissionSchema.parse({ ...base, phoneNumber: "call-me-maybe" })).toThrow();
  });
});

describe("submissionSchema — organization", () => {
  it("di-trim", () => {
    expect(submissionSchema.parse({ ...base, organization: "  CarbonEthics  " }).organization).toBe("CarbonEthics");
  });

  it("string umum apa pun diterima (tidak ada daftar pilihan)", () => {
    expect(submissionSchema.parse({ ...base, organization: "PT Apa Saja Sekalipun Belum Ada di Daftar" }).organization)
      .toBe("PT Apa Saja Sekalipun Belum Ada di Daftar");
  });

  it("lebih dari 120 karakter ditolak", () => {
    expect(() => submissionSchema.parse({ ...base, organization: "a".repeat(121) })).toThrow();
  });

  it("tepat 120 karakter lolos", () => {
    expect(() => submissionSchema.parse({ ...base, organization: "a".repeat(120) })).not.toThrow();
  });
});

describe("submissionSchema — guestCategory tidak pernah otomatis jadi organization", () => {
  it("guestCategory lama (mis. 'Undangan / VIP') tidak muncul di organization", () => {
    const parsed = submissionSchema.parse({ ...base, guestCategory: "Undangan / VIP" });
    expect(parsed.organization).toBe("");
    expect(parsed.guestCategory).toBe("Undangan / VIP");
  });
});

describe("submissionSchema - automatic distance fallback", () => {
  it("accepts haversine as an explicit distance source", () => {
    const parsed = submissionSchema.parse({
      ...base,
      ground: [{ ...groundTrip, distanceSource: "haversine" }],
    });
    expect(parsed.ground[0].distanceSource).toBe("haversine");
  });
});
