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
    <div className="sticky bottom-0 z-20 -mx-[24px] mt-auto border-t border-[#e0e0e0] bg-[#fdfdfd] px-[24px] pb-[20px] pt-[16px] portrait-compact:py-[12px] landscape-ui:-mx-[36px] landscape-ui:px-[36px] landscape-ui:py-[14px] landscape-short:py-[10px]">
      <div className="mx-auto w-full max-w-[1040px]">
        <button
          type="button"
          aria-label="Continue"
          aria-describedby={`${labelId} ${totalId}`}
          disabled={disabled}
          onClick={onNext}
          className="group flex min-h-[52px] w-full cursor-pointer items-center justify-between rounded-[12px] bg-[#0a3e6d] px-[16px] py-[12px] text-left text-[#fdfdfd] outline-none transition hover:bg-[#123f69] focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 portrait-compact:min-h-[48px] portrait-compact:py-[10px] landscape-ui:px-[20px] landscape-ui:py-[10px] landscape-short:min-h-[44px] landscape-short:py-[8px]"
        >
          <span id={labelId} className="text-[12px] font-normal leading-[16px] tracking-[0.25px] text-[#fdfdfd]/95 landscape-ui:text-[13px] landscape-ui:leading-[18px]">
            Your Carbon Footprint
          </span>
          <span className="flex items-center gap-[14px] landscape-ui:gap-[16px]">
            <span id={totalId} className="flex items-baseline gap-[6px] whitespace-nowrap text-right">
              <strong className="text-[18px] font-semibold leading-[26px] tabular-nums text-[#fdfdfd] landscape-ui:text-[20px]">{displayedTotal}</strong>{" "}
              <span className="text-[12px] font-light leading-[16px] tracking-[0.3px] text-[#e0e0e0] landscape-ui:text-[13px]">kg CO₂e</span>
            </span>
            <Image
              src="/figma/circle-arrow-right.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px] flex-none transition group-hover:translate-x-0.5"
            />
          </span>
        </button>
      </div>
    </div>
  );
}

