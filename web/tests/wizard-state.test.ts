import { afterEach, describe, expect, it } from "vitest";
import { initialState, loadDraft, saveDraft, stepsFor, wizardReducer, type Draft, type WizardState } from "@/src/features/calculator/state";
import * as wizardState from "@/src/features/calculator/state";

const CGK = {
  iata: "CGK",
  name: "Soekarno-Hatta International Airport",
  city: "Jakarta",
  country: "Indonesia",
  lat: -6.125567,
  lng: 106.655897,
  type: "large_airport",
};

describe("stepsFor", () => {
  it("hanya menampilkan bagian yang dipilih", () => {
    expect(stepsFor({ ground: true, flight: false, hotel: true }))
      .toEqual(["intro", "about", "modes", "ground", "hotel", "review", "result"]);
  });

  it("mengurutkan hanya kategori perjalanan yang dipilih", () => {
    const selectedTravelSteps = (wizardState as unknown as {
      selectedTravelSteps?: (modes: { ground: boolean; flight: boolean; hotel: boolean }) => string[];
    }).selectedTravelSteps;
    expect(typeof selectedTravelSteps).toBe("function");
    expect(selectedTravelSteps?.({ ground: false, flight: true, hotel: true })).toEqual(["flight", "hotel"]);
  });
});

describe("wizardReducer", () => {
  it("memulai draft UI baru tanpa guest category dan dengan cache bandara kosong", () => {
    const { draft } = initialState("Event");
    expect(draft.data).toMatchObject({
      event: "Event",
      name: "",
      email: "",
      phoneNumber: "",
      organization: "",
    });
    expect("guestCategory" in draft.data).toBe(false);
    expect((draft as unknown as { airportCache?: unknown }).airportCache).toEqual({});
  });

  it("menyimpan airport pilihan di cache berdasarkan IATA tanpa memasukkannya ke payload", () => {
    const state = wizardReducer(initialState("Event"), { type: "cacheAirport", airport: CGK } as never);
    expect(state.draft.airportCache).toEqual({ CGK });
    expect("airportCache" in state.draft.data).toBe(false);
  });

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

  it("edit About dari review kembali langsung ke review setelah Continue", () => {
    let s: WizardState = { ...initialState(""), step: "review" };
    s = wizardReducer(s, { type: "setModes", modes: { ground: true, flight: false, hotel: false } });
    s = wizardReducer(s, { type: "goto", step: "about" });
    s = wizardReducer(s, { type: "next" });
    expect(s.step).toBe("review");
    expect(s.returnToReview).toBe(false);
  });

  it("menutup modal kategori dari review kembali ke review", () => {
    let s: WizardState = { ...initialState(""), step: "review" };
    s = wizardReducer(s, { type: "goto", step: "modes" });
    s = wizardReducer(s, { type: "back" });
    expect(s.step).toBe("review");
    expect(s.returnToReview).toBe(false);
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

  it("draft lama tanpa airportCache diberi cache kosong", () => {
    const current = initialState("Event").draft;
    const oldDraft = {
      submissionId: current.submissionId,
      modes: current.modes,
      data: current.data,
    };
    localStorage.setItem("ecc-draft-v1", JSON.stringify(oldDraft));

    expect(loadDraft()?.airportCache).toEqual({});
  });

  it("draft baru yang sudah punya phoneNumber/organization TIDAK ditimpa default kosong", () => {
    const draftBaru: Draft = {
      submissionId: "s-baru",
      modes: { ground: false, flight: false, hotel: false },
      airportCache: {},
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
