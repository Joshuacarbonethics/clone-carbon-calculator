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
      <header className="relative flex shrink-0 flex-col overflow-hidden bg-[#0a3e6d] text-[#fdfdfd] landscape-ui:w-[54%] landscape-ui:justify-between landscape-ui:px-[24px] landscape-ui:py-[24px] landscape-ui:lg:px-[36px] landscape-ui:lg:py-[32px] landscape-short:py-[20px]">
        <div className="relative z-10 flex items-center px-[24px] pb-[24px] pt-[32px] landscape-ui:p-0">
          <Image
            src="/ce-calculator-logo.png"
            alt="CarbonEthics Carbon Calculator"
            width={220}
            height={26}
            priority
            decoding="sync"
            unoptimized
            className="h-[26px] w-auto landscape-short:h-[22px]"
          />
        </div>

        <div className={`relative min-h-[252px] overflow-hidden px-[24px] pb-[56px] pt-[16px] landscape-ui:flex landscape-ui:min-h-0 landscape-ui:flex-1 landscape-ui:flex-col landscape-ui:justify-center landscape-ui:overflow-visible landscape-ui:p-0 ${returning ? "hero-return-enter" : ""}`}>
          <Image
            src="/figma/logo-icon-white.png"
            alt=""
            width={287}
            height={287}
            unoptimized
            className="pointer-events-none absolute right-[-86px] top-[26px] size-[287px] max-w-none object-cover opacity-10 landscape-ui:bottom-[-76px] landscape-ui:right-[-64px] landscape-ui:top-auto"
          />
          <div className="relative z-10 flex flex-col gap-[12px] landscape-short:gap-[8px]">
            <h1
              className="text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#fdfdfd] landscape-ui:text-[28px] landscape-ui:leading-[36px] landscape-short:text-[22px] landscape-short:leading-[28px]"
              tabIndex={-1}
            >
              {eventName} Carbon Footprint Calculator
            </h1>
            <p className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#fdfdfd] landscape-short:text-[13px] landscape-short:leading-[18px]">
              Use this calculator to estimate the emissions associated with your travel and accommodation for the {eventName}.
            </p>
          </div>

          <div className="relative z-10 mt-[28px] landscape-short:mt-[16px] flex flex-wrap items-center gap-[16px]">
            <div className="flex items-center gap-[7px]">
              <Image src="/figma/calendar.svg" alt="" width={16} height={16} unoptimized className="size-[16px] shrink-0" />
              <span className="whitespace-nowrap text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#fdfdfd]">
                8-9 December 2026
              </span>
            </div>
            <div className="flex items-center gap-[7px]">
              <Image src="/figma/marker-pin-01.svg" alt="" width={16} height={16} unoptimized className="size-[16px] shrink-0" />
              <span className="whitespace-nowrap text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#fdfdfd]">
                Sheraton Hotel, Jakarta
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="custom-scrollbar flex flex-1 flex-col landscape-ui:min-h-0 landscape-ui:overflow-y-auto landscape-ui:px-[20px] landscape-ui:pb-[24px] landscape-ui:pt-[32px] landscape-ui:lg:px-[32px] landscape-ui:lg:pt-[52px] landscape-short:pb-[16px] landscape-short:pt-[24px]">
        <div className="flex flex-1 flex-col landscape-ui:mx-auto landscape-ui:my-auto landscape-ui:w-full landscape-ui:max-w-[400px] landscape-ui:flex-initial">
          <div className={`relative z-10 mx-[24px] -mt-[20px] flex flex-col landscape-ui:static landscape-ui:mx-0 landscape-ui:mt-0 ${returning ? "card-collapse-enter" : ""}`}>
            <div className="flex flex-col gap-[16px] rounded-[20px] bg-[#fdfdfd] p-[24px] shadow-[0px_4px_20px_0px_rgba(0,0,0,0.08)] landscape-ui:border landscape-ui:border-[#e0e0e0] landscape-ui:shadow-[0px_4px_20px_0px_rgba(0,0,0,0.05)] landscape-short:gap-[12px] landscape-short:p-[18px]">
              <h2 className="text-[18px] font-medium leading-[28px] text-[#403b3c] landscape-short:text-[16px] landscape-short:leading-[22px]">
                Please Have the Following Details Ready
              </h2>
              <ul className="flex flex-col gap-[8px] landscape-short:gap-[6px]">
                {READY_ITEMS.map((item) => (
                  <li key={item.label} className="flex items-center gap-[12px]">
                    <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[8px] bg-[#eaf6fd] p-[8px]" aria-hidden>
                      <Image src={item.icon} alt="" width={16} height={16} unoptimized className="size-[16px]" />
                    </span>
                    <span className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#403b3c] landscape-short:text-[13px] landscape-short:leading-[18px]">
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="sticky bottom-0 z-20 mt-auto bg-[#fdfdfd] px-[24px] pb-[23px] pt-[20px] landscape-ui:static landscape-ui:mt-[20px] landscape-short:mt-[14px] landscape-ui:bg-transparent landscape-ui:p-0">
            <button
              type="button"
              onClick={onStart}
              className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-[5px] rounded-[12px] bg-[#0a3e6d] px-[16px] py-[8px] text-[16px] font-bold leading-[24px] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35"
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

