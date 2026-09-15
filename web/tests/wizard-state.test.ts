import { describe, expect, it } from "vitest";
import { initialState, stepsFor, wizardReducer, type WizardState } from "@/src/features/calculator/state";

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
