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
      <legend className={`mb-[8px] text-[12px] font-semibold leading-[16px] tracking-[0.36px] ${error ? "text-coral-700" : "text-[#2a2728]"}`}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-[8px]">
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer absolute opacity-0"
              aria-label={o.label}
            />
            <span className="inline-flex min-h-[24px] cursor-pointer items-center justify-center rounded-[20px] border border-[#e0e0e0] bg-white px-[12px] py-[4px] text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#403b3c] transition peer-checked:border-[#0a3e6d] peer-checked:bg-[#d9f1f8] peer-checked:text-[#403b3c] peer-focus-visible:ring-2 peer-focus-visible:ring-navy/30">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-[12px] font-semibold text-coral-700">{error}</p>}
    </fieldset>
  );
}

