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
    <div className="shrink-0 border-b border-[#e0e0e0] bg-[#fdfdfd] pt-[calc(18_*_var(--hpx))] landscape-ui:px-[var(--f-shell-px)] landscape-ui:pt-0 ultra-short:px-[var(--f-shell-px)] ultra-short:pt-0">
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-[calc(4px_+_12_*_var(--hpx))] landscape-ui:flex-row landscape-ui:items-center landscape-ui:justify-between landscape-ui:gap-[calc(6px_+_10_*_var(--wpx))] ultra-short:flex-row ultra-short:items-center ultra-short:justify-between ultra-short:gap-[6px] micro-widget:gap-[2px]">
        <div className="relative flex h-[calc(22px_+_6_*_var(--hpx))] w-full items-center justify-center px-[var(--f-shell-px)] landscape-ui:h-auto landscape-ui:w-auto landscape-ui:justify-start landscape-ui:gap-[8px] landscape-ui:px-0 ultra-short:h-auto ultra-short:w-auto ultra-short:justify-start ultra-short:gap-[4px] ultra-short:px-0">
          {onBack && (
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="absolute left-[calc(6px_+_10_*_var(--wpx))] inline-flex size-[var(--f-back-btn)] cursor-pointer items-center justify-center rounded-[8px] outline-none transition hover:bg-[#eaf6fd]/70 focus-visible:ring-2 focus-visible:ring-navy/30 landscape-ui:static landscape-ui:-ml-[calc(4px_+_4_*_var(--wpx))] landscape-ui:shrink-0 ultra-short:static ultra-short:-ml-[4px] micro-widget:ml-0"
            >
              <Image src="/figma/arrow-left.svg" alt="" width={16} height={16} unoptimized className="size-[var(--f-back-icon)]" />
            </button>
          )}
          <p className="text-center text-[length:var(--f-jp-title)] font-medium leading-[1.4] text-[#403b3c] landscape-ui:whitespace-nowrap landscape-ui:text-left ultra-short:hidden">
            Calculate Emissions
          </p>
        </div>

        <nav aria-label="Calculator progress" className="px-[var(--f-shell-px)] landscape-ui:px-0 ultra-short:px-0">
          <ol className="mx-auto flex w-full max-w-[320px] items-center justify-between landscape-ui:mx-0 landscape-ui:w-auto landscape-ui:max-w-none landscape-ui:gap-[calc(4px_+_12_*_var(--wpx))] ultra-short:mx-0 ultra-short:w-auto ultra-short:max-w-none ultra-short:gap-[4px] micro-widget:gap-[2px]">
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
                    className="group relative flex h-[var(--f-jp-h)] w-[calc(62px_+_14_*_var(--wpx))] cursor-pointer flex-col items-center outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/30 landscape-ui:w-auto landscape-ui:flex-row landscape-ui:px-[calc(5px_+_3_*_var(--wpx))] ultra-short:h-[var(--f-jp-h)] ultra-short:w-auto ultra-short:flex-row ultra-short:px-[5px] micro-widget:px-[2px]"
                  >
                    <span className="flex flex-col items-center landscape-ui:flex-row landscape-ui:gap-[calc(4px_+_4_*_var(--wpx))] ultra-short:flex-row ultra-short:gap-[4px] micro-widget:gap-[3px]">
                      <span
                        className={`relative flex size-[var(--f-jp-circle)] items-center justify-center rounded-full p-[calc(3px_+_5_*_var(--tpx))] transition-colors ${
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
                          className={`size-[var(--f-jp-icon)] ${enabled ? "opacity-100" : "opacity-50"}`}
                        />
                        {complete && (
                          <span aria-hidden className="absolute -right-0.5 -top-0.5 grid size-[var(--f-jp-badge)] place-items-center rounded-full bg-[#51B9A6] text-white ring-2 ring-[#fdfdfd] landscape-ui:-right-1 landscape-ui:-top-1">
                            <svg aria-hidden width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="size-[62%]">
                              <path d="m2.5 6 2.1 2.1L9.5 3.5" />
                            </svg>
                          </span>
                        )}
                        {!enabled && (
                          <span aria-hidden className="absolute -right-0.5 -top-0.5 size-[var(--f-jp-badge)] landscape-ui:-right-1 landscape-ui:-top-1">
                            <Image src="/figma/badge-plus.svg" alt="" width={16} height={16} unoptimized className="size-full" />
                          </span>
                        )}
                      </span>
                      <span
                        className={`mt-[calc(2px_+_3_*_var(--hpx))] whitespace-nowrap text-center text-[length:var(--f-jp-label)] leading-[1.3] tracking-[0.2px] transition-colors landscape-ui:mt-0 ultra-short:mt-0 ${
                          current
                            ? "font-medium text-[#0a3e6d]"
                              : enabled
                                ? "font-normal text-[#403b3c] group-hover:text-[#0a3e6d] portrait-ultra-short:hidden micro-widget:hidden"
                                : "font-normal text-[#403b3c] opacity-55 group-hover:opacity-80 portrait-ultra-short:hidden micro-widget:hidden"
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

