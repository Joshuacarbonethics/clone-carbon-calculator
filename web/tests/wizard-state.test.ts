import { afterEach, describe, expect, it } from "vitest";
import { initialState, loadDraft, saveDraft, stepsFor, wizardReducer, type Draft, type WizardState } from "@/src/features/calculator/state";

describe("stepsFor", () => {
  it("hanya menampilkan bagian yang dipilih", () => {
    expect(stepsFor({ ground: true, flight: false, hotel: true }))
      .toEqual(["intro", "about", "modes", "ground", "hotel", "review", "result"]);
  });
});

describe("wizardReducer", () => {
  it("submissionId dibuat sekali, saat state awal", () => {
    const s = initialState("");
    const s2 = wizardReducer(s, { type: "next" });
    expect(s.draft.submissionId).toMatch(/^[\w-]{8,}$/);
    expect(s2.draft.submissionId).toBe(s.draft.submissionId);
  });

  it("next dan back mengikuti bagian yang dipilih", () => {
    let s = initialState("");
    s = wizardReducer(s, { type: "setModes", modes: { ground: false, flight: true, hotel: false } });
    s = { ...s, step: "modes" };
    s = wizardReducer(s, { type: "next" });
    expect(s.step).toBe("flight");
    s = wizardReducer(s, { type: "back" });
    expect(s.step).toBe("modes");
  });

  it("cacheAirport menambah bandara ke airportCache tanpa membuang yang sudah ada", () => {
    const cgk = { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.1, lng: 106.6, type: "large_airport" };
    const sin = { iata: "SIN", name: "Changi", city: "Singapore", country: "Singapore", lat: 1.3, lng: 103.9, type: "large_airport" };
    let s = initialState("");
    expect(s.airportCache).toEqual({});
    s = wizardReducer(s, { type: "cacheAirport", airport: cgk });
    s = wizardReducer(s, { type: "cacheAirport", airport: sin });
    expect(s.airportCache).toEqual({ CGK: cgk, SIN: sin });
  });

  it("goto dari review kembali ke review setelah next", () => {
    // Anotasi tipe eksplisit: tanpa ini, TS menyempitkan `step` jadi literal "review"
    // dari object literal (bahkan dengan `as const` dihapus), sehingga reassignment
    // `s = wizardReducer(...)` (mengembalikan `step: Step`) gagal tsc --noEmit.
    let s: WizardState = { ...initialState(""), step: "review" };
    s = wizardReducer(s, { type: "setModes", modes: { ground: true, flight: false, hotel: false } });
    s = wizardReducer(s, { type: "goto", step: "ground" });
    s = wizardReducer(s, { type: "next" });
    expect(s.step).toBe("review");
  });
});

describe("loadDraft — kompatibilitas draft lama (sebelum phoneNumber/organization ada)", () => {
  afterEach(() => localStorage.clear());

  it("draft lama yang cuma punya guestCategory tetap terbaca, dua field baru default ke string kosong", () => {
    const draftLama = {
      submissionId: "s-lama",
      modes: { ground: false, flight: false, hotel: false },
      // Sengaja TANPA key phoneNumber/organization sama sekali -- persis draft yang
      // tersimpan sebelum fitur ini ada.
      data: { event: "", name: "Guest Lama", email: "lama@example.com", guestCategory: "Undangan / VIP", ground: [], flights: [], hotels: [] },
    };
    localStorage.setItem("ecc-draft-v1", JSON.stringify(draftLama));

    const loaded = loadDraft();
    expect(loaded?.data.guestCategory).toBe("Undangan / VIP");
    expect(loaded?.data.phoneNumber).toBe("");
    expect(loaded?.data.organization).toBe("");
  });

  it("guestCategory draft lama TIDAK PERNAH dipetakan ke organization", () => {
    const draftLama = {
      submissionId: "s-lama2",
      modes: { ground: false, flight: false, hotel: false },
      data: { event: "", name: "Guest Lama", email: "lama@example.com", guestCategory: "Panitia Organisasi", ground: [], flights: [], hotels: [] },
    };
    localStorage.setItem("ecc-draft-v1", JSON.stringify(draftLama));

    const loaded = loadDraft();
    expect(loaded?.data.organization).not.toBe("Panitia Organisasi");
    expect(loaded?.data.organization).toBe("");
  });

  it("draft baru yang sudah punya phoneNumber/organization TIDAK ditimpa default kosong", () => {
    const draftBaru: Draft = {
      submissionId: "s-baru",
      modes: { ground: false, flight: false, hotel: false },
      data: {
        event: "", name: "Guest Baru", email: "baru@example.com", guestCategory: "Peserta",
        phoneNumber: "+62 812-345-678", organization: "CarbonEthics",
        ground: [], flights: [], hotels: [],
      },
    };
    saveDraft(draftBaru);

    const loaded = loadDraft();
    expect(loaded?.data.phoneNumber).toBe("+62 812-345-678");
    expect(loaded?.data.organization).toBe("CarbonEthics");
  });

  it("tidak ada draft tersimpan -> null", () => {
    expect(loadDraft()).toBeNull();
  });
});
