import Image from "next/image";

const READY_ITEMS = [
  { icon: "/figma/marker-pin-04.svg", label: "Departure city or location" },
  { icon: "/figma/plane-16.svg", label: "Departure and arrival airports (for air travel)" },
  { icon: "/figma/building-01.svg", label: "Accommodation and length of stay" },
];

export function Intro({ event, onStart, returning = false }: { event: string; onStart: () => void; returning?: boolean }) {
  const eventName = event || "Carbon Digital Conference 2026";

  return (
    <div className="custom-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#fdfdfd] landscape-ui:flex-row landscape-ui:overflow-hidden">
      <header className="relative flex shrink-0 flex-col overflow-hidden bg-[#0a3e6d] text-[#fdfdfd] landscape-ui:w-[54%] landscape-ui:justify-between landscape-ui:px-[28px] landscape-ui:py-[24px] landscape-ui:lg:px-[48px] landscape-ui:lg:py-[36px] landscape-short:py-[20px]">
        <Image
          src="/figma/logo-icon-white.png"
          alt=""
          width={340}
          height={340}
          unoptimized
          className="pointer-events-none absolute bottom-[-44px] right-[-84px] size-[280px] max-w-none object-cover opacity-10 portrait-compact:bottom-[-40px] portrait-compact:right-[-72px] portrait-compact:size-[236px] landscape-ui:bottom-[-68px] landscape-ui:right-[-72px] landscape-ui:size-[276px] landscape-ui:lg:size-[340px] landscape-short:bottom-[-48px] landscape-short:right-[-48px] landscape-short:size-[190px]"
        />

        <div className="@container relative z-10 mx-auto flex w-full max-w-[640px] flex-nowrap items-center justify-between gap-[12px] px-[24px] pb-[24px] pt-[32px] portrait-compact:pb-[12px] portrait-compact:pt-[20px] landscape-ui:max-w-[560px] landscape-ui:gap-[16px] landscape-ui:p-0">
          <Image
            src="/ce-calculator-logo.png"
            alt="CarbonEthics Carbon Calculator"
            width={260}
            height={40}
            priority
            decoding="sync"
            unoptimized
            className="h-[clamp(20px,6.8cqi,40px)] w-auto min-w-0 shrink object-contain landscape-short:h-[clamp(18px,5.5cqi,28px)]"
          />
          <span className="inline-flex shrink-0 items-center rounded-[clamp(6px,1.8cqi,10px)] bg-[#fdfdfd] px-[clamp(6px,2cqi,12px)] py-[clamp(3px,0.9cqi,5px)] shadow-[0_2px_6px_rgba(0,0,0,0.16)]">
            <Image
              src="/cdc-2026-logo.png"
              alt="Carbon Digital Conference 2026"
              width={102}
              height={40}
              priority
              decoding="sync"
              unoptimized
              className="h-[clamp(20px,6.8cqi,40px)] w-auto landscape-short:h-[clamp(18px,5.5cqi,26px)]"
            />
          </span>
        </div>

        <div className={`relative z-10 mx-auto min-h-[252px] w-full max-w-[640px] px-[24px] pb-[56px] pt-[16px] portrait-compact:min-h-[196px] portrait-compact:pb-[40px] portrait-compact:pt-[8px] landscape-ui:flex landscape-ui:min-h-0 landscape-ui:max-w-[560px] landscape-ui:flex-1 landscape-ui:flex-col landscape-ui:justify-center landscape-ui:p-0 ${returning ? "hero-return-enter" : ""}`}>
          <div className="flex flex-col gap-[12px] portrait-compact:gap-[8px] landscape-ui:lg:gap-[16px] landscape-short:gap-[8px]">
            <h1
              className="text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#fdfdfd] portrait-compact:text-[22px] portrait-compact:leading-[29px] landscape-ui:text-[30px] landscape-ui:leading-[38px] landscape-ui:lg:text-[36px] landscape-ui:lg:leading-[44px] landscape-ui:lg:tracking-[-0.3px] landscape-short:text-[22px] landscape-short:leading-[28px]"
              tabIndex={-1}
            >
              {eventName} Carbon Footprint Calculator
            </h1>
            <p className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#fdfdfd]/90 portrait-compact:text-[13px] portrait-compact:leading-[19px] landscape-ui:lg:text-[15px] landscape-ui:lg:leading-[24px] landscape-short:text-[13px] landscape-short:leading-[18px]">
              Use this calculator to estimate the emissions associated with your travel and accommodation for the {eventName}.
            </p>
          </div>

          <div className="mt-[28px] flex flex-wrap items-center gap-x-[16px] gap-y-[8px] portrait-compact:mt-[16px] landscape-ui:mt-[28px] landscape-short:mt-[14px]">
            <div className="flex items-center gap-[7px]">
              <Image src="/figma/calendar.svg" alt="" width={16} height={16} unoptimized className="size-[16px] shrink-0" />
              <span className="whitespace-nowrap text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#fdfdfd] landscape-ui:lg:text-[13px] landscape-ui:lg:leading-[18px]">
                8-9 December 2026
              </span>
            </div>
            <div className="flex items-center gap-[7px]">
              <Image src="/figma/marker-pin-01.svg" alt="" width={16} height={16} unoptimized className="size-[16px] shrink-0" />
              <span className="whitespace-nowrap text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#fdfdfd] landscape-ui:lg:text-[13px] landscape-ui:lg:leading-[18px]">
                Sheraton Hotel, Jakarta
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="custom-scrollbar flex flex-1 flex-col landscape-ui:min-h-0 landscape-ui:overflow-y-auto landscape-ui:px-[28px] landscape-ui:py-[24px] landscape-ui:lg:px-[48px] landscape-short:py-[16px]">
        <div className="flex flex-1 flex-col landscape-ui:mx-auto landscape-ui:my-auto landscape-ui:w-full landscape-ui:max-w-[440px] landscape-ui:flex-initial">
          <div className={`relative z-10 mx-auto -mt-[20px] flex w-full max-w-[640px] flex-col px-[24px] portrait-compact:pb-[12px] landscape-ui:static landscape-ui:mx-0 landscape-ui:mt-0 landscape-ui:max-w-none landscape-ui:px-0 landscape-ui:pb-0 ${returning ? "card-collapse-enter" : ""}`}>
            <div className="flex flex-col gap-[16px] rounded-[20px] bg-[#fdfdfd] p-[24px] shadow-[0px_4px_20px_0px_rgba(0,0,0,0.08)] portrait-compact:gap-[12px] portrait-compact:p-[18px] landscape-ui:border landscape-ui:border-[#e0e0e0] landscape-ui:shadow-[0px_4px_20px_0px_rgba(0,0,0,0.05)] landscape-short:gap-[12px] landscape-short:p-[18px]">
              <h2 className="text-[18px] font-medium leading-[26px] text-[#403b3c] portrait-compact:text-[16px] portrait-compact:leading-[22px] landscape-short:text-[16px] landscape-short:leading-[22px]">
                Please Have the Following Details Ready
              </h2>
              <ul className="flex flex-col gap-[10px] portrait-compact:gap-[8px] landscape-short:gap-[6px]">
                {READY_ITEMS.map((item) => (
                  <li key={item.label} className="flex items-center gap-[12px]">
                    <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[8px] bg-[#eaf6fd] p-[8px]" aria-hidden>
                      <Image src={item.icon} alt="" width={16} height={16} unoptimized className="size-[16px]" />
                    </span>
                    <span className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#403b3c] portrait-compact:text-[13px] portrait-compact:leading-[18px] landscape-short:text-[13px] landscape-short:leading-[18px]">
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="sticky bottom-0 z-20 mt-auto border-t border-[#e0e0e0]/80 bg-[#fdfdfd] px-[24px] pb-[22px] pt-[16px] portrait-compact:py-[14px] landscape-ui:static landscape-ui:mt-[20px] landscape-ui:border-t-0 landscape-ui:bg-transparent landscape-ui:p-0 landscape-short:mt-[14px]">
            <button
              type="button"
              onClick={onStart}
              className="mx-auto flex min-h-[44px] w-full max-w-[592px] cursor-pointer items-center justify-center gap-[8px] rounded-[12px] bg-[#0a3e6d] px-[16px] py-[10px] text-[16px] font-bold leading-[24px] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 landscape-ui:min-h-[46px] landscape-ui:max-w-none landscape-short:min-h-[42px]"
            >
              <span>Start Calculate</span>
              <Image src="/figma/circle-arrow-right.svg" alt="" width={20} height={20} unoptimized className="size-[20px] shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

