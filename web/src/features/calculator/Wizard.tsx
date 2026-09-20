"use client";

import { useEffect, useReducer, useRef } from "react";
import { previewSubmissionKg } from "@/src/lib/preview";
import type { RateCard } from "@/src/lib/ratecard";
import { LiveTotal } from "./components/LiveTotal";
import { Progress } from "./components/Progress";
import { About } from "./screens/About";
import { Flight } from "./screens/Flight";
import { Ground } from "./screens/Ground";
import { Hotel } from "./screens/Hotel";
import { Intro } from "./screens/Intro";
import { Modes } from "./screens/Modes";
import { Result } from "./screens/Result";
import { Review } from "./screens/Review";
import { clearDraft, clearResult, initialState, loadDraft, loadResult, saveDraft, saveResult, stepsFor, wizardReducer } from "./state";

export function Wizard({ rateCard, event }: { rateCard: RateCard; event: string }) {
  // Draft tersimpan dipulihkan secara sinkron di initializer (bukan di useEffect terpisah).
  // `loadDraft()` aman dipanggil saat SSR (localStorage tidak ada di server -> tertangkap
  // oleh try/catch-nya, hasilnya null). Kalau restore dilakukan lewat efek terpisah yang
  // berjalan setelah efek saveDraft (mount-nya sama), saveDraft sempat menulis draft kosong
  // memakai closure lama SEBELUM restore diterapkan -- di React Strict Mode (aktif secara
  // default di App Router saat `next dev`) ini nyata menimpa draft tersimpan dengan draft
  // kosong secara permanen setiap kali halaman dimuat ulang (diverifikasi dengan Playwright:
  // reload menghapus nama/email yang sudah diisi di `next dev`, tapi aman di `next build`
  // + `next start`). Inisialisasi sinkron menghindari race ini sama sekali.
  const [state, dispatch] = useReducer(wizardReducer, event, (ev) => {
    const base = initialState(ev);
    const saved = loadDraft();
    return saved ? { ...base, draft: { ...saved, data: { ...saved.data, event: ev } } } : base;
  });
  const { draft, step } = state;
  const next = () => dispatch({ type: "next" });
  const back = () => dispatch({ type: "back" });
  const scrollRef = useRef<HTMLElement>(null);
  // Preview instan, bukan apa yang dikirim ke server -- reuse computeSubmission yang sama
  // lewat lib/preview.ts, jadi tidak bisa menyimpang dari angka resmi /api/submit. `patch`
  // dioper APA ADANYA dari layar yang sedang dibuka (trip/flight/hotel yang lagi diisi, BELUM
  // di-commit lewat onChange) supaya totalnya kelihatan berubah tiap ketikan/pilihan, bukan
  // cuma setelah Continue ditekan.
  const previewTotal = (patch: Partial<Pick<typeof draft.data, "ground" | "flights" | "hotels">>) =>
    previewSubmissionKg({ ...draft.data, ...patch }, rateCard, state.airportCache).totalKg;

  // Hasil dipulihkan di effect, bukan di initializer useReducer: initializer ikut berjalan saat
  // SSR, dan di server localStorage tidak ada -- server akan merender layar pembuka sementara
  // klien merender layar hasil, dan React menolak hydration-nya (diverifikasi di browser: error
  // "Hydration failed"). Hasil yang sudah jadi menang atas draft: kalau tamu sudah selesai
  // mengirim, yang relevan angkanya, bukan form yang sudah beres.
  useEffect(() => {
    const saved = loadResult();
    if (saved) dispatch({ type: "restoreResult", saved });
  }, []);

  useEffect(() => {
    if (step !== "result") saveDraft(draft);
  }, [draft, step]);

  // Plain <h1> tidak masuk natural focus order browser -- .focus() di elemen non-interaktif
  // tanpa tabindex adalah no-op senyap (tidak ada efek, tidak ada error). Supaya heading tiap
  // step bisa jadi target fokus di sini, setiap screen (Intro/About/Modes, dan ground/flight/
  // hotel/review/result yang menyusul) WAJIB memberi `tabIndex={-1}` di elemen <h1>-nya.
  // Yang di-scroll ke atas adalah <section> itu sendiri (bukan window) -- sejak layout
  // dikunci ke tinggi viewport, <section> yang scroll secara internal, bukan halaman.
  useEffect(() => {
    document.querySelector("h1")?.focus();
    const el = scrollRef.current;
    if (!el) return;
    if (typeof el.scrollTo === "function") el.scrollTo({ top: 0, behavior: "smooth" });
    else el.scrollTop = 0;
  }, [step]);

  return (
    // Satu kolom, di tengah, lebar maksimal 480px. Tidak ada panel samping.
    // Tinggi kartu dikunci ke viewport (h-dvh, bukan min-h-dvh): isi form yang scroll
    // hanya <section> di dalamnya, Progress di atas dan StickyNav di setiap screen
    // tetap terlihat tanpa perlu men-scroll seluruh halaman.
    <main className="mx-auto flex h-dvh w-full max-w-[480px] flex-col px-4 py-4 sm:py-8">
      <div className="flex flex-1 flex-col overflow-hidden rounded-3xl border border-frost-300 bg-[var(--white)] shadow-[0_2px_4px_rgba(15,57,89,.12)]">
        <Progress steps={stepsFor(draft.modes)} step={step} />
        {step === "review" && (
          <div className="px-5 pt-2"><LiveTotal totalKg={previewTotal({})} /></div>
        )}
        <section ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-5">
          {step === "intro" && <Intro event={event} onStart={next} />}
          {step === "about" && (
            <About value={draft.data} onChange={(v) => dispatch({ type: "setData", data: v })} onNext={next} onBack={back} />
          )}
          {step === "modes" && (
            <Modes value={draft.modes} onChange={(m) => dispatch({ type: "setModes", modes: m })} onNext={next} onBack={back} />
          )}
          {step === "ground" && (
            <Ground rateCard={rateCard} value={draft.data.ground}
              onChange={(v) => dispatch({ type: "setData", data: { ground: v } })} onNext={next} onBack={back}
              previewTotal={(patch) => previewTotal(patch)} />
          )}
          {step === "flight" && (
            <Flight value={draft.data.flights}
              onChange={(v) => dispatch({ type: "setData", data: { flights: v } })} onNext={next} onBack={back}
              onPickAirport={(a) => dispatch({ type: "cacheAirport", airport: a })}
              previewTotal={(patch) => previewTotal(patch)} />
          )}
          {step === "hotel" && (
            <Hotel rateCard={rateCard} value={draft.data.hotels}
              onChange={(v) => dispatch({ type: "setData", data: { hotels: v } })} onNext={next} onBack={back}
              previewTotal={(patch) => previewTotal(patch)} />
          )}
          {step === "review" && (
            <Review draft={draft} onBack={back}
              onEdit={(s) => dispatch({ type: "goto", step: s })}
              onDone={(r) => {
                clearDraft();
                saveResult({ result: r, showFlight: draft.modes.flight });
                dispatch({ type: "done", result: r });
              }} />
          )}
          {step === "result" && state.result && (
            <Result result={state.result} showFlight={draft.modes.flight}
              onRestart={() => { clearResult(); dispatch({ type: "restart" }); }} />
          )}
        </section>
      </div>
    </main>
  );
}
