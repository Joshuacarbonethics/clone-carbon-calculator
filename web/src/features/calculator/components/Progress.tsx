import type { Step } from "../state";

const LABEL: Record<Step, string> = {
  intro: "Intro", about: "About you", modes: "How did you travel?", ground: "Ground trips",
  flight: "Flights", hotel: "Hotel stays", review: "Review", result: "Result",
};

export function Progress({ steps, step }: { steps: Step[]; step: Step }) {
  if (step === "intro" || step === "result") return null;
  const idx = steps.indexOf(step);
  const total = steps.length - 2; // intro dan result tidak dihitung
  return (
    <div className="px-5 pt-4">
      <div className="h-1 overflow-hidden rounded-full bg-frost-200" aria-hidden>
        <i className="block h-full bg-navy transition-[width]" style={{ width: `${Math.round((idx / total) * 100)}%` }} />
      </div>
      <p className="mt-2 flex justify-between text-xs text-muted">
        <span>Step {idx} of {total}</span>
        <span>{LABEL[step]}</span>
      </p>
    </div>
  );
}
