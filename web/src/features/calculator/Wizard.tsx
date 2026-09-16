"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { previewSubmissionKg } from "@/src/lib/preview";
import type { RateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";
import { AppHeader } from "./components/AppHeader";
import { JourneyProgress, type JourneyNavStep } from "./components/JourneyProgress";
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
  initialState,
  loadDraft,
  saveDraft,
  selectedTravelSteps,
  stepsFor,
  wizardReducer,
  type Modes as ModesValue,
  type Step,
  type TravelStep,
} from "./state";

function isTravelStep(step: Step): step is TravelStep {
  return step === "ground" || step === "flight" || step === "hotel";
}

export function Wizard({ rateCard, event }: { rateCard: RateCard; event: string }) {
  const [state, dispatch] = useReducer(wizardReducer, event, (ev) => {
    const base = initialState(ev);
    const saved = loadDraft();
    return saved ? { ...base, draft: { ...saved, data: { ...saved.data, event: ev } } } : base;
  });
  const { draft, step } = state;
  const [visited, setVisited] = useState<Set<Step>>(() => new Set(["intro"]));
  const resumeStepRef = useRef<TravelStep | null>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  function markVisited(destination: Step) {
    setVisited((current) => {
      if (current.has(destination)) return current;
      const updated = new Set(current);
      updated.add(destination);
      return updated;
    });
  }

  function next() {
    const steps = stepsFor(draft.modes);
    const index = steps.indexOf(step);
    const destination = state.returnToReview
      ? (step === "about" ? "modes" : "review")
      : steps[Math.min(index + 1, steps.length - 1)];
    markVisited(destination);
    dispatch({ type: "next" });
  }

  function back() {
    const steps = stepsFor(draft.modes);
    const index = steps.indexOf(step);
    markVisited(steps[Math.max(index - 1, 0)]);
    dispatch({ type: "back" });
  }

  useEffect(() => {
    if (step !== "result") saveDraft(draft);
  }, [draft, step]);

  useEffect(() => {
    if (step === "modes") return;
    frameRef.current?.querySelector<HTMLElement>("h1")?.focus();
    const scrollArea = scrollRef.current;
    if (!scrollArea) return;
    if (typeof scrollArea.scrollTo === "function") scrollArea.scrollTo({ top: 0, behavior: "smooth" });
    else scrollArea.scrollTop = 0;
  }, [step]);

  function saveModes(modes: ModesValue) {
    const resumeStep = resumeStepRef.current;
    resumeStepRef.current = null;
    dispatch({ type: "setModes", modes });

    if (state.returnToReview) {
      markVisited("review");
      dispatch({ type: "next" });
    } else if (resumeStep && modes[resumeStep]) {
      markVisited(resumeStep);
      dispatch({ type: "goto", step: resumeStep });
    } else {
      markVisited(selectedTravelSteps(modes)[0] ?? "review");
      dispatch({ type: "next" });
    }
  }

  function closeModes() {
    markVisited("about");
    dispatch({ type: "back" });
    window.setTimeout(() => continueRef.current?.focus(), 0);
  }

  function navigateJourney(destination: JourneyNavStep) {
    if (destination === "about" && isTravelStep(step)) resumeStepRef.current = step;
    markVisited(destination);
    dispatch({ type: "goto", step: destination });
  }

  const previewTotal = (patch: Partial<Pick<Submission, "ground" | "flights" | "hotels">>) =>
    previewSubmissionKg({ ...draft.data, ...patch }, rateCard, draft.airportCache).totalKg;

  const about = (
    <About
      value={draft.data}
      onChange={(data) => dispatch({ type: "setData", data })}
      onNext={next}
      continueRef={continueRef}
    />
  );

  let activeScreen = about;
  if (step === "ground") {
    activeScreen = (
      <Ground
        rateCard={rateCard}
        value={draft.data.ground}
        onChange={(ground) => dispatch({ type: "setData", data: { ground } })}
        onNext={next}
        onBack={back}
        previewTotal={previewTotal}
      />
    );
  } else if (step === "flight") {
    activeScreen = (
      <Flight
        value={draft.data.flights}
        onChange={(flights) => dispatch({ type: "setData", data: { flights } })}
        onNext={next}
        onBack={back}
        previewTotal={previewTotal}
        onAirportSelected={(airport) => dispatch({ type: "cacheAirport", airport })}
      />
    );
  } else if (step === "hotel") {
    activeScreen = (
      <Hotel
        rateCard={rateCard}
        value={draft.data.hotels}
        onChange={(hotels) => dispatch({ type: "setData", data: { hotels } })}
        onNext={next}
        onBack={back}
        previewTotal={previewTotal}
      />
    );
  } else if (step === "review") {
    activeScreen = (
      <Review
        draft={draft}
        onBack={back}
        onEdit={(destination) => {
          if (destination === "about") resumeStepRef.current = null;
          markVisited(destination);
          dispatch({ type: "goto", step: destination });
        }}
        onDone={(result) => {
          clearDraft();
          markVisited("result");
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
          resumeStepRef.current = null;
          setVisited(new Set(["intro"]));
          dispatch({ type: "restart" });
        }}
      />
    );
  }

  const showJourneyProgress = isTravelStep(step);

  return (
    <main className="flex h-dvh w-full flex-col bg-white">
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden bg-white">
        <div
          ref={frameRef}
          className="relative flex h-full w-full max-w-[430px] flex-col overflow-hidden bg-white md:border-x md:border-line"
        >
          {step === "intro" ? (
            <Intro event={event} onStart={next} />
          ) : (
            <>
              <div
                aria-hidden={step === "modes" ? true : undefined}
                inert={step === "modes" ? true : undefined}
                className="flex min-h-0 flex-1 flex-col"
              >
                <AppHeader />
                <div className="-mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[18px] bg-white">
                  {showJourneyProgress && (
                    <JourneyProgress
                      modes={draft.modes}
                      active={step}
                      visited={visited}
                      onNavigate={navigateJourney}
                    />
                  )}
                  <section
                    ref={scrollRef}
                    className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${showJourneyProgress ? "px-3 pt-4" : "px-5 pt-5"}`}
                  >
                    {activeScreen}
                  </section>
                </div>
              </div>

              {step === "modes" && (
                <Modes value={draft.modes} onSave={saveModes} onClose={closeModes} />
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
