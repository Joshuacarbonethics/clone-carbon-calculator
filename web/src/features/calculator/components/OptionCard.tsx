import type { ReactNode } from "react";

interface Props {
  type: "checkbox" | "radio";
  name?: string;
  checked: boolean;
  onChange: () => void;
  ariaLabel?: string;
  icon?: ReactNode;
  title: string;
  desc?: string;
}

export function OptionCard({ type, name, checked, onChange, ariaLabel, icon, title, desc }: Props) {
  const shape = type === "radio" ? "rounded-full" : "rounded-md";
  const tickState = checked
    ? type === "radio"
      ? "border-2 border-navy bg-white"
      : "border-[1.5px] border-navy bg-navy"
    : "border-[1.5px] border-frost-400 bg-white";
  return (
    <label
      className={`mb-2.5 flex cursor-pointer items-center gap-3.5 rounded-2xl border bg-white px-4 py-3.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-navy/30 ${checked ? "border-navy bg-frost-25" : "border-line"}`}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} aria-label={ariaLabel} className="sr-only" />
      {icon && (
        <span className="grid h-10 w-10 flex-none place-items-center rounded-[10px] bg-frost-50 text-navy">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <b className="block font-semibold">{title}</b>
        {desc && <small className="block text-[13px] text-muted">{desc}</small>}
      </span>
      <span aria-hidden className={`flex h-[22px] w-[22px] flex-none items-center justify-center transition-colors ${shape} ${tickState}`}>
        {checked && type === "checkbox" && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5L20 7" />
          </svg>
        )}
        {checked && type === "radio" && <span className="h-[10px] w-[10px] rounded-full bg-navy" />}
      </span>
    </label>
  );
}
