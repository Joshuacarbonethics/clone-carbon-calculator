"use client";

import Image from "next/image";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { allFunFactSentences, equivalences } from "@/src/lib/funfacts";
import { ArrowButton } from "../components/ArrowButton";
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
  const absorbTargetRef = useRef<HTMLDivElement>(null);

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
  const activity = ACTIVITY_META[slide];

  function changeSlide(next: number) {
    setSlide((next + comparisonSentences.length) % comparisonSentences.length);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#fdfdfd]">
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-[24px] pt-[40px] landscape-ui:px-[36px] landscape-ui:pt-[24px] landscape-short:pt-[16px]">
        <div className="mx-auto w-full max-w-[880px]">
          <h1 className="mb-[24px] landscape-ui:mb-[20px] landscape-short:mb-[14px] text-[18px] font-medium leading-[28px] text-[#2a2728]" tabIndex={-1}>
            Your total carbon footprint
          </h1>

          <div className="mb-[32px] grid grid-cols-1 gap-[32px] landscape-ui:mb-[24px] landscape-ui:grid-cols-12 landscape-ui:items-stretch landscape-ui:gap-[20px]">
            <section className="flex flex-col justify-center gap-[8px] rounded-[20px] bg-[#0a3e6d] p-[24px] text-[#fdfdfd] landscape-ui:col-span-5">
              <p className="text-[36px] font-normal leading-[48px] tracking-[-0.22px] text-[#fdfdfd] min-[390px]:text-[44px] landscape-ui:text-[34px] landscape-ui:leading-[42px] landscape-ui:lg:text-[44px] landscape-ui:lg:leading-[48px]">
                {fmt(result.totalKg)}{" "}
                <span className="text-[18px] font-light leading-[28px] tracking-normal">kg CO₂e</span>
              </p>
              <p className="text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#e0e0e0]">
                Your estimated carbon footprint from traveling to and attending the event.
              </p>
            </section>

            <section
              aria-label="Emissions breakdown"
              className="flex items-center gap-5 border-b border-[#e0e0e0] pb-[32px] min-[400px]:gap-[40px] landscape-ui:col-span-7 landscape-ui:gap-5 landscape-ui:rounded-[20px] landscape-ui:border landscape-ui:border-[#e0e0e0] landscape-ui:bg-[#fdfdfd] landscape-ui:p-[24px] landscape-ui:lg:gap-[32px]"
            >
              <div
                role="img"
                aria-label="Emissions breakdown chart"
                className="relative size-[80px] shrink-0 rounded-full landscape-ui:size-[72px] landscape-ui:lg:size-[96px]"
                style={{ background: donutBackground }}
              >
                <span className="absolute inset-[20px] rounded-full bg-[#fdfdfd] landscape-ui:inset-[18px] landscape-ui:lg:inset-[24px]" />
              </div>
              <ul className="flex min-w-0 flex-1 flex-col justify-between gap-[7px]">
                {allSeries.map((part) => (
                  <li key={part.key} className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-[8px]">
                      <span aria-hidden className="size-[12px] shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
                      <span className="text-[14px] font-normal leading-[22px] tracking-[0.14px] text-[#403b3c]">
                        {part.label}
                      </span>
                    </span>
                    <strong className="whitespace-nowrap text-[14px] font-medium leading-[22px] text-[#403b3c]">
                      {fmt(part.kg)} kg CO₂e
                    </strong>
                  </li>
                ))}
                {nonZeroParts.length === 0 && <li className="sr-only">No emissions recorded</li>}
              </ul>
            </section>
          </div>

          <div className="mb-[24px] grid grid-cols-1 gap-[30px] landscape-ui:grid-cols-2 landscape-ui:items-stretch landscape-ui:gap-[20px]">
            <section className="flex flex-col justify-center gap-[12px] rounded-[20px] bg-[#e5fcfa] p-[24px]">
              <div className="flex items-center gap-[12px]">
                <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[8px] bg-[#3f8074] p-[8px]">
                  <Image src="/figma/plant-pot.svg" alt="" width={16} height={16} unoptimized className="size-[16px]" />
                </span>
                <span className="text-[12px] font-medium uppercase leading-[16px] tracking-[0.36px] text-[#403b3c]">
                  DID YOU KNOW?
                </span>
              </div>
              <p className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#2a2728]">
                Your carbon footprint is equivalent to the amount of CO₂ that approximately{" "}
                <strong className="text-[18px] font-medium leading-[28px] text-[#0a3e6d]">
                  {equivalent.mangroveTrees}
                </strong>{" "}
                {equivalent.mangroveTrees === 1 ? "mangrove" : "mangroves"} can sequester over 20 years.
              </p>
            </section>

            <section aria-label="Daily Activities Comparison" className="flex flex-col items-center gap-[24px] landscape-ui:gap-[16px]">
              <h2 className="w-full text-left text-[16px] font-medium leading-[24px] text-[#403b3c]">
                Daily Activities Comparison
              </h2>
              <article className="flex w-full flex-1 flex-col gap-[12px] rounded-[20px] border border-[#e0e0e0] bg-[#fdfdfd] p-[24px]">
                <div className="flex items-center gap-[12px]">
                  <span className="flex size-[36px] shrink-0 items-center justify-center rounded-[8px] bg-[#fdf8e5] p-[8px]">
                    {activity.icon}
                  </span>
                  <p className="text-[12px] font-medium uppercase leading-[16px] tracking-[0.36px] text-[#7d7983]">
                    {activity.label}
                  </p>
                </div>
                <p
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#2a2728]"
                >
                  {renderHighlightedSentence(comparisonSentences[slide])}
                </p>
              </article>
              <div
                ref={absorbTargetRef}
                role="group"
                aria-label="Comparison pages"
                className="scroll-mt-4 flex items-center justify-center gap-6 min-[390px]:gap-[40px]"
              >
                <button
                  type="button"
                  aria-label="Previous comparison"
                  onClick={() => changeSlide(slide - 1)}
                  className="flex size-[24px] cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
                >
                  <Image src="/figma/chevron-left.svg" alt="" width={24} height={24} unoptimized className="size-[24px]" />
                </button>
                <div className="flex items-center gap-[12px]">
                  {comparisonSentences.map((sentence, index) => (
                    <button
                      key={sentence}
                      type="button"
                      aria-label={`Go to comparison ${index + 1}`}
                      aria-current={index === slide ? "true" : undefined}
                      onClick={() => changeSlide(index)}
                      className="flex h-6 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
                    >
                      <span
                        aria-hidden
                        className={`block h-[8px] rounded-[8px] transition-all ${
                          index === slide ? "w-[40px] bg-[#0a3e6d]" : "w-[8px] bg-[#e0e0e0]"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Next comparison"
                  onClick={() => changeSlide(slide + 1)}
                  className="flex size-[24px] cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
                >
                  <Image src="/figma/chevron-right.svg" alt="" width={24} height={24} unoptimized className="size-[24px]" />
                </button>
              </div>
            </section>
          </div>
        </div>

        <section className="-mx-[24px] bg-[#eaf6fd] px-[24px] py-[32px] landscape-ui:-mx-[36px] landscape-ui:px-[36px] landscape-ui:py-[28px]">
          <div className="mx-auto grid w-full max-w-[880px] grid-cols-1 gap-[20px] text-center landscape-ui:grid-cols-12 landscape-ui:items-center landscape-ui:gap-x-[28px] landscape-ui:gap-y-[16px] landscape-ui:text-left">
            <p className="text-[18px] font-light leading-[28px] tracking-[0.14px] text-[#2a2728] landscape-ui:col-span-5 landscape-ui:self-end">
              You can absorb your{" "}
              <strong className="font-medium text-[#0a3e6d]">{fmt(result.totalKg)} kg CO₂e</strong> footprint by adopting{" "}
              <strong className="text-[14px] font-light leading-[20px]">{treeLabel}</strong>. Absorb now by purchasing our Blue Carbon Package
            </p>

            <article className="flex flex-col gap-[24px] rounded-[20px] border border-[#e0e0e0] bg-[#fdfdfd] px-[24px] py-[32px] text-left landscape-ui:col-span-7 landscape-ui:row-span-2">
              <div className="flex flex-col gap-[8px]">
                <h2 className="text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#2a2728]">
                  Blue Carbon Package
                </h2>
                <p className="text-[20px] font-medium leading-[28px] text-[#0a3e6d]">
                  Rp125.000 <span className="text-[18px]">/</span>{" "}
                  <span className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#949494]">1 package</span>
                </p>
                <div className="flex items-center gap-[8px]">
                  <span
                    aria-hidden
                    className="inline-block h-[28px] w-[25.6px] shrink-0 bg-[#0a3e6d] [mask-image:url('/figma/co2-absorb-mask.png')] [mask-repeat:no-repeat] [mask-size:25.6px_28px]"
                  />
                  <span className="text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#0a3e6d]">
                    Absorb up to 110 kg CO₂e
                  </span>
                </div>
              </div>

              <ul className="flex flex-col gap-[12px] text-[12px] font-light leading-[16px] tracking-[0.36px] text-black">
                <li className="flex items-center gap-[12px]">
                  <Image src="/figma/check-turquoise.svg" alt="" width={12} height={12} unoptimized className="size-[12px] shrink-0" />
                  <span>1 mangrove seedling</span>
                </li>
                <li className="flex items-center gap-[12px]">
                  <Image src="/figma/check-turquoise.svg" alt="" width={12} height={12} unoptimized className="size-[12px] shrink-0" />
                  <span>Seagrass research with the Ministry of Marine Affairs and Fisheries</span>
                </li>
                <li className="flex items-center gap-[12px]">
                  <Image src="/figma/check-turquoise.svg" alt="" width={12} height={12} unoptimized className="size-[12px] shrink-0" />
                  <span>Supporting local communities</span>
                </li>
              </ul>

              <a
                href="https://www.carbonethics.co/blue-carbon-package"
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[40px] w-full items-center justify-center gap-[5px] rounded-[12px] bg-[#0a3e6d] px-[16px] py-[8px] text-[16px] font-bold leading-[24px] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
              >
                <span>View Detail</span>
                <Image src="/figma/circle-arrow-right.svg" alt="" width={20} height={20} unoptimized className="size-[20px] shrink-0" />
              </a>
            </article>

            <div className="flex flex-col gap-[12px] landscape-ui:col-span-5 landscape-ui:self-start">
              <ul className="mt-2 list-disc pl-4 text-left text-[10px] leading-relaxed text-muted landscape-ui:mt-0">
                {showFlight && <li>Flight emissions include non-CO₂ effects (radiative forcing).</li>}
                <li>Factors: UK Government 2026, NZ Ministry for the Environment 2026, Greenview 2026.</li>
              </ul>
              <div className="mt-2 flex justify-center landscape-ui:justify-start">
                <ArrowButton type="button" variant="outline" size="compact" onClick={onRestart}>
                  Start over
                </ArrowButton>
              </div>
            </div>
          </div>
        </section>
      </div>

      <aside
        aria-label="Absorption action"
        className="sticky bottom-0 z-10 shrink-0 border-t border-[#e0e0e0] bg-[#fdfdfd] px-[24px] pb-[23px] pt-[20px] landscape-ui:px-[36px] landscape-ui:py-[14px] landscape-short:py-[10px]"
      >
        <div className="mx-auto flex w-full max-w-[880px] items-center justify-end">
          <button
            type="button"
            onClick={() => absorbTargetRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="flex min-h-[40px] cursor-pointer items-center justify-center gap-[5px] rounded-[12px] bg-[#0a3e6d] px-[16px] py-[8px] text-[16px] font-bold leading-[24px] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
          >
            <span>Absorb Now</span>
            <Image src="/figma/circle-arrow-right.svg" alt="" width={20} height={20} unoptimized className="size-[20px] shrink-0" />
          </button>
        </div>
      </aside>
    </div>
  );
}

