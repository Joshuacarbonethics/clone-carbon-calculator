import { useState } from "react";
import type { Modes as ModesT } from "../state";
import { ArrowButton } from "../components/ArrowButton";
import { StickyNav } from "../components/StickyNav";

const OPTIONS: { key: keyof ModesT; title: string; desc: string }[] = [
  { key: "ground", title: "Ground transport", desc: "Car, motorcycle, bus, minibus" },
  { key: "flight", title: "Flight", desc: "Including flights with a stop" },
  { key: "hotel", title: "Hotel stay", desc: "Nights you stayed for the event" },
];

export function Modes({ value, onChange, onNext, onBack }: {
  value: ModesT; onChange: (m: ModesT) => void; onNext: () => void; onBack: () => void;
}) {
  const [error, setError] = useState("");
  function next() {
    if (!value.ground && !value.flight && !value.hotel) return setError("Select at least one");
    setError("");
    onNext();
  }
  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>How did you travel to this event?</h1>
      <p className="mb-4 text-[15px] text-label">Select all that apply. We’ll only ask about what you choose.</p>
      <fieldset className="border-0 p-0">
        <legend className="sr-only">Ways you travelled</legend>
        {OPTIONS.map((o) => (
          <label key={o.key} className="mb-2.5 flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white px-4 py-3.5 has-[:checked]:border-navy has-[:checked]:bg-frost-25">
            <span><b className="block">{o.title}</b><small className="text-muted">{o.desc}</small></span>
            <input type="checkbox" aria-label={o.title} checked={value[o.key]}
              onChange={(e) => onChange({ ...value, [o.key]: e.target.checked })} />
          </label>
        ))}
        {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
      </fieldset>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
