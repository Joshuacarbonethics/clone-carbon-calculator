# Shared UI components

## `web/src/features/calculator/components/AppHeader.tsx`

CarbonEthics brand header.

```tsx
import Image from "next/image";

export function AppHeader() {
  return (
    <header className="flex h-[98px] shrink-0 items-start bg-navy px-5 pt-5 text-white">
      <div className="flex items-center gap-3">
        <Image
          src="/Logo_Horizontal_White.png"
          alt="CarbonEthics"
          width={122}
          height={38}
          preload
          unoptimized
          className="h-auto w-[122px]"
        />
        <span aria-hidden className="h-7 w-px bg-white/45" />
        <span className="max-w-14 text-[9px] font-medium leading-[1.25] text-white/90">
          Carbon Calculator
        </span>
      </div>
    </header>
  );
}
```

## `web/src/features/calculator/components/CarbonFooter.tsx`

Sticky footprint summary and Continue action.

```tsx
import { useId } from "react";

interface CarbonFooterProps {
  totalKg: number;
  onNext: () => void;
  disabled?: boolean;
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function CarbonFooter({ totalKg, onNext, disabled }: CarbonFooterProps) {
  const displayedTotal = numberFormatter.format(Number.isFinite(totalKg) ? Math.max(0, totalKg) : 0);
  const labelId = useId();
  const totalId = useId();

  return (
    <div className="sticky bottom-0 -mx-3 mt-auto border-t border-line bg-white px-3 py-3">
      <button
        type="button"
        aria-label="Continue"
        aria-describedby={`${labelId} ${totalId}`}
        disabled={disabled}
        onClick={onNext}
        className="group flex min-h-12 w-full items-center rounded-[10px] bg-navy px-4 py-2 text-left text-white outline-none transition hover:bg-[#123f69] focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span id={labelId} className="flex-1 text-[10px]">Your Carbon Footprint</span>
        <span id={totalId} className="mr-3 text-right">
          <strong className="text-[22px] font-medium leading-none">{displayedTotal}</strong>{" "}
          <span className="text-[10px]">kg CO₂e</span>
        </span>
        <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-white text-navy transition group-hover:translate-x-0.5">
          <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </span>
      </button>
    </div>
  );
}
```

## `web/src/features/calculator/components/ChipGroup.tsx`

Pill radio group.

```tsx
interface Props {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
}

export function ChipGroup({ legend, name, options, value, onChange, error }: Props) {
  return (
    <fieldset className="mb-3 min-w-0 border-0 p-0">
      <legend className={`mb-1.5 text-xs font-medium ${error ? "text-coral-700" : "text-label"}`}>{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input type="radio" name={name} value={o.value} checked={value === o.value}
              onChange={() => onChange(o.value)} className="peer absolute opacity-0" aria-label={o.label} />
            <span className="inline-flex min-h-6 cursor-pointer items-center rounded-full border border-line bg-white px-3 py-0.5 text-[10px] text-label transition peer-checked:border-navy peer-checked:bg-frost-50 peer-checked:text-navy peer-focus-visible:ring-2 peer-focus-visible:ring-navy/30">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
    </fieldset>
  );
}
```

## `web/src/features/calculator/components/Field.tsx`

Accessible form-field wrapper.

```tsx
import { useId, type ReactNode } from "react";

interface Props {
  label: string;
  hint?: string;
  error?: string;
  children: (a11y: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}

export function Field({ label, hint, error, children }: Props) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className="mb-4">
      <label htmlFor={id} className={`mb-1.5 block text-xs font-medium ${error ? "text-coral-700" : "text-label"}`}>
        {label}
      </label>
      {hint && <p className="-mt-0.5 mb-2 text-[13px] leading-snug text-muted">{hint}</p>}
      {children({ id, ...(error ? { "aria-invalid": true as const, "aria-describedby": errId } : {}) })}
      {error && (
        <p id={errId} className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-coral-700">
          <span aria-hidden className="mt-px grid h-4 w-4 flex-none place-items-center rounded-full bg-coral-700 text-[11px] text-white">!</span>
          {error}
        </p>
      )}
    </div>
  );
}
```
