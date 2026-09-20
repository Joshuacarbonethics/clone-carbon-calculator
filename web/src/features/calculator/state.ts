import type { Airport } from "@/src/lib/airports";
import type { Submission } from "@/src/lib/schema";

export type Step = "intro" | "about" | "modes" | "ground" | "flight" | "hotel" | "review" | "result";
export interface Modes { ground: boolean; flight: boolean; hotel: boolean }

export interface Draft {
  submissionId: string;
  modes: Modes;
  data: Submission;
}

export interface Result { groundKg: number; flightKg: number; hotelKg: number; totalKg: number }

export interface WizardState {
  step: Step;
  returnToReview: boolean;
  draft: Draft;
  result: Result | null;
  // Bandara yang sudah pernah dipilih tamu, untuk live preview total di lib/preview.ts.
  // Ephemeral -- TIDAK ikut disimpan lewat saveDraft/loadDraft, cukup diresolve ulang dari
  // /api/airports begitu tamu pilih lagi kalau draft dipulihkan di sesi lain.
  airportCache: Record<string, Airport>;
}

export type WizardAction =
  | { type: "next" }
  | { type: "back" }
  | { type: "goto"; step: Step }
  | { type: "setModes"; modes: Modes }
  | { type: "setData"; data: Partial<Submission> }
  | { type: "cacheAirport"; airport: Airport }
  | { type: "done"; result: Result }
  | { type: "restore"; draft: Draft }
  | { type: "restoreResult"; saved: SavedResult }
  | { type: "restart" };

export function stepsFor(m: Modes): Step[] {
  const s: Step[] = ["intro", "about", "modes"];
  if (m.ground) s.push("ground");
  if (m.flight) s.push("flight");
  if (m.hotel) s.push("hotel");
  return [...s, "review", "result"];
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function initialState(event: string): WizardState {
  return {
    step: "intro",
    returnToReview: false,
    result: null,
    airportCache: {},
    draft: {
      submissionId: newId(),
      modes: { ground: false, flight: false, hotel: false },
      data: {
        event, name: "", email: "",
        phoneNumber: "", organization: "",
        ground: [], flights: [], hotels: [],
      },
    },
  };
}

export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  const steps = stepsFor(state.draft.modes);
  const i = steps.indexOf(state.step);
  switch (action.type) {
    case "next":
      if (state.returnToReview && state.step !== "modes") return { ...state, step: "review", returnToReview: false };
      return { ...state, step: steps[Math.min(i + 1, steps.length - 1)] };
    case "back":
      return { ...state, step: steps[Math.max(i - 1, 0)] };
    case "goto":
      return { ...state, step: action.step, returnToReview: state.step === "review" };
    case "setModes":
      return {
        ...state,
        draft: {
          ...state.draft,
          modes: action.modes,
          data: {
            ...state.draft.data,
            ground: action.modes.ground ? state.draft.data.ground : [],
            flights: action.modes.flight ? state.draft.data.flights : [],
            hotels: action.modes.hotel ? state.draft.data.hotels : [],
          },
        },
      };
    case "setData":
      return { ...state, draft: { ...state.draft, data: { ...state.draft.data, ...action.data } } };
    case "cacheAirport":
      return { ...state, airportCache: { ...state.airportCache, [action.airport.iata]: action.airport } };
    case "done":
      return { ...state, step: "result", result: action.result };
    case "restore":
      return { ...state, draft: action.draft };
    // Dipicu dari effect (klien saja), BUKAN dari initializer useReducer: initializer ikut jalan
    // saat SSR, dan di sana localStorage tidak ada -- server akan merender layar pembuka sementara
    // klien merender layar hasil, dan React menolak hydration-nya. `modes.flight` ikut dipulihkan
    // karena layar hasil memakainya untuk catatan radiative forcing.
    case "restoreResult":
      return {
        ...state,
        step: "result",
        result: action.saved.result,
        draft: { ...state.draft, modes: { ...state.draft.modes, flight: action.saved.showFlight } },
      };
    case "restart":
      // ID kiriman baru, bukan cuma layar kembali ke awal -- ini submission yang berbeda,
      // bukan lanjutan yang satu id-nya dipakai lagi.
      return initialState(state.draft.data.event);
  }
}

const KEY = "ecc-draft-v1";

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    // `data` dilonggarkan ke Partial<Submission>: draft lama (JSON tersimpan sebelum
    // phoneNumber/organization ada) benar-benar tidak punya kedua key itu di localStorage,
    // walau tipe Draft "penuh" bilang keduanya wajib ada.
    const parsed = JSON.parse(raw) as Omit<Draft, "data"> & { data: Partial<Submission> };
    // Backfill default string kosong buat dua field baru. guestCategory TIDAK PERNAH
    // dipetakan ke organization: keduanya independen, dan draft lama tidak tahu apa-apa
    // soal organization.
    return { ...parsed, data: { phoneNumber: "", organization: "", ...parsed.data } as Draft["data"] };
  } catch {
    return null;
  }
}

export function saveDraft(d: Draft): void {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage diblokir: abaikan */ }
}

export function clearDraft(): void {
  try { localStorage.removeItem(KEY); } catch { /* abaikan */ }
}

/**
 * Hasil disimpan dengan key TERPISAH dari draft, bukan digabung. Draft sengaja dibuang begitu
 * kiriman berhasil supaya tamu tidak meneruskan form yang sudah selesai; kalau hasilnya ikut
 * menumpang key yang sama, menyimpan hasil berarti menghidupkan kembali draft yang seharusnya
 * mati. Umur keduanya memang beda.
 *
 * `showFlight` ikut disimpan karena layar hasil memakainya untuk menampilkan catatan radiative
 * forcing -- tanpa itu, hasil yang dipulihkan kehilangan keterangan yang ada sebelum refresh.
 */
const RESULT_KEY = "ecc-result-v1";

export interface SavedResult { result: Result; showFlight: boolean }

export function loadResult(): SavedResult | null {
  try {
    const raw = localStorage.getItem(RESULT_KEY);
    return raw ? (JSON.parse(raw) as SavedResult) : null;
  } catch {
    return null;
  }
}

export function saveResult(r: SavedResult): void {
  try { localStorage.setItem(RESULT_KEY, JSON.stringify(r)); } catch { /* storage diblokir: abaikan */ }
}

export function clearResult(): void {
  try { localStorage.removeItem(RESULT_KEY); } catch { /* abaikan */ }
}
