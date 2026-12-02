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
    <fieldset className="min-w-0 w-full border-0 p-0">
      <legend className={`mb-[var(--f-label-mb)] text-[length:var(--f-label-fs)] font-semibold leading-[var(--f-label-lh)] tracking-[0.36px] ${error ? "text-coral-700" : "text-[#2a2728]"}`}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-[var(--f-chip-gap)]">
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
              aria-label={o.label}
            />
            <span className="inline-flex min-h-[var(--f-chip-h)] cursor-pointer select-none items-center justify-center rounded-[20px] border border-[#e0e0e0] bg-white px-[var(--f-chip-px)] py-[var(--f-chip-py)] text-[length:var(--f-chip-fs)] font-normal leading-[var(--f-chip-lh)] tracking-[0.14px] text-[#403b3c] transition hover:border-[#0a3e6d]/45 hover:bg-[#f3fbfd] peer-checked:border-[#0a3e6d] peer-checked:bg-[#d9f1f8] peer-checked:font-medium peer-checked:text-[#0a3e6d] peer-focus-visible:ring-2 peer-focus-visible:ring-navy/30">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1 text-[length:var(--f-label-fs)] font-semibold leading-[var(--f-label-lh)] text-coral-700">{error}</p>}
    </fieldset>
  );
}

