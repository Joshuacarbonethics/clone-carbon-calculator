import type { ReactNode } from "react";

export function StickyNav({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  return (
    <div className={`sticky bottom-0 mt-auto flex items-center gap-2 bg-gradient-to-t from-[var(--white)] from-70% to-transparent pb-5 pt-4 ${onBack ? "justify-between" : "justify-end"}`}>
      {onBack && (
        <button type="button" onClick={onBack} className="px-2 py-3 font-semibold text-label underline underline-offset-4">
          Back
        </button>
      )}
      {children}
    </div>
  );
}
