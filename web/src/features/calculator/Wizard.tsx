"use client";

import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Airport } from "@/src/lib/airports";
import { previewSubmissionKg } from "@/src/lib/preview";
import type { RateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";
import { AppHeader } from "./components/AppHeader";
import { IframePreview } from "./components/IframePreview";
import { JourneyProgress, type JourneyNavStep } from "./components/JourneyProgress";
import { EMBED_LANDSCAPE_QUERY, isInIframe, LANDSCAPE_THRESHOLD_QUERY, postEmbedMessage, type LayoutMode } from "./embed";
import { About } from "./screens/About";
import { Flight } from "./screens/Flight";
import { Ground } from "./screens/Ground";
import { Hotel } from "./screens/Hotel";
import { Intro } from "./screens/Intro";
import { Modes } from "./screens/Modes";
import { Result } from "./screens/Result";
import { Review } from "./screens/Review";
import {
  clearDraft,
  clearResult,
  initialState,
  loadDraft,
  loadResult,
  saveDraft,
  saveResult,
  selectedTravelSteps,
  wizardReducer,
  type Modes as ModesValue,
  type Step,
  type TravelStep,
} from "./state";

function isTravelStep(step: Step): step is TravelStep {
  return step === "ground" || step === "flight" || step === "hotel";
}

function hasCompletedData(data: Submission, step: TravelStep): boolean {
  if (step === "ground") return data.ground.length > 0;
  if (step === "flight") return data.flights.length > 0;
  return data.hotels.length > 0;
}

const noopSubscribe = () => () => {};

function subscribeMediaQuery(query: string, onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(query);
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", onStoreChange);
    return () => media.removeEventListener("change", onStoreChange);
  }
  media.addListener(onStoreChange);
  return () => media.removeListener(onStoreChange);
}

function getMediaQuerySnapshot(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(query).matches;
}

export function Wizard({
  rateCard,
  event,
  embedded = false,
  initialView,
  showViewToggle = true,
}: {
  rateCard: RateCard;
  event: string;
  embedded?: boolean;
  initialView?: LayoutMode;
  showViewToggle?: boolean;
}) {
  const inIframe = useSyncExternalStore(noopSubscribe, isInIframe, () => false);
  const isEmbedded = embedded || inIframe;
  const thresholdQuery = isEmbedded ? EMBED_LANDSCAPE_QUERY : LANDSCAPE_THRESHOLD_QUERY;
  const subscribeThreshold = useCallback(
    (onStoreChange: () => void) => subscribeMediaQuery(thresholdQuery, onStoreChange),
    [thresholdQuery],
  );
  const canLandscape = useSyncExternalStore(
    subscribeThreshold,
    () => getMediaQuerySnapshot(thresholdQuery),
    () => false,
  );
  const [preferredView, setPreferredView] = useState<LayoutMode | "iframe" | null>(initialView ?? null);
  const showIframePreview = !isEmbedded && canLandscape && showViewToggle && preferredView === "iframe";
  const activeLayout: LayoutMode = !canLandscape
    ? "mobile"
    : preferredView === "landscape"
      ? "landscape"
      : preferredView === "mobile"
        ? "mobile"
        : isEmbedded
          ? "landscape"
          : "mobile";
  const [state, dispatch] = useReducer(wizardReducer, event, (ev) => {
    const base = initialState(ev);
    const saved = loadDraft();
    return saved ? { ...base, draft: { ...saved, data: { ...saved.data, event: ev } } } : base;
  });
  const { draft, step, navDirection } = state;
  const expandFromIntro = step === "about" && navDirection === "forward";
  const stageEnterClass = expandFromIntro
    ? "sheet-content-enter"
    : navDirection === "back"
      ? "stage-enter-back"
      : "stage-enter-forward";
  const continueRef = useRef<HTMLButtonElement>(null);
  const addCategoryRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<Step>(step);
  const fromPopStateRef = useRef(false);
  const historyReadyRef = useRef(false);
  const updateGround = useCallback((ground: Submission["ground"]) => dispatch({ type: "setData", data: { ground } }), []);
  const updateFlights = useCallback((flights: Submission["flights"]) => dispatch({ type: "setData", data: { flights } }), []);
  const updateHotels = useCallback((hotels: Submission["hotels"]) => dispatch({ type: "setData", data: { hotels } }), []);
  const cacheAirport = useCallback((airport: Airport) => {
    dispatch({ type: "cacheAirport", airport });
  }, []);

  function next() {
    dispatch({ type: "next" });
  }

  function back() {
    dispatch({ type: "back" });
  }

  useEffect(() => {
    const saved = loadResult(event);
    if (saved) dispatch({ type: "restoreResult", saved });
  }, [event]);

  useEffect(() => {
    if (step !== "result") saveDraft(draft);
  }, [draft, step]);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  useEffect(() => {
    document.documentElement.dataset.layout = activeLayout;
    return () => {
      delete document.documentElement.dataset.layout;
    };
  }, [activeLayout]);

  useEffect(() => {
    postEmbedMessage({ type: "ready" });
  }, []);

  useEffect(() => {
    postEmbedMessage({ type: "step", step });
  }, [step]);

  useEffect(() => {
    // Saat di-embed di dalam <iframe>, jangan sentuh window.history supaya tombol Back
    // pada browser halaman induk (parent) tidak tercemar oleh perpindahan step kalkulator.
    if (typeof window === "undefined" || isEmbedded) return;
    try {
      if (!historyReadyRef.current) {
        historyReadyRef.current = true;
        window.history.replaceState({ ...window.history.state, wizardStep: step }, "");
        return;
      }
      if (fromPopStateRef.current) {
        fromPopStateRef.current = false;
        return;
      }
      if (navDirection === "forward" && step !== "intro") {
        window.history.pushState({ ...window.history.state, wizardStep: step }, "");
      }
    } catch {
      // Abaikan SecurityError jika sandbox iframe melarang manipulasi history.
    }
  }, [step, navDirection, isEmbedded]);

  useEffect(() => {
    if (typeof window === "undefined" || isEmbedded) return;
    function handlePopState(event: PopStateEvent) {
      if (stepRef.current === "intro") return;
      fromPopStateRef.current = true;
      const target = (event.state as { wizardStep?: Step } | null)?.wizardStep;
      if (target && target !== stepRef.current) {
        dispatch({ type: "goto", step: target });
      } else {
        dispatch({ type: "back" });
      }
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isEmbedded]);

  useEffect(() => {
    if (step === "modes") return;
    const heading = isTravelStep(step)
      ? scrollRef.current?.querySelector<HTMLElement>(`[data-travel-step="${step}"] h1`)
      : frameRef.current?.querySelector<HTMLElement>("h1");
    heading?.focus();
    const scrollArea = scrollRef.current;
    if (!scrollArea) return;
    if (typeof scrollArea.scrollTo === "function") scrollArea.scrollTo({ top: 0, behavior: "smooth" });
    else scrollArea.scrollTop = 0;
  }, [step]);

  function saveModes(modes: ModesValue) {
    const nextCategory = state.completePendingTravel
      ? selectedTravelSteps(modes).find((candidate) => !draft.modes[candidate] || !hasCompletedData(draft.data, candidate))
      : undefined;
    dispatch({ type: "setModes", modes });
    dispatch(nextCategory ? { type: "goto", step: nextCategory } : { type: "next" });
  }

  function closeModes() {
    const focusTarget = state.returnToReview ? addCategoryRef : continueRef;
    dispatch({ type: "back" });
    window.setTimeout(() => focusTarget.current?.focus(), 0);
  }

  function navigateJourney(destination: JourneyNavStep) {
    if (!draft.modes[destination]) {
      dispatch({ type: "setModes", modes: { ...draft.modes, [destination]: true } });
    }
    dispatch({ type: "goto", step: destination });
  }

  function removeCategory(removedStep: TravelStep) {
    const currentSelected = selectedTravelSteps(draft.modes);
    const removedIndex = currentSelected.indexOf(removedStep);
    const nextModes: ModesValue = { ...draft.modes, [removedStep]: false };
    const remaining = selectedTravelSteps(nextModes);
    dispatch({ type: "setModes", modes: nextModes });
    if (remaining.length === 0) {
      dispatch({ type: "goto", step: "modes" });
      return;
    }
    const fallbackStep = currentSelected[removedIndex - 1] ?? remaining[0];
    dispatch({ type: "goto", step: fallbackStep });
  }

  function finishTravelStep(completedStep: TravelStep) {
    if (state.completePendingTravel) {
      const selected = selectedTravelSteps(draft.modes);
      const completedIndex = selected.indexOf(completedStep);
      const remaining = [
        ...selected.slice(completedIndex + 1),
        ...selected.slice(0, completedIndex),
      ];
      const nextIncomplete = remaining.find((candidate) => !hasCompletedData(draft.data, candidate));
      dispatch(nextIncomplete ? { type: "goto", step: nextIncomplete } : { type: "next" });
      return;
    }

    if (state.returnToReview) {
      dispatch({ type: "next" });
      return;
    }

    const selected = selectedTravelSteps(draft.modes);
    const completedIndex = selected.indexOf(completedStep);
    const remaining = [
      ...selected.slice(completedIndex + 1),
      ...selected.slice(0, completedIndex),
    ];
    const nextIncomplete = remaining.find((candidate) => !hasCompletedData(draft.data, candidate));
    dispatch({ type: "goto", step: nextIncomplete ?? "review" });
  }

  const previewTotal = (patch: Partial<Pick<Submission, "ground" | "flights" | "hotels">>) =>
    previewSubmissionKg({ ...draft.data, ...patch }, rateCard, draft.airportCache).totalKg;

  const about = (
    <About
      value={draft.data}
      onChange={(data) => dispatch({ type: "setData", data })}
      onNext={next}
      onBack={back}
      continueRef={continueRef}
    />
  );

  const travelScreens = {
    ground: (
      <Ground
        rateCard={rateCard}
        value={draft.data.ground}
        onChange={updateGround}
        onNext={() => finishTravelStep("ground")}
        onBack={back}
        onRemoveCategory={() => removeCategory("ground")}
        previewTotal={previewTotal}
      />
    ),
    flight: (
      <Flight
        value={draft.data.flights}
        onChange={updateFlights}
        onNext={() => finishTravelStep("flight")}
        onBack={back}
        onRemoveCategory={() => removeCategory("flight")}
        previewTotal={previewTotal}
        onAirportSelected={cacheAirport}
        airportCache={draft.airportCache}
      />
    ),
    hotel: (
      <Hotel
        rateCard={rateCard}
        value={draft.data.hotels}
        onChange={updateHotels}
        onNext={() => finishTravelStep("hotel")}
        onBack={back}
        onRemoveCategory={() => removeCategory("hotel")}
        previewTotal={previewTotal}
      />
    ),
  } satisfies Record<TravelStep, ReactNode>;

  let activeScreen = about;
  if (step === "review") {
    activeScreen = (
      <Review
        draft={draft}
        onBack={back}
        onAddCategory={() => dispatch({ type: "addCategories" })}
        addCategoryRef={addCategoryRef}
        onEdit={(destination) => {
          dispatch({ type: "goto", step: destination });
        }}
        onDone={(result) => {
          clearDraft();
          saveResult({ event: draft.data.event, result, showFlight: draft.modes.flight });
          postEmbedMessage({ type: "complete", result });
          dispatch({ type: "done", result });
        }}
      />
    );
  } else if (step === "result" && state.result) {
    activeScreen = (
      <Result
        result={state.result}
        showFlight={draft.modes.flight}
        onRestart={() => {
          clearResult();
          postEmbedMessage({ type: "restart" });
          dispatch({ type: "restart" });
        }}
      />
    );
  }

  const showJourneyProgress = isTravelStep(step);
  const completedTravelSteps = new Set<TravelStep>();
  for (const travelStep of selectedTravelSteps(draft.modes)) {
    if (hasCompletedData(draft.data, travelStep)) completedTravelSteps.add(travelStep);
  }

  return (
    <main data-layout={activeLayout} className="relative flex h-dvh w-full flex-col bg-white">
      {!isEmbedded && canLandscape && showViewToggle && (
        <div
          role="group"
          aria-label="Layout view"
          className="absolute right-3 top-[14px] z-30 inline-flex items-center overflow-hidden rounded-full bg-white/95 backdrop-blur-sm landscape-short:top-[8px]"
        >
          <button
            type="button"
            aria-pressed={!showIframePreview && activeLayout === "mobile"}
            onClick={() => setPreferredView("mobile")}
            className={`inline-flex cursor-pointer items-center gap-[5px] rounded-full px-[12px] py-[6px] text-[11px] font-medium leading-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/35 ${
              !showIframePreview && activeLayout === "mobile"
                ? "bg-[#0a3e6d] text-[#fdfdfd]"
                : "text-[#403b3c]"
            }`}
          >
            <svg aria-hidden width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="1.5" width="8" height="13" rx="1.75" />
              <path d="M7.25 12h1.5" />
            </svg>
            <span>Mobile</span>
          </button>
          <button
            type="button"
            aria-pressed={!showIframePreview && activeLayout === "landscape"}
            onClick={() => setPreferredView("landscape")}
            className={`inline-flex cursor-pointer items-center gap-[5px] rounded-full px-[12px] py-[6px] text-[11px] font-medium leading-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/35 ${
              !showIframePreview && activeLayout === "landscape"
                ? "bg-[#0a3e6d] text-[#fdfdfd]"
                : "text-[#403b3c]"
            }`}
          >
            <svg aria-hidden width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1.5" y="3" width="13" height="9" rx="1.5" />
              <path d="M5.5 14h5M8 12v2" />
            </svg>
            <span>Landscape</span>
          </button>
          <button
            type="button"
            aria-pressed={showIframePreview}
            onClick={() => setPreferredView("iframe")}
            className={`inline-flex cursor-pointer items-center gap-[5px] rounded-full px-[12px] py-[6px] text-[11px] font-medium leading-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/35 ${
              showIframePreview
                ? "bg-[#0a3e6d] text-[#fdfdfd]"
                : "text-[#403b3c]"
            }`}
          >
            <svg aria-hidden width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
              <path d="M1.5 5.5h13" />
            </svg>
            <span>Iframe</span>
          </button>
        </div>
      )}
      {showIframePreview ? (
        <IframePreview />
      ) : (
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden bg-white">
        <div
          ref={frameRef}
          className={`relative flex h-full w-full flex-col overflow-hidden bg-white ${
            isEmbedded ? "max-w-none" : "max-w-[430px] landscape-ui:max-w-[960px] md:border-x md:border-line"
          }`}
        >
          {step === "intro" ? (
            <Intro event={event} onStart={next} returning={navDirection === "back"} />
          ) : (
            <>
              <div
                aria-hidden={step === "modes" ? true : undefined}
                inert={step === "modes" ? true : undefined}
                className="flex min-h-0 flex-1 flex-col bg-[#0a3e6d]"
              >
                <AppHeader />
                <div
                  className={`-mt-[20px] landscape-short:-mt-[16px] flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[20px] bg-[#fdfdfd] ${
                    expandFromIntro ? "sheet-expand-enter" : ""
                  }`}
                >
                  {showJourneyProgress ? (
                    <>
                      <JourneyProgress
                        modes={draft.modes}
                        active={step}
                        completed={completedTravelSteps}
                        onNavigate={navigateJourney}
                        onBack={back}
                      />
                      <section
                        ref={scrollRef}
                        className="custom-scrollbar flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-[24px] pt-[32px] landscape-ui:px-[36px] landscape-ui:pt-[24px] landscape-short:pt-[16px]"
                      >
                        {selectedTravelSteps(draft.modes).map((travelStep) => {
                          const current = step === travelStep;
                          return (
                            <div
                              key={travelStep}
                              data-travel-step={travelStep}
                              hidden={!current}
                              aria-hidden={!current || undefined}
                              inert={!current || undefined}
                              className={current ? `${stageEnterClass} flex min-h-full flex-col` : "hidden"}
                            >
                              {travelScreens[travelStep]}
                            </div>
                          );
                        })}
                      </section>
                    </>
                  ) : (
                    <section
                      ref={scrollRef}
                      className={`flex min-h-0 flex-1 flex-col overflow-x-hidden ${
                        step === "result"
                          ? "overflow-hidden"
                          : `${step === "about" ? "no-scrollbar landscape-ui:custom-scrollbar" : "custom-scrollbar"} overflow-y-auto px-[24px] pt-[24px] landscape-ui:px-[36px] landscape-ui:pt-[20px] landscape-short:pt-[14px]`
                      }`}
                    >
                      <div
                        key={step}
                        className={`${stageEnterClass} flex flex-col ${step === "result" ? "min-h-0 flex-1" : "min-h-full"}`}
                      >
                        {activeScreen}
                      </div>
                    </section>
                  )}
                </div>
              </div>

              {step === "modes" && (
                <Modes value={draft.modes} onSave={saveModes} onClose={closeModes} />
              )}
            </>
          )}
        </div>
      </div>
      )}
    </main>
  );
}
