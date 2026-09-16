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
