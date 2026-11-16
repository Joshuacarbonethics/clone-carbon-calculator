import Image from "next/image";

const READY_ITEMS = [
  { icon: "/figma/marker-pin-04.svg", label: "Where you travelled from" },
  { icon: "/figma/plane-16.svg", label: "Your airports, if you flew" },
  { icon: "/figma/building-01.svg", label: "Your hotel and number of nights" },
];

export function Intro({ event, onStart }: { event: string; onStart: () => void }) {
  const eventName = event || "Carbon Digital Conference 2026";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F5F5F5]">
      <header className="flex shrink-0 flex-col bg-[#0a3e6d] text-[#fdfdfd]">
        <div className="flex items-center px-[24px] pb-[24px] pt-[32px]">
          <div className="flex items-center gap-2.5">
            <Image
              src="/Logo_Horizontal_White.png"
              alt="CarbonEthics"
              width={122}
              height={38}
              priority
              unoptimized
              className="h-auto w-[122px]"
            />
            <span aria-hidden className="h-6 w-px bg-white/45" />
            <span className="max-w-[57px] text-[10px] font-medium leading-[12px] tracking-[0.3px] text-[#fdfdfd]">
              Carbon Calculator
            </span>
          </div>
        </div>

        <div className="relative min-h-[252px] overflow-hidden px-[24px] pb-[56px] pt-[16px]">
          <Image
            src="/figma/logo-icon-white.png"
            alt=""
            width={287}
            height={287}
            unoptimized
            className="pointer-events-none absolute left-[229px] top-[26px] size-[287px] max-w-none object-cover opacity-10"
          />
          <div className="relative z-10 flex flex-col gap-[12px]">
            <h1
              className="text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#fdfdfd]"
              tabIndex={-1}
            >
              {eventName} Carbon Footprint Calculator
            </h1>
            <p className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#fdfdfd]">
              Use this calculator to estimate the emissions associated with your travel and accommodation for the {eventName}.
            </p>
          </div>

          <div className="relative z-10 mt-[28px] flex flex-wrap items-center gap-[16px]">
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

      <div className="relative z-10 mx-[24px] -mt-[20px] flex flex-col rounded-[20px] bg-[#eaf6fd]">
        <div className="flex flex-col gap-[16px] rounded-[20px] bg-[#fdfdfd] p-[24px]">
          <h2 className="text-[18px] font-medium leading-[28px] text-[#403b3c]">Have this data ready</h2>
          <ul className="flex flex-col gap-[8px]">
            {READY_ITEMS.map((item) => (
              <li key={item.label} className="flex items-center gap-[12px]">
                <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[8px] bg-[#eaf6fd] p-[8px]" aria-hidden>
                  <Image src={item.icon} alt="" width={16} height={16} unoptimized className="size-[16px]" />
                </span>
                <span className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#403b3c]">
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-[12px] rounded-b-[20px] bg-[#eaf6fd] px-[24px] py-[16px]">
          <Image src="/figma/info-rounded.svg" alt="" width={16} height={16} unoptimized className="mt-0.5 size-[16px] shrink-0" />
          <p className="text-[12px] font-normal leading-[16px] tracking-[0.36px] text-[#0a3e6d]">
            <span className="font-medium">We assume round trip travel</span>. Just tell us where you came from, and we’ll count the journey there and back.
          </p>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 mt-auto bg-[#F5F5F5] px-[24px] pb-[23px] pt-[20px]">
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
  );
}

