import { useId, type ReactNode } from "react";

interface Props {
  label: string;
  hint?: string;
  error?: string;
  children: (a11y: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}

/** Pesan error SELALU di bawah kontrolnya sendiri. */
export function Field({ label, hint, error, children }: Props) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className={`mb-[var(--f-label-mb)] block text-[length:var(--f-label-fs)] font-semibold leading-[var(--f-label-lh)] tracking-[0.36px] ${error ? "text-coral-700" : "text-[#2a2728]"}`}
      >
        {label}
      </label>
      {hint && <p className="-mt-0.5 mb-2 text-[length:var(--f-label-fs)] leading-[var(--f-label-lh)] text-muted">{hint}</p>}
      {children({ id, ...(error ? { "aria-invalid": true as const, "aria-describedby": errId } : {}) })}
      {error && (
        <p id={errId} className="mt-1 flex items-start gap-1.5 text-[length:var(--f-label-fs)] font-semibold leading-[var(--f-label-lh)] text-coral-700 micro-widget:mt-[2px] micro-widget:gap-[3px]">
          <span aria-hidden className="grid size-[calc(12px_+_4_*_var(--tpx))] flex-none place-items-center rounded-full bg-coral-700 text-[9px] font-bold leading-none text-white micro-widget:size-[10px] micro-widget:text-[7px]">!</span>
          {error}
        </p>
      )}
    </div>
  );
}

