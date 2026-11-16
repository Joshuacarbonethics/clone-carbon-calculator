import { useId } from "react";

interface CarbonFooterProps {
  totalKg: number;
  onNext: () => void;
  disabled?: boolean;
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function CarbonFooter({ totalKg, onNext, disabled }: CarbonFooterProps) {
  const displayedTotal = numberFormatter.format(Number.isFinite(totalKg) ? Math.max(0, totalKg) : 0);
  const labelId = useId();
  const totalId = useId();

  return (
    <div className="sticky bottom-0 -mx-3 mt-auto border-t border-line bg-white px-3 py-3">
      <button
        type="button"
        aria-label="Continue"
        aria-describedby={`${labelId} ${totalId}`}
        disabled={disabled}
        onClick={onNext}
        className="group flex min-h-12 w-full items-center rounded-[10px] bg-navy px-4 py-2 text-left text-white outline-none transition hover:bg-[#123f69] focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span id={labelId} className="flex-1 text-[10px]">Your Carbon Footprint</span>
        <span id={totalId} className="mr-3 text-right">
          <strong className="text-[22px] font-medium leading-none">{displayedTotal}</strong>{" "}
          <span className="text-[10px]">kg CO₂e</span>
        </span>
        <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-white text-navy transition group-hover:translate-x-0.5">
          <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </span>
      </button>
    </div>
  );
}
