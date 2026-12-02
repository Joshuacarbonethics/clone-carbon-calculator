import Image from "next/image";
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
    <div className="sticky bottom-0 z-20 -mx-[var(--f-shell-px)] mt-auto border-t border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-shell-px)] py-[var(--f-footer-py)] nano-short:static nano-short:mx-0 nano-short:border-t-0 nano-short:px-0 nano-short:py-[5px]">
      <div className="mx-auto w-full max-w-[1040px]">
        <button
          type="button"
          aria-label="Continue"
          aria-describedby={`${labelId} ${totalId}`}
          disabled={disabled}
          onClick={onNext}
          className="group flex min-h-[var(--f-cf-h)] w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--f-cta-r)] bg-[#0a3e6d] px-[calc(10px_+_8_*_var(--wpx))] py-[calc(2px_+_9_*_var(--hpx))] text-left text-[#fdfdfd] outline-none transition hover:bg-[#123f69] focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span id={labelId} className="min-w-0 truncate text-[length:var(--f-cf-label)] font-normal leading-[1.35] tracking-[0.25px] text-[#fdfdfd]/95">
            Your Carbon Footprint
          </span>
          <span className="flex shrink-0 items-center gap-[calc(6px_+_10_*_var(--wpx))]">
            <span id={totalId} className="flex items-baseline gap-[calc(4px_+_2_*_var(--wpx))] whitespace-nowrap text-right">
              <strong className="text-[length:var(--f-cf-num)] font-semibold leading-[1.3] tabular-nums text-[#fdfdfd]">{displayedTotal}</strong>{" "}
              <span className="text-[length:var(--f-cf-unit)] font-light leading-[1.3] tracking-[0.3px] text-[#e0e0e0]">kg CO₂e</span>
            </span>
            <Image
              src="/figma/circle-arrow-right.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[var(--f-cta-icon)] flex-none transition group-hover:translate-x-0.5"
            />
          </span>
        </button>
      </div>
    </div>
  );
}

