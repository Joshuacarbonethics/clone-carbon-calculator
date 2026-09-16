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

  return (
    <div className="sticky bottom-0 -mx-3 mt-auto border-t border-line bg-white px-3 py-3">
      <div className="flex min-h-12 items-center rounded-[10px] bg-navy px-4 py-2 text-white">
        <span className="flex-1 text-[10px]">Your Carbon Footprint</span>
        <span className="mr-3 text-right">
          <strong className="text-[22px] font-medium leading-none">{displayedTotal}</strong>{" "}
          <span className="text-[10px]">kg CO₂e</span>
        </span>
        <button
          type="button"
          aria-label="Continue"
          disabled={disabled}
          onClick={onNext}
          className="grid h-6 w-6 flex-none place-items-center rounded-full bg-white text-navy outline-none transition hover:scale-105 focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
