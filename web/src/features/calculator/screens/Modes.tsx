import { useState } from "react";
import type { Modes as ModesT } from "../state";
import { ArrowButton } from "../components/ArrowButton";
import { OptionCard } from "../components/OptionCard";
import { StickyNav } from "../components/StickyNav";

const ICON = {
  car: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
      <circle cx="7" cy="17" r="2" />
      <path d="M9 17h6" />
      <circle cx="17" cy="17" r="2" />
    </svg>
  ),
  plane: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
    </svg>
  ),
  bed: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4v16" />
      <path d="M2 8h18a2 2 0 0 1 2 2v10" />
      <path d="M2 17h20" />
      <path d="M6 8v9" />
    </svg>
  ),
};

const OPTIONS: { key: keyof ModesT; title: string; desc: string; icon: keyof typeof ICON }[] = [
  { key: "ground", title: "Ground transport", desc: "Car, motorcycle, bus, minibus", icon: "car" },
  { key: "flight", title: "Flight", desc: "Including flights with a stop", icon: "plane" },
  { key: "hotel", title: "Hotel stay", desc: "Nights you stayed for the event", icon: "bed" },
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
          <OptionCard
            key={o.key}
            type="checkbox"
            title={o.title}
            desc={o.desc}
            icon={ICON[o.icon]}
            ariaLabel={o.title}
            checked={value[o.key]}
            onChange={() => onChange({ ...value, [o.key]: !value[o.key] })}
          />
        ))}
        {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
      </fieldset>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
