import type { ReactNode } from "react";

interface Props {
  onBack?: () => void; backDisabled?: boolean; children: ReactNode;
  /** Konten kecil (mis. LiveTotal) satu baris lurus dengan Back, di kiri -- Continue tetap di kanan. */
  after?: ReactNode;
}

export function StickyNav({ onBack, backDisabled, children, after }: Props) {
  return (
    <div className="sticky bottom-0 mt-auto flex items-center gap-2 justify-between bg-gradient-to-t from-[var(--white)] from-70% to-transparent pb-5 pt-4">
      <div className="flex items-center gap-3">
        {onBack && (
          <button type="button" onClick={onBack} disabled={backDisabled} className="px-2 py-3 font-semibold text-label underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50">
            Back
          </button>
        )}
        {after}
      </div>
      {children}
    </div>
  );
}
