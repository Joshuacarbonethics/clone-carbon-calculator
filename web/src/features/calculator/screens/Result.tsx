"use client";

import Image from "next/image";
import { useMemo, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { allFunFactSentences, equivalences } from "@/src/lib/funfacts";
import type { Result as R } from "../state";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

const ACTIVITY_META: { label: string; icon: ReactNode }[] = [
  {
    label: "Smartphone",
    icon: <Image src="/figma/battery-filled.svg" alt="" width={20} height={20} unoptimized className="size-[20px]" />,
  },
  {
    label: "LED Light",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="size-[20px] text-[#baa16b]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.5 14.5C14.6 15.2 14 16.2 14 17h-4c0-.8-.6-1.8-1.5-2.5Z" />
      </svg>
    ),
  },
  {
    label: "Laptop",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="size-[20px] text-[#baa16b]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="5" y="4" width="14" height="11" rx="1.5" />
        <path d="M3 18h18l-1 2H4l-1-2Z" />
      </svg>
    ),
  },
  {
    label: "Air Conditioner",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="size-[20px] text-[#baa16b]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <rect x="3" y="4" width="18" height="8" rx="2" />
        <path d="M7 9h10M8 15c0 1.3 1 2 2 2M12 15c0 2 1 3 2.5 3M16 15c0 1.2.8 2 1.8 2" />
      </svg>
    ),
  },
];

function renderHighlightedSentence(sentence: string) {
  const match = sentence.match(/^(.*?\bapproximately\s+)([\d,]+)(\s+.*)$/i);
  if (!match) return sentence;
  return (
    <>
      {match[1]}
      <span className="text-[18px] font-medium leading-[28px] text-[#0a3e6d]">{match[2]}</span>
      {match[3]}
    </>
  );
}

export function Result({ result, showFlight, onRestart }: { result: R; showFlight: boolean; onRestart: () => void }) {
  const comparisonSentences = useMemo(
    () => allFunFactSentences(equivalences(result.totalKg)).slice(1),
    [result.totalKg],
  );
  const equivalent = useMemo(() => equivalences(result.totalKg), [result.totalKg]);
  const [slide, setSlide] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const touchGesture = useRef<{ x: number; y: number; locked: "x" | "y" | null } | null>(null);

  const allSeries = [
    { key: "ground", label: "Land Travel", kg: result.groundKg, color: "#0A3E6D" },
    { key: "flight", label: "Air Travel", kg: result.flightKg, color: "#0A8EED" },
    { key: "hotel", label: "Hotel Stays", kg: result.hotelKg, color: "#B9DFFE" },
  ];
  const nonZeroParts = allSeries.filter((part) => part.kg > 0);
  const breakdownTotal = nonZeroParts.reduce((sum, part) => sum + part.kg, 0);
  let stop = 0;
  const donutStops = nonZeroParts.flatMap((part) => {
    const start = stop;
    stop += (part.kg / breakdownTotal) * 100;
    return [`${part.color} ${start}%`, `${part.color} ${stop}%`];
  });
  const donutBackground = donutStops.length > 0 ? `conic-gradient(${donutStops.join(", ")})` : "#EAF6FD";
  const treeLabel = `${equivalent.mangroveTrees} ${equivalent.mangroveTrees === 1 ? "mangrove" : "mangroves"}`;

  function changeSlide(next: number) {
    setSlide((next + comparisonSentences.length) % comparisonSentences.length);
  }

  function handleTouchStart(event: TouchEvent<HTMLElement>) {
    const touch = event.touches[0];
    if (!touch) return;
    touchGesture.current = { x: touch.clientX, y: touch.clientY, locked: null };
  }

  function handleTouchMove(event: TouchEvent<HTMLElement>) {
    const gesture = touchGesture.current;
    const touch = event.touches[0];
    if (!gesture || !touch) return;
    const dx = touch.clientX - gesture.x;
    const dy = touch.clientY - gesture.y;
    if (!gesture.locked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      gesture.locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (gesture.locked === "x") {
      setDragOffset(Math.max(-120, Math.min(120, dx)));
    }
  }

  function handleTouchEnd() {
    const gesture = touchGesture.current;
    if (gesture?.locked === "x" && Math.abs(dragOffset) >= 36) {
      changeSlide(dragOffset < 0 ? slide + 1 : slide - 1);
    }
    touchGesture.current = null;
    setDragOffset(0);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#fdfdfd]">
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-[24px] pt-[24px] min-[390px]:pt-[28px] landscape-ui:px-[36px] landscape-ui:pt-[24px] landscape-short:pt-[16px]">
        <div className="mx-auto w-full max-w-[1040px]">
          <h1
            className="mb-[18px] text-[20px] font-medium leading-[28px] tracking-[-0.1px] text-[#2a2728] min-[390px]:mb-[22px] landscape-ui:mb-[20px] landscape-ui:text-[24px] landscape-ui:leading-[32px] landscape-ui:tracking-[-0.12px] landscape-short:mb-[14px]"
            tabIndex={-1}
          >
            Your total carbon footprint
          </h1>

          <div className="mb-[24px] grid grid-cols-1 gap-[24px] landscape-ui:mb-[24px] landscape-ui:grid-cols-12 landscape-ui:items-stretch landscape-ui:gap-[20px] landscape-short:mb-[18px]">
            <section className="flex flex-col justify-center gap-[8px] rounded-[20px] bg-[#0a3e6d] p-[20px] text-[#fdfdfd] min-[390px]:p-[24px] landscape-ui:col-span-5 landscape-ui:p-[24px] landscape-short:p-[18px]">
              <p className="text-[36px] font-normal leading-[44px] tracking-[-0.22px] text-[#fdfdfd] tabular-nums min-[390px]:text-[44px] min-[390px]:leading-[48px] landscape-ui:text-[36px] landscape-ui:leading-[44px] landscape-ui:lg:text-[44px] landscape-ui:lg:leading-[48px]">
                {fmt(result.totalKg)}{" "}
                <span className="whitespace-nowrap text-[18px] font-light leading-[28px] tracking-normal">kg CO₂e</span>
              </p>
              <p className="text-[12px] font-light leading-[18px] tracking-[0.24px] text-[#eaf6fd]/85">
                Your estimated carbon footprint from traveling to and attending the event.
              </p>
            </section>

            <section
              aria-label="Emissions breakdown"
              className="flex items-center gap-5 border-b border-[#e0e0e0] pb-[24px] min-[390px]:gap-[28px] min-[390px]:pb-[28px] landscape-ui:col-span-7 landscape-ui:gap-6 landscape-ui:rounded-[20px] landscape-ui:border landscape-ui:border-[#e0e0e0] landscape-ui:bg-[#fdfdfd] landscape-ui:p-[24px] landscape-ui:lg:gap-[32px] landscape-short:p-[18px]"
            >
              <div
                role="img"
                aria-label="Emissions breakdown chart"
                className="relative size-[84px] shrink-0 rounded-full landscape-ui:size-[80px] landscape-ui:lg:size-[104px]"
                style={{ background: donutBackground }}
              >
                <span className="absolute inset-[21px] rounded-full bg-[#fdfdfd] landscape-ui:inset-[20px] landscape-ui:lg:inset-[26px]" />
              </div>
              <ul className="flex min-w-0 flex-1 flex-col justify-between gap-[8px] landscape-ui:gap-0 landscape-ui:divide-y landscape-ui:divide-[#f0f0f0]">
                {allSeries.map((part) => (
                  <li
                    key={part.key}
                    className="flex items-center justify-between gap-2 landscape-ui:py-[8px] landscape-ui:first:pt-0 landscape-ui:last:pb-0"
                  >
                    <span className="flex min-w-0 items-center gap-[8px]">
                      <span aria-hidden className="size-[12px] shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
                      <span className="text-[14px] font-normal leading-[22px] tracking-[0.14px] text-[#403b3c]">
                        {part.label}
                      </span>
                    </span>
                    <strong className="whitespace-nowrap text-[14px] font-medium leading-[22px] text-[#2a2728] tabular-nums">
                      {fmt(part.kg)} kg CO₂e
                    </strong>
                  </li>
                ))}
                {nonZeroParts.length === 0 && <li className="sr-only">No emissions recorded</li>}
              </ul>
            </section>
          </div>

          <div className="mb-[24px] grid grid-cols-1 gap-[24px] landscape-ui:grid-cols-2 landscape-ui:items-stretch landscape-ui:gap-[20px]">
            <section className="flex flex-col justify-center gap-[14px] rounded-[20px] border border-[#c8f0eb] bg-[#e5fcfa] p-[20px] min-[390px]:p-[24px] landscape-ui:justify-start landscape-ui:p-[24px] landscape-short:p-[18px]">
              <div className="flex items-center gap-[12px]">
                <span className="flex size-[36px] shrink-0 items-center justify-center rounded-[8px] bg-[#3f8074] p-[8px]">
                  <Image src="/figma/plant-pot.svg" alt="" width={18} height={18} unoptimized className="size-[18px]" />
                </span>
                <span className="text-[12px] font-medium uppercase leading-[16px] tracking-[0.36px] text-[#403b3c]">
                  DID YOU KNOW?
                </span>
              </div>
              <p className="text-[14px] font-light leading-[22px] tracking-[0.14px] text-[#2a2728] landscape-ui:text-[15px] landscape-ui:leading-[24px]">
                Your carbon footprint is equivalent to the amount of CO₂ that approximately{" "}
                <strong className="text-[18px] font-medium leading-[28px] text-[#0a3e6d] tabular-nums">
                  {equivalent.mangroveTrees}
                </strong>{" "}
                {equivalent.mangroveTrees === 1 ? "mangrove" : "mangroves"} can sequester over 20 years.
              </p>
            </section>

            <section
              aria-label="Daily Activities Comparison"
              className="flex flex-col items-center gap-[16px] min-[390px]:gap-[20px] landscape-ui:items-stretch landscape-ui:justify-between landscape-ui:gap-[12px] landscape-ui:rounded-[20px] landscape-ui:border landscape-ui:border-[#e0e0e0] landscape-ui:bg-[#fdfdfd] landscape-ui:p-[24px] landscape-short:p-[18px]"
            >
              <h2 className="w-full text-left text-[16px] font-medium leading-[24px] text-[#403b3c] landscape-ui:text-[15px] landscape-ui:leading-[22px]">
                Daily Activities Comparison
              </h2>
              <article
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onTouchCancel={handleTouchEnd}
                className="flex w-full flex-1 flex-col overflow-hidden rounded-[20px] border border-[#e0e0e0] bg-[#fdfdfd] p-[20px] min-[390px]:p-[24px] landscape-ui:rounded-none landscape-ui:border-0 landscape-ui:bg-transparent landscape-ui:p-0"
              >
                <div className="overflow-hidden">
                  <div
                    data-testid="comparison-track"
                    style={{
                      transform:
                        dragOffset === 0
                          ? `translate3d(-${slide * 100}%, 0, 0)`
                          : `translate3d(calc(-${slide * 100}% + ${dragOffset}px), 0, 0)`,
                    }}
                    className={`flex will-change-transform motion-reduce:transition-none ${
                      dragOffset === 0 ? "transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]" : ""
                    }`}
                  >
                    {comparisonSentences.map((sentence, index) => {
                      const meta = ACTIVITY_META[index];
                      const active = index === slide;
                      return (
                        <div
                          key={meta.label}
                          aria-hidden={!active}
                          className={`flex w-full shrink-0 flex-col gap-[12px] transition-opacity duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                            active ? "opacity-100" : "opacity-35"
                          }`}
                        >
                          <div className="flex items-center gap-[12px]">
                            <span className="flex size-[36px] shrink-0 items-center justify-center rounded-[8px] bg-[#fdf8e5] p-[8px]">
                              {meta.icon}
                            </span>
                            <p className="text-[12px] font-medium uppercase leading-[16px] tracking-[0.36px] text-[#7d7983]">
                              {meta.label}
                            </p>
                          </div>
                          <p
                            role={active ? "status" : undefined}
                            aria-live={active ? "polite" : undefined}
                            aria-atomic={active ? "true" : undefined}
                            className="text-[14px] font-light leading-[22px] tracking-[0.14px] text-[#2a2728] landscape-ui:text-[15px] landscape-ui:leading-[24px]"
                          >
                            {renderHighlightedSentence(sentence)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </article>
              <div
                role="group"
                aria-label="Comparison pages"
                className="flex items-center justify-center gap-4 min-[390px]:gap-[28px] landscape-ui:border-t landscape-ui:border-[#f0f0f0] landscape-ui:pt-[12px]"
              >
                <button
                  type="button"
                  aria-label="Previous comparison"
                  onClick={() => changeSlide(slide - 1)}
                  className="flex size-[32px] cursor-pointer items-center justify-center rounded-full outline-none transition hover:bg-[#eaf6fd] active:scale-95 focus-visible:ring-2 focus-visible:ring-navy/30"
                >
                  <Image src="/figma/chevron-left.svg" alt="" width={22} height={22} unoptimized className="size-[22px]" />
                </button>
                <div className="flex items-center gap-[4px]">
                  {comparisonSentences.map((sentence, index) => (
                    <button
                      key={sentence}
                      type="button"
                      aria-label={`Go to comparison ${index + 1}`}
                      aria-current={index === slide ? "true" : undefined}
                      onClick={() => changeSlide(index)}
                      className="flex h-6 cursor-pointer items-center justify-center rounded-full px-1.5 outline-none transition hover:bg-[#eaf6fd]/70 focus-visible:ring-2 focus-visible:ring-navy/30"
                    >
                      <span
                        aria-hidden
                        className={`block h-[8px] rounded-[8px] transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          index === slide ? "w-[40px] bg-[#0a3e6d]" : "w-[8px] bg-[#d8d8d8]"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Next comparison"
                  onClick={() => changeSlide(slide + 1)}
                  className="flex size-[32px] cursor-pointer items-center justify-center rounded-full outline-none transition hover:bg-[#eaf6fd] active:scale-95 focus-visible:ring-2 focus-visible:ring-navy/30"
                >
                  <Image src="/figma/chevron-right.svg" alt="" width={22} height={22} unoptimized className="size-[22px]" />
                </button>
              </div>
            </section>
          </div>
        </div>

        <section className="-mx-[24px] bg-[#eaf6fd] px-[24px] py-[28px] min-[390px]:py-[32px] landscape-ui:-mx-[36px] landscape-ui:px-[36px] landscape-ui:py-[28px]">
          <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-[20px] text-center landscape-ui:grid-cols-12 landscape-ui:items-center landscape-ui:gap-x-[32px] landscape-ui:gap-y-[16px] landscape-ui:text-left">
            <p className="text-[18px] font-light leading-[28px] tracking-[0.14px] text-[#2a2728] landscape-ui:col-span-5 landscape-ui:self-end">
              You can absorb your{" "}
              <strong className="font-medium text-[#0a3e6d] tabular-nums">{fmt(result.totalKg)} kg CO₂e</strong> footprint by adopting{" "}
              <strong className="font-medium text-[#0a3e6d] tabular-nums">{treeLabel}</strong>. Absorb now by purchasing our Blue Carbon Package
            </p>

            <article className="flex flex-col gap-[20px] rounded-[20px] border border-[#e0e0e0] bg-[#fdfdfd] px-[22px] py-[24px] text-left min-[390px]:px-[24px] min-[390px]:py-[28px] landscape-ui:col-span-7 landscape-ui:row-span-2 landscape-ui:px-[28px] landscape-ui:py-[28px]">
              <div className="flex flex-col gap-[8px]">
                <h2 className="text-[22px] font-normal leading-[30px] tracking-[-0.12px] text-[#2a2728] min-[390px]:text-[24px] min-[390px]:leading-[32px]">
                  Blue Carbon Package
                </h2>
                <p className="text-[20px] font-medium leading-[28px] text-[#0a3e6d] tabular-nums">
                  Rp125.000 <span className="text-[18px] font-light text-[#949494]">/</span>{" "}
                  <span className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#727272]">1 package</span>
                </p>
                <div className="mt-[2px] flex items-center gap-[8px]">
                  <span
                    aria-hidden
                    className="inline-block h-[28px] w-[25.6px] shrink-0 bg-[#0a3e6d] [mask-image:url('/figma/co2-absorb-mask.png')] [mask-repeat:no-repeat] [mask-size:25.6px_28px]"
                  />
                  <span className="text-[12px] font-normal leading-[16px] tracking-[0.24px] text-[#0a3e6d]">
                    Absorb up to 110 kg CO₂e
                  </span>
                </div>
              </div>

              <ul className="flex flex-col gap-[12px] border-t border-[#f0f0f0] pt-[18px] text-[13px] font-light leading-[19px] tracking-[0.14px] text-[#2a2728]">
                <li className="flex items-start gap-[12px]">
                  <Image src="/figma/check-turquoise.svg" alt="" width={12} height={12} unoptimized className="mt-[3px] size-[12px] shrink-0" />
                  <span>1 mangrove seedling</span>
                </li>
                <li className="flex items-start gap-[12px]">
                  <Image src="/figma/check-turquoise.svg" alt="" width={12} height={12} unoptimized className="mt-[3px] size-[12px] shrink-0" />
                  <span>Seagrass research with the Ministry of Marine Affairs and Fisheries</span>
                </li>
                <li className="flex items-start gap-[12px]">
                  <Image src="/figma/check-turquoise.svg" alt="" width={12} height={12} unoptimized className="mt-[3px] size-[12px] shrink-0" />
                  <span>Supporting local communities</span>
                </li>
              </ul>
            </article>

            <div className="flex flex-col gap-[14px] landscape-ui:col-span-5 landscape-ui:self-start">
              <ul className="mt-1 list-disc space-y-1 pl-4 text-left text-[11px] leading-[16px] text-[#564e50] landscape-ui:mt-0">
                {showFlight && <li>Flight emissions include non-CO₂ effects (radiative forcing).</li>}
                <li>Factors: UK Government 2026, NZ Ministry for the Environment 2026, Greenview 2026.</li>
              </ul>
            </div>
          </div>

          <div className="mx-auto mt-[24px] flex w-full max-w-[1040px] justify-center">
            <button
              type="button"
              onClick={onRestart}
              className="group inline-flex cursor-pointer items-center gap-[8px] rounded-[6px] border-0 bg-transparent px-2 py-1 text-[14px] font-medium leading-[20px] text-[#0a3e6d] transition hover:text-[#123f69] hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="size-[16px] shrink-0 transition-transform duration-300 group-hover:rotate-180"
              >
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
              <span>Start over</span>
            </button>
          </div>
        </section>
      </div>

      <aside
        aria-label="Absorption action"
        className="sticky bottom-0 z-10 shrink-0 border-t border-[#e0e0e0] bg-[#fdfdfd] px-[24px] pb-[18px] pt-[16px] min-[390px]:pb-[22px] min-[390px]:pt-[18px] landscape-ui:px-[36px] landscape-ui:py-[14px] landscape-short:py-[10px]"
      >
        <div className="mx-auto flex w-full max-w-[1040px] items-center justify-end">
          <a
            href="https://www.carbonethics.co/blue-carbon-package"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-h-[42px] items-center justify-center gap-[8px] rounded-[12px] bg-[#0a3e6d] px-[20px] py-[8px] text-[16px] font-bold leading-[24px] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
          >
            <span>Absorb Now</span>
            <Image
              src="/figma/circle-arrow-right.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px] shrink-0 transition-transform group-hover:translate-x-0.5"
            />
          </a>
        </div>
      </aside>
    </div>
  );
}

