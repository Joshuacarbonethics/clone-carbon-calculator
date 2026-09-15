import { useState } from "react";
import { GUEST_CATEGORIES, type GuestCategory } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { Field } from "../components/Field";
import { StickyNav } from "../components/StickyNav";

const LABEL: Record<GuestCategory, string> = {
  "Undangan / VIP": "Invited guest / VIP",
  Peserta: "Participant",
  "Panitia Organisasi": "Organizing committee",
};

interface Props {
  value: { name: string; email: string; guestCategory: GuestCategory };
  onChange: (v: Partial<Props["value"]>) => void;
  onNext: () => void;
  onBack: () => void;
}

export function About({ value, onChange, onNext, onBack }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  function next() {
    const e: Record<string, string> = {};
    if (!value.name.trim()) e.name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(value.email)) e.email = "Enter a valid email address";
    setErrors(e);
    if (Object.keys(e).length === 0) onNext();
  }

  const input = "h-[46px] w-full rounded-xl border border-line bg-white px-3.5 text-base outline-none focus:border-navy focus:ring-2 focus:ring-navy/30 aria-[invalid=true]:border-coral-500";

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>About you</h1>
      <Field label="Full name" error={errors.name}>
        {(a) => <input {...a} className={input} autoComplete="name" value={value.name} onChange={(e) => onChange({ name: e.target.value })} />}
      </Field>
      <Field label="Email address" hint="So we can match your answers to your registration." error={errors.email}>
        {(a) => <input {...a} type="email" inputMode="email" className={input} autoComplete="email" value={value.email} onChange={(e) => onChange({ email: e.target.value })} />}
      </Field>
      <fieldset className="mb-4 border-0 p-0">
        <legend className="mb-1.5 text-sm font-semibold text-label">Guest category</legend>
        {GUEST_CATEGORIES.map((c) => (
          <label key={c} className="mb-2.5 flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white px-4 py-3.5 has-[:checked]:border-navy has-[:checked]:bg-frost-25">
            <span className="font-semibold">{LABEL[c]}</span>
            <input type="radio" name="guestCategory" value={c} checked={value.guestCategory === c} onChange={() => onChange({ guestCategory: c })} />
          </label>
        ))}
      </fieldset>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
