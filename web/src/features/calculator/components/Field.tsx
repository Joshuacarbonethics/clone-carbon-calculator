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
    <div className="mb-4">
      <label htmlFor={id} className={`mb-1.5 block text-sm font-semibold ${error ? "text-coral-700" : "text-label"}`}>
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
