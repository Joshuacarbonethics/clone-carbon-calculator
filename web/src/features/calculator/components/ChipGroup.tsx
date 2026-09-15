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
    <fieldset className="mb-4 min-w-0 border-0 p-0">
      <legend className={`mb-1.5 text-sm font-semibold ${error ? "text-coral-700" : "text-label"}`}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input type="radio" name={name} value={o.value} checked={value === o.value}
              onChange={() => onChange(o.value)} className="peer absolute opacity-0" aria-label={o.label} />
            <span className="inline-flex min-h-[42px] cursor-pointer items-center rounded-full border border-line bg-white px-4 text-[15px] transition peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-navy/40">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
    </fieldset>
  );
}
