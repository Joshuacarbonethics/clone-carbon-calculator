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
    <div className="shrink-0 border-b border-[#e0e0e0] bg-[#fdfdfd] pt-[24px] landscape-ui:px-[36px] landscape-ui:pt-0">
      <div className="mx-auto flex w-full max-w-[880px] flex-col gap-[32px] landscape-ui:flex-row landscape-ui:items-center landscape-ui:justify-between landscape-ui:gap-[16px]">
        <div className="relative flex h-[24px] w-full items-center justify-center px-[24px] landscape-ui:h-auto landscape-ui:w-auto landscape-ui:justify-start landscape-ui:gap-[12px] landscape-ui:px-0">
          {onBack && (
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="absolute left-[24px] inline-flex size-[16px] cursor-pointer items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-navy/30 landscape-ui:static landscape-ui:shrink-0"
            >
              <Image src="/figma/arrow-left.svg" alt="" width={16} height={16} unoptimized className="size-[16px]" />
            </button>
          )}
          <p className="text-center text-[16px] font-medium leading-[24px] text-[#403b3c] landscape-ui:whitespace-nowrap landscape-ui:text-left">
            Calculate Emissions
          </p>
        </div>

        <nav aria-label="Calculator progress" className="px-[24px] landscape-ui:px-0">
          <ol className="mx-auto flex w-full max-w-[320px] items-center justify-between landscape-ui:mx-0 landscape-ui:w-auto landscape-ui:max-w-none landscape-ui:gap-[6px] landscape-ui:lg:gap-[16px]">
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
                    className="relative flex h-[80px] w-[64px] cursor-pointer flex-col items-center outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/30 landscape-ui:h-[58px] landscape-short:h-[48px] landscape-ui:w-auto landscape-ui:flex-row landscape-ui:gap-[8px] landscape-ui:px-[6px]"
                  >
                    <span className="flex flex-col items-center landscape-ui:flex-row landscape-ui:gap-[8px]">
                      <span
                        className={`relative flex size-[52px] items-center justify-center rounded-full p-[8px] landscape-ui:size-[34px] landscape-ui:p-[6px] landscape-short:size-[30px] ${
                          enabled ? "bg-[#eaf6fd]" : "bg-[#eaf6fd]/50"
                        }`}
                      >
                        <Image
                          src={item.icon}
                          alt=""
                          width={24}
                          height={24}
                          unoptimized
                          className={`size-[24px] landscape-ui:size-[18px] landscape-short:size-[16px] ${enabled ? "opacity-100" : "opacity-50"}`}
                        />
                        {complete && (
                          <span aria-hidden className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-[#51B9A6] text-white">
                            <svg aria-hidden width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="m2.5 6 2.1 2.1L9.5 3.5" />
                            </svg>
                          </span>
                        )}
                        {!enabled && (
                          <span aria-hidden className="absolute -right-0.5 -top-0.5 size-[16px]">
                            <Image src="/figma/badge-plus.svg" alt="" width={16} height={16} unoptimized className="size-[16px]" />
                          </span>
                        )}
                      </span>
                      <span
                        className={`mt-[5px] whitespace-nowrap text-center text-[10px] font-light leading-[16px] tracking-[0.3px] text-[#403b3c] landscape-ui:mt-0 landscape-ui:text-[12px] landscape-ui:font-medium landscape-ui:tracking-[0.2px] ${
                          enabled ? "opacity-100" : "opacity-50"
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {complete && <span id={statusId} className="sr-only">Completed</span>}
                    {current && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0a3e6d]" />}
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

