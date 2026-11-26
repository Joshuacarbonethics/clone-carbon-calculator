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
        className={`mb-[6px] block text-[12px] font-semibold leading-[16px] tracking-[0.36px] ${error ? "text-coral-700" : "text-[#2a2728]"}`}
      >
        {label}
      </label>
      {hint && <p className="-mt-0.5 mb-2 text-[12px] leading-[16px] text-muted">{hint}</p>}
      {children({ id, ...(error ? { "aria-invalid": true as const, "aria-describedby": errId } : {}) })}
      {error && (
        <p id={errId} className="mt-1.5 flex items-start gap-1.5 text-[12px] font-semibold leading-[16px] text-coral-700">
          <span aria-hidden className="grid h-4 w-4 flex-none place-items-center rounded-full bg-coral-700 text-[10px] font-bold leading-none text-white">!</span>
          {error}
        </p>
      )}
    </div>
  );
}

