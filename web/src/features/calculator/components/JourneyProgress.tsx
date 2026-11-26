import Image from "next/image";
import type { Modes, TravelStep } from "../state";

export type JourneyNavStep = TravelStep;

interface Props {
  modes: Modes;
  active: TravelStep;
  completed: ReadonlySet<TravelStep>;
  onNavigate: (step: JourneyNavStep) => void;
  onBack?: () => void;
}

const TRAVEL_ITEMS: ReadonlyArray<{ key: TravelStep; label: string; icon: string }> = [
  { key: "ground", label: "Land Travel", icon: "/figma/car-24.svg" },
  { key: "flight", label: "Air Travel", icon: "/figma/plane-24.svg" },
  { key: "hotel", label: "Hotel Stays", icon: "/figma/bed-24.svg" },
];

export function JourneyProgress({ modes, active, completed, onNavigate, onBack }: Props) {
  return (
    <div className="shrink-0 border-b border-[#e0e0e0] bg-[#fdfdfd] pt-[18px] portrait-compact:pt-[14px] landscape-ui:px-[36px] landscape-ui:pt-0">
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-[16px] portrait-compact:gap-[12px] landscape-ui:flex-row landscape-ui:items-center landscape-ui:justify-between landscape-ui:gap-[16px]">
        <div className="relative flex h-[28px] w-full items-center justify-center px-[24px] landscape-ui:h-auto landscape-ui:w-auto landscape-ui:justify-start landscape-ui:gap-[8px] landscape-ui:px-0">
          {onBack && (
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="absolute left-[16px] inline-flex size-[32px] cursor-pointer items-center justify-center rounded-[8px] outline-none transition hover:bg-[#eaf6fd]/70 focus-visible:ring-2 focus-visible:ring-navy/30 landscape-ui:static landscape-ui:-ml-[8px] landscape-ui:shrink-0"
            >
              <Image src="/figma/arrow-left.svg" alt="" width={16} height={16} unoptimized className="size-[16px]" />
            </button>
          )}
          <p className="text-center text-[16px] font-medium leading-[24px] text-[#403b3c] landscape-ui:whitespace-nowrap landscape-ui:text-left">
            Calculate Emissions
          </p>
        </div>

        <nav aria-label="Calculator progress" className="px-[24px] landscape-ui:px-0">
          <ol className="mx-auto flex w-full max-w-[320px] items-center justify-between landscape-ui:mx-0 landscape-ui:w-auto landscape-ui:max-w-none landscape-ui:gap-[8px] landscape-ui:lg:gap-[16px]">
            {TRAVEL_ITEMS.map((item) => {
              const current = item.key === active;
              const enabled = modes[item.key] || current;
              const complete = completed.has(item.key);
              const statusId = `journey-${item.key}-status`;
              return (
                <li key={item.key} className="shrink-0">
                  <button
                    type="button"
                    aria-label={item.label}
                    aria-current={current ? "step" : undefined}
                    aria-describedby={complete ? statusId : undefined}
                    onClick={() => onNavigate(item.key)}
                    className="group relative flex h-[72px] w-[76px] cursor-pointer flex-col items-center outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/30 portrait-compact:h-[68px] landscape-ui:h-[58px] landscape-ui:w-auto landscape-ui:flex-row landscape-ui:px-[8px] landscape-short:h-[48px]"
                  >
                    <span className="flex flex-col items-center landscape-ui:flex-row landscape-ui:gap-[8px]">
                      <span
                        className={`relative flex size-[46px] items-center justify-center rounded-full p-[8px] transition-colors portrait-compact:size-[42px] landscape-ui:size-[34px] landscape-ui:p-[6px] landscape-short:size-[30px] ${
                          current
                            ? "bg-[#eaf6fd] ring-1 ring-[#0a3e6d]/20"
                            : enabled
                              ? "bg-[#eaf6fd] group-hover:bg-[#d9f1f8]"
                              : "bg-[#eaf6fd]/50 group-hover:bg-[#eaf6fd]/80"
                        }`}
                      >
                        <Image
                          src={item.icon}
                          alt=""
                          width={24}
                          height={24}
                          unoptimized
                          className={`size-[22px] portrait-compact:size-[20px] landscape-ui:size-[18px] landscape-short:size-[16px] ${enabled ? "opacity-100" : "opacity-50"}`}
                        />
                        {complete && (
                          <span aria-hidden className="absolute -right-0.5 -top-0.5 grid size-[16px] place-items-center rounded-full bg-[#51B9A6] text-white ring-2 ring-[#fdfdfd] landscape-ui:-right-1 landscape-ui:-top-1 landscape-ui:size-[14px] landscape-short:size-[13px]">
                            <svg aria-hidden width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="m2.5 6 2.1 2.1L9.5 3.5" />
                            </svg>
                          </span>
                        )}
                        {!enabled && (
                          <span aria-hidden className="absolute -right-0.5 -top-0.5 size-[16px] landscape-ui:-right-1 landscape-ui:-top-1 landscape-ui:size-[14px] landscape-short:size-[13px]">
                            <Image src="/figma/badge-plus.svg" alt="" width={16} height={16} unoptimized className="size-full" />
                          </span>
                        )}
                      </span>
                      <span
                        className={`mt-[5px] whitespace-nowrap text-center text-[11px] leading-[15px] tracking-[0.2px] transition-colors landscape-ui:mt-0 landscape-ui:text-[12px] landscape-ui:leading-[16px] ${
                          current
                            ? "font-medium text-[#0a3e6d]"
                            : enabled
                              ? "font-normal text-[#403b3c] group-hover:text-[#0a3e6d]"
                              : "font-normal text-[#403b3c] opacity-55 group-hover:opacity-80"
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {complete && <span id={statusId} className="sr-only">Completed</span>}
                    {current && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-[#0a3e6d]" />}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}

