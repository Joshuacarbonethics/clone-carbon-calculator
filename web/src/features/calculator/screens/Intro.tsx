import Image from "next/image";

const READY_ITEMS = [
  { icon: "/figma/marker-pin-04.svg", label: "Departure city or location", shortLabel: "Location" },
  { icon: "/figma/plane-16.svg", label: "Departure and arrival airports (for air travel)", shortLabel: "Flights" },
  { icon: "/figma/building-01.svg", label: "Accommodation and length of stay", shortLabel: "Hotel" },
];

export function Intro({ event, onStart, returning = false }: { event: string; onStart: () => void; returning?: boolean }) {
  const eventName = event || "Carbon Digital Conference 2026";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#fdfdfd] landscape-ui:flex-row nano-short:flex-row micro-widget:flex-col micro-widget:items-center micro-widget:justify-center micro-widget:gap-[5px] micro-widget:bg-transparent micro-widget:px-[6px] micro-widget:py-[4px]">
      <header className="relative flex shrink-0 flex-col overflow-hidden bg-[#0a3e6d] text-[#fdfdfd] landscape-ui:w-[54%] landscape-ui:justify-between landscape-ui:px-[calc(12px_+_36_*_var(--wpx))] landscape-ui:py-[calc(6px_+_30_*_var(--hpx))] portrait-ultra-short:px-[var(--f-shell-px)] portrait-ultra-short:py-[calc(5px_+_4_*_var(--hpx))] nano-short:w-[56%] nano-short:justify-center nano-short:gap-[2px] nano-short:px-[12px] nano-short:py-[5px] micro-widget:w-full micro-widget:flex-none micro-widget:items-center micro-widget:bg-transparent micro-widget:p-0 micro-widget:text-center micro-widget:text-[#0a3e6d]">
        <Image
          src="/figma/logo-icon-white.png"
          alt=""
          width={340}
          height={340}
          unoptimized
          className="pointer-events-none absolute bottom-[calc(-30px_-_38_*_var(--tpx))] right-[calc(-30px_-_54_*_var(--tpx))] size-[var(--f-intro-wm)] max-w-none object-cover opacity-10 nano-short:hidden micro-widget:hidden"
        />

        <div className="@container relative z-10 mx-auto flex w-full max-w-[640px] flex-nowrap items-center justify-between gap-[calc(6px_+_10_*_var(--wpx))] px-[var(--f-shell-px)] pb-[calc(2px_+_22_*_var(--tpx))] pt-[var(--f-intro-hdr-pt)] landscape-ui:max-w-[560px] landscape-ui:p-0 portrait-ultra-short:px-0 portrait-ultra-short:pb-[3px] portrait-ultra-short:pt-0 nano-short:gap-[6px] nano-short:p-0 micro-widget:hidden">
          <Image
            src="/ce-calculator-logo.png"
            alt="CarbonEthics Carbon Calculator"
            width={260}
            height={40}
            priority
            decoding="sync"
            unoptimized
            className="h-[var(--f-intro-logo)] w-auto min-w-0 shrink object-contain"
          />
          <span className="inline-flex shrink-0 items-center rounded-[clamp(4px,1.8cqi,10px)] bg-[#fdfdfd] px-[clamp(4px,2cqi,12px)] py-[clamp(1px,0.9cqi,5px)] shadow-[0_2px_6px_rgba(0,0,0,0.16)]">
            <Image
              src="/cdc-2026-logo.png"
              alt="Carbon Digital Conference 2026"
              width={102}
              height={40}
              priority
              decoding="sync"
              unoptimized
              className="h-[var(--f-intro-logo)] w-auto"
            />
          </span>
        </div>

        <div className={`relative z-10 mx-auto w-full max-w-[640px] px-[var(--f-shell-px)] pb-[var(--f-intro-hdr-pb)] pt-[calc(2px_+_14_*_var(--tpx))] landscape-ui:flex landscape-ui:min-h-0 landscape-ui:max-w-[560px] landscape-ui:flex-1 landscape-ui:flex-col landscape-ui:justify-center landscape-ui:p-0 portrait-ultra-short:p-0 nano-short:p-0 micro-widget:flex micro-widget:w-full micro-widget:flex-col micro-widget:items-center micro-widget:p-0 ${returning ? "hero-return-enter" : ""}`}>
          <div className="flex flex-col gap-[calc(2px_+_14_*_var(--tpx))] micro-widget:w-full micro-widget:gap-0">
            <h1
              className="text-[length:var(--f-intro-h1)] font-normal leading-[var(--f-intro-h1-lh)] tracking-[-0.18px] text-[#fdfdfd] micro-widget:line-clamp-2 micro-widget:text-center micro-widget:text-[length:clamp(8px,5.8vw,11px)] micro-widget:font-semibold micro-widget:leading-[1.18] micro-widget:tracking-[-0.1px] micro-widget:text-[#0a3e6d]"
              tabIndex={-1}
            >
              {eventName} Carbon Footprint Calculator
            </h1>
            <p className="text-[length:var(--f-intro-sub)] font-light leading-[var(--f-intro-sub-lh)] tracking-[0.14px] text-[#fdfdfd]/90 portrait-ultra-short:hidden nano-short:hidden">
              Use this calculator to estimate the emissions associated with your travel and accommodation for the {eventName}.
            </p>
          </div>

          <div className="mt-[var(--f-intro-meta-mt)] flex flex-wrap items-center gap-x-[calc(8px_+_8_*_var(--wpx))] gap-y-[calc(2px_+_6_*_var(--hpx))] micro-widget:mt-[3px] micro-widget:justify-center micro-widget:gap-x-[6px] micro-widget:gap-y-[1px]">
            <div className="flex items-center gap-[calc(4px_+_3_*_var(--tpx))] micro-widget:gap-[3px]">
              <Image src="/figma/calendar.svg" alt="" width={16} height={16} unoptimized className="size-[var(--f-intro-meta-icon)] shrink-0 micro-widget:size-[8px] micro-widget:brightness-0 micro-widget:opacity-70" />
              <span className="whitespace-nowrap text-[length:var(--f-intro-meta-fs)] font-light leading-[var(--f-intro-meta-lh)] tracking-[0.36px] text-[#fdfdfd] micro-widget:text-[length:clamp(7px,4.8vw,9px)] micro-widget:leading-[1.2] micro-widget:tracking-normal micro-widget:text-[#564e50]">
                8-9 December 2026
              </span>
            </div>
            <div className="flex items-center gap-[calc(4px_+_3_*_var(--tpx))] nano-short:hidden landscape-ui:nano-short:flex micro-widget:flex micro-widget:gap-[3px]">
              <Image src="/figma/marker-pin-01.svg" alt="" width={16} height={16} unoptimized className="size-[var(--f-intro-meta-icon)] shrink-0 micro-widget:size-[8px] micro-widget:brightness-0 micro-widget:opacity-70" />
              <span className="whitespace-nowrap text-[length:var(--f-intro-meta-fs)] font-light leading-[var(--f-intro-meta-lh)] tracking-[0.36px] text-[#fdfdfd] micro-widget:text-[length:clamp(7px,4.8vw,9px)] micro-widget:leading-[1.2] micro-widget:tracking-normal micro-widget:text-[#564e50]">
                Sheraton Hotel, Jakarta
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="custom-scrollbar relative z-10 -mt-[calc(10px_+_18_*_var(--tpx))] flex min-h-0 flex-1 flex-col overflow-y-auto landscape-ui:mt-0 landscape-ui:px-[calc(12px_+_36_*_var(--wpx))] landscape-ui:py-[calc(5px_+_19_*_var(--hpx))] portrait-ultra-short:mt-0 portrait-ultra-short:justify-center portrait-ultra-short:overflow-hidden portrait-ultra-short:px-[var(--f-shell-px)] portrait-ultra-short:py-[calc(4px_+_4_*_var(--hpx))] nano-short:mt-0 nano-short:justify-center nano-short:overflow-hidden nano-short:px-[10px] nano-short:py-[6px] micro-widget:mt-0 micro-widget:w-full micro-widget:flex-none micro-widget:bg-transparent micro-widget:p-0">
        <div className="flex flex-1 flex-col landscape-ui:mx-auto landscape-ui:my-auto landscape-ui:w-full landscape-ui:max-w-[440px] landscape-ui:flex-initial landscape-ui:gap-[calc(4px_+_16_*_var(--hpx))] portrait-ultra-short:flex-initial portrait-ultra-short:justify-center portrait-ultra-short:gap-[8px] nano-short:my-auto nano-short:flex-initial nano-short:justify-center nano-short:gap-[5px] micro-widget:m-0 micro-widget:w-full micro-widget:flex-none micro-widget:gap-0">
          <div className={`relative z-10 mx-auto flex w-full max-w-[640px] flex-col px-[var(--f-shell-px)] pt-[calc(2px_+_6_*_var(--tpx))] landscape-ui:static landscape-ui:mx-0 landscape-ui:max-w-none landscape-ui:p-0 portrait-ultra-short:hidden nano-short:hidden micro-widget:hidden ${returning ? "card-collapse-enter" : ""}`}>
            <div className="flex flex-col gap-[var(--f-intro-card-gap)] rounded-[var(--f-intro-card-r)] bg-[#fdfdfd] p-[var(--f-intro-card-p)] shadow-[0px_4px_20px_0px_rgba(0,0,0,0.08)] landscape-ui:border landscape-ui:border-[#e0e0e0] landscape-ui:shadow-[0px_4px_20px_0px_rgba(0,0,0,0.05)]">
              <h2 className="text-[length:var(--f-intro-card-h2)] font-medium leading-[var(--f-intro-card-h2-lh)] text-[#403b3c]">
                Please Have the Following Details Ready
              </h2>
              <ul className="flex flex-col gap-[calc(2px_+_8_*_var(--tpx))]">
                {READY_ITEMS.map((item) => (
                  <li key={item.label} className="flex items-center gap-[calc(7px_+_5_*_var(--wpx))]">
                    <span className="flex size-[var(--f-intro-icon-box)] shrink-0 items-center justify-center rounded-[calc(5px_+_3_*_var(--tpx))] bg-[#eaf6fd] p-[calc(3px_+_5_*_var(--tpx))]" aria-hidden>
                      <Image src={item.icon} alt="" width={16} height={16} unoptimized className="size-[var(--f-intro-icon-svg)]" />
                    </span>
                    <span className="text-[length:var(--f-intro-item-fs)] font-light leading-[var(--f-intro-item-lh)] tracking-[0.14px] text-[#403b3c]">
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div
            aria-label="Details to prepare"
            className="hidden flex-wrap items-center justify-center gap-[calc(4px_+_2_*_var(--wpx))] portrait-ultra-short:flex nano-short:hidden micro-widget:hidden"
          >
            {READY_ITEMS.map((item) => (
              <span
                key={item.shortLabel}
                title={item.label}
                className="inline-flex items-center gap-[calc(3px_+_2_*_var(--wpx))] rounded-full border border-[#d9f1f8] bg-[#eaf6fd] px-[calc(6px_+_4_*_var(--wpx))] py-[3px] text-[length:calc(9.5px_+_1.5_*_var(--wpx))] font-medium leading-[14px] text-[#0a3e6d]"
              >
                <Image src={item.icon} alt="" width={12} height={12} unoptimized className="size-[calc(10px_+_2_*_var(--wpx))] shrink-0" />
                <span>{item.shortLabel}</span>
              </span>
            ))}
          </div>

          <p className="hidden text-center text-[length:calc(9.5px_+_1.5_*_var(--wpx))] font-light leading-[13px] text-[#564e50] nano-short:block ultra-narrow:hidden micro-widget:hidden">
            Location · Flights · Hotel
          </p>

          <div className="@container sticky bottom-0 z-20 mt-auto border-t border-[#e0e0e0]/80 bg-[#fdfdfd] px-[var(--f-shell-px)] py-[var(--f-footer-py)] landscape-ui:static landscape-ui:mt-0 landscape-ui:border-t-0 landscape-ui:bg-transparent landscape-ui:p-0 portrait-ultra-short:static portrait-ultra-short:border-t-0 portrait-ultra-short:bg-transparent portrait-ultra-short:p-0 nano-short:static nano-short:border-t-0 nano-short:bg-transparent nano-short:p-0 micro-widget:bg-transparent micro-widget:p-0">
            <button
              type="button"
              onClick={onStart}
              className="mx-auto flex min-h-[var(--f-cta-h)] w-full max-w-[592px] cursor-pointer items-center justify-center gap-[calc(5px_+_3_*_var(--wpx))] whitespace-nowrap rounded-[var(--f-cta-r)] bg-[#0a3e6d] px-[calc(10px_+_6_*_var(--wpx))] py-[calc(4px_+_6_*_var(--tpx))] text-[length:min(var(--f-cta-fs),clamp(10px,5.4cqi,16px))] font-bold leading-[var(--f-cta-lh)] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 landscape-ui:max-w-none micro-widget:min-h-[26px] micro-widget:gap-[4px] micro-widget:rounded-[7px] micro-widget:px-[8px] micro-widget:py-[3px] micro-widget:text-[length:clamp(9px,6.8vw,11.5px)] micro-widget:leading-[1.2]"
            >
              <span className="whitespace-nowrap">Start Calculate</span>
              <Image src="/figma/circle-arrow-right.svg" alt="" width={20} height={20} unoptimized className="size-[var(--f-cta-icon)] shrink-0 micro-widget:size-[12px]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

