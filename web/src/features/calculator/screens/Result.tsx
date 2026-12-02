"use client";

import Image from "next/image";
import { useMemo, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { allFunFactSentences, equivalences } from "@/src/lib/funfacts";
import type { Result as R } from "../state";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

const ACTIVITY_META: { label: string; icon: ReactNode }[] = [
  {
    label: "Smartphone",
    icon: <Image src="/figma/battery-filled.svg" alt="" width={20} height={20} unoptimized className="size-[var(--f-res-box-svg)]" />,
  },
  {
    label: "LED Light",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="size-[var(--f-res-box-svg)] text-[#baa16b]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.5 14.5C14.6 15.2 14 16.2 14 17h-4c0-.8-.6-1.8-1.5-2.5Z" />
      </svg>
    ),
  },
  {
    label: "Laptop",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="size-[var(--f-res-box-svg)] text-[#baa16b]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="5" y="4" width="14" height="11" rx="1.5" />
        <path d="M3 18h18l-1 2H4l-1-2Z" />
      </svg>
    ),
  },
  {
    label: "Air Conditioner",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="size-[var(--f-res-box-svg)] text-[#baa16b]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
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
      <span className="text-[length:var(--f-res-strong)] font-medium leading-[1.45] text-[#0a3e6d]">{match[2]}</span>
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
    <div className="flex min-h-0 flex-1 flex-col bg-[#fdfdfd] nano-short:flex-none nano-short:shrink-0">
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-[var(--f-shell-px)] pt-[var(--f-step-pt)] nano-short:overflow-visible">
        <div className="mx-auto w-full max-w-[1040px]">
          <h1
            className="mb-[calc(4px_+_18_*_var(--hpx))] text-[length:var(--f-res-h1)] font-medium leading-[var(--f-res-h1-lh)] tracking-[-0.1px] text-[#2a2728]"
            tabIndex={-1}
          >
            Your total carbon footprint
          </h1>

          <div className="mb-[calc(6px_+_18_*_var(--hpx))] grid grid-cols-1 gap-[calc(5px_+_15_*_var(--hpx))] landscape-ui:grid-cols-12 landscape-ui:items-stretch landscape-ui:gap-x-[calc(10px_+_10_*_var(--wpx))]">
            <section className="flex flex-col justify-center gap-[calc(2px_+_6_*_var(--hpx))] rounded-[var(--f-intro-card-r)] bg-[#0a3e6d] px-[var(--f-intro-card-p)] py-[calc(5px_+_19_*_var(--hpx))] text-[#fdfdfd] landscape-ui:col-span-5">
              <p className="text-[length:var(--f-res-total)] font-normal leading-[var(--f-res-total-lh)] tracking-[-0.22px] text-[#fdfdfd] tabular-nums">
                {fmt(result.totalKg)}{" "}
                <span className="whitespace-nowrap text-[length:var(--f-res-unit)] font-light leading-[1.4] tracking-normal">kg CO₂e</span>
              </p>
              <p className="text-[length:var(--f-label-fs)] font-light leading-[var(--f-label-lh)] tracking-[0.24px] text-[#eaf6fd]/85">
                Your estimated carbon footprint from traveling to and attending the event.
              </p>
            </section>

            <section
              aria-label="Emissions breakdown"
              className="flex items-center gap-[calc(8px_+_20_*_var(--wpx))] rounded-[var(--f-intro-card-r)] border border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-intro-card-p)] py-[calc(5px_+_19_*_var(--hpx))] landscape-ui:col-span-7"
            >
              <div
                role="img"
                aria-label="Emissions breakdown chart"
                className="relative size-[var(--f-res-donut)] shrink-0 rounded-full"
                style={{ background: donutBackground }}
              >
                <span className="absolute inset-[var(--f-res-donut-in)] rounded-full bg-[#fdfdfd]" />
              </div>
              <ul className="flex min-w-0 flex-1 flex-col justify-between gap-[calc(2px_+_6_*_var(--hpx))] landscape-ui:gap-0 landscape-ui:divide-y landscape-ui:divide-[#f0f0f0]">
                {allSeries.map((part) => (
                  <li
                    key={part.key}
                    className="flex items-center justify-between gap-2 landscape-ui:py-[calc(1px_+_7_*_var(--hpx))] landscape-ui:first:pt-0 landscape-ui:last:pb-0"
                  >
                    <span className="flex min-w-0 items-center gap-[calc(5px_+_3_*_var(--wpx))]">
                      <span aria-hidden className="size-[var(--f-res-dot)] shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
                      <span className="truncate text-[length:var(--f-res-legend)] font-normal leading-[1.45] tracking-[0.14px] text-[#403b3c]">
                        {part.label}
                      </span>
                    </span>
                    <strong className="whitespace-nowrap text-[length:var(--f-res-legend)] font-medium leading-[1.45] text-[#2a2728] tabular-nums">
                      {fmt(part.kg)} kg CO₂e
                    </strong>
                  </li>
                ))}
                {nonZeroParts.length === 0 && <li className="sr-only">No emissions recorded</li>}
              </ul>
            </section>
          </div>

          <div className="mb-[calc(8px_+_16_*_var(--hpx))] grid grid-cols-1 gap-[calc(8px_+_16_*_var(--hpx))] landscape-ui:grid-cols-2 landscape-ui:items-stretch landscape-ui:gap-x-[calc(10px_+_10_*_var(--wpx))]">
            <section className="flex flex-col justify-center gap-[calc(6px_+_8_*_var(--hpx))] rounded-[var(--f-intro-card-r)] border border-[#c8f0eb] bg-[#e5fcfa] p-[var(--f-intro-card-p)] landscape-ui:justify-start">
              <div className="flex items-center gap-[calc(7px_+_5_*_var(--wpx))]">
                <span className="flex size-[var(--f-res-box)] shrink-0 items-center justify-center rounded-[calc(6px_+_2_*_var(--tpx))] bg-[#3f8074] p-[calc(4px_+_4_*_var(--tpx))]">
                  <Image src="/figma/plant-pot.svg" alt="" width={18} height={18} unoptimized className="size-[var(--f-res-box-svg)]" />
                </span>
                <span className="text-[length:var(--f-label-fs)] font-medium uppercase leading-[var(--f-label-lh)] tracking-[0.36px] text-[#403b3c]">
                  DID YOU KNOW?
                </span>
              </div>
              <p className="text-[length:var(--f-res-body)] font-light leading-[var(--f-res-body-lh)] tracking-[0.14px] text-[#2a2728]">
                Your carbon footprint is equivalent to the amount of CO₂ that approximately{" "}
                <strong className="text-[length:var(--f-res-strong)] font-medium leading-[1.45] text-[#0a3e6d] tabular-nums">
                  {treeLabel}
                </strong>{" "}
                can sequester over 20 years.
              </p>
            </section>

            <section
              aria-label="Daily Activities Comparison"
              className="flex flex-col items-center gap-[calc(6px_+_10_*_var(--hpx))] landscape-ui:items-stretch landscape-ui:justify-between landscape-ui:rounded-[var(--f-intro-card-r)] landscape-ui:border landscape-ui:border-[#e0e0e0] landscape-ui:bg-[#fdfdfd] landscape-ui:p-[var(--f-intro-card-p)]"
            >
              <h2 className="w-full text-left text-[length:var(--f-jp-title)] font-medium leading-[1.4] text-[#403b3c]">
                Daily Activities Comparison
              </h2>
              <article
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onTouchCancel={handleTouchEnd}
                className="flex w-full flex-1 flex-col overflow-hidden rounded-[var(--f-intro-card-r)] border border-[#e0e0e0] bg-[#fdfdfd] p-[var(--f-intro-card-p)] landscape-ui:rounded-none landscape-ui:border-0 landscape-ui:bg-transparent landscape-ui:p-0"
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
                          className={`flex w-full shrink-0 flex-col gap-[calc(5px_+_7_*_var(--hpx))] transition-opacity duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                            active ? "opacity-100" : "opacity-35"
                          }`}
                        >
                          <div className="flex items-center gap-[calc(7px_+_5_*_var(--wpx))]">
                            <span className="flex size-[var(--f-res-box)] shrink-0 items-center justify-center rounded-[calc(6px_+_2_*_var(--tpx))] bg-[#fdf8e5] p-[calc(4px_+_4_*_var(--tpx))]">
                              {meta.icon}
                            </span>
                            <p className="text-[length:var(--f-label-fs)] font-medium uppercase leading-[var(--f-label-lh)] tracking-[0.36px] text-[#7d7983]">
                              {meta.label}
                            </p>
                          </div>
                          <p
                            role={active ? "status" : undefined}
                            aria-live={active ? "polite" : undefined}
                            aria-atomic={active ? "true" : undefined}
                            className="text-[length:var(--f-res-body)] font-light leading-[var(--f-res-body-lh)] tracking-[0.14px] text-[#2a2728]"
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
                className="flex items-center justify-center gap-[calc(8px_+_16_*_var(--wpx))] landscape-ui:border-t landscape-ui:border-[#f0f0f0] landscape-ui:pt-[calc(4px_+_8_*_var(--hpx))]"
              >
                <button
                  type="button"
                  aria-label="Previous comparison"
                  onClick={() => changeSlide(slide - 1)}
                  className="flex size-[var(--f-res-arrow-btn)] cursor-pointer items-center justify-center rounded-full outline-none transition hover:bg-[#eaf6fd] active:scale-95 focus-visible:ring-2 focus-visible:ring-navy/30"
                >
                  <Image src="/figma/chevron-left.svg" alt="" width={22} height={22} unoptimized className="size-[var(--f-res-arrow-svg)]" />
                </button>
                <div className="flex items-center gap-[calc(2px_+_2_*_var(--wpx))]">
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
                        className={`block h-[var(--f-res-dot-h)] rounded-[8px] transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          index === slide ? "w-[var(--f-res-dot-bar)] bg-[#0a3e6d]" : "w-[var(--f-res-dot-h)] bg-[#d8d8d8]"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Next comparison"
                  onClick={() => changeSlide(slide + 1)}
                  className="flex size-[var(--f-res-arrow-btn)] cursor-pointer items-center justify-center rounded-full outline-none transition hover:bg-[#eaf6fd] active:scale-95 focus-visible:ring-2 focus-visible:ring-navy/30"
                >
                  <Image src="/figma/chevron-right.svg" alt="" width={22} height={22} unoptimized className="size-[var(--f-res-arrow-svg)]" />
                </button>
              </div>
            </section>
          </div>
        </div>

        <section className="-mx-[var(--f-shell-px)] bg-[#eaf6fd] px-[var(--f-shell-px)] py-[calc(8px_+_22_*_var(--hpx))]">
          <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-[calc(8px_+_12_*_var(--hpx))] text-center landscape-ui:grid-cols-12 landscape-ui:items-center landscape-ui:gap-x-[calc(14px_+_18_*_var(--wpx))] landscape-ui:gap-y-[calc(8px_+_8_*_var(--hpx))] landscape-ui:text-left">
            <p className="text-[length:var(--f-res-pkg-intro)] font-light leading-[1.45] tracking-[0.14px] text-[#2a2728] landscape-ui:col-span-5 landscape-ui:self-end">
              You can absorb your{" "}
              <strong className="font-medium text-[#0a3e6d] tabular-nums">{fmt(result.totalKg)} kg CO₂e</strong> footprint by adopting{" "}
              <strong className="font-medium text-[#0a3e6d] tabular-nums">{treeLabel}</strong>. Absorb now by purchasing our Blue Carbon Package
            </p>

            <article className="flex flex-col gap-[calc(8px_+_12_*_var(--hpx))] rounded-[var(--f-intro-card-r)] border border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-intro-card-p)] py-[calc(9px_+_19_*_var(--hpx))] text-left landscape-ui:col-span-7 landscape-ui:row-span-2">
              <div className="flex flex-col gap-[calc(3px_+_5_*_var(--hpx))]">
                <h2 className="text-[length:var(--f-res-pkg-h2)] font-normal leading-[1.3] tracking-[-0.12px] text-[#2a2728]">
                  Blue Carbon Package
                </h2>
                <p className="text-[length:var(--f-res-pkg-price)] font-medium leading-[1.35] text-[#0a3e6d] tabular-nums">
                  Rp125.000 <span className="text-[length:calc(12px_+_6_*_var(--tpx))] font-light text-[#949494]">/</span>{" "}
                  <span className="text-[length:var(--f-intro-item-fs)] font-light leading-[1.4] tracking-[0.14px] text-[#727272]">1 package</span>
                </p>
                <div className="mt-[2px] flex items-center gap-[calc(5px_+_3_*_var(--wpx))]">
                  <span
                    aria-hidden
                    className="inline-block h-[calc(16px_+_12_*_var(--tpx))] w-[calc(14.6px_+_11_*_var(--tpx))] shrink-0 bg-[#0a3e6d] [mask-image:url('/figma/co2-absorb-mask.png')] [mask-repeat:no-repeat] [mask-size:100%_100%]"
                  />
                  <span className="text-[length:var(--f-label-fs)] font-normal leading-[var(--f-label-lh)] tracking-[0.24px] text-[#0a3e6d]">
                    Absorb up to 110 kg CO₂e
                  </span>
                </div>
              </div>

              <ul className="flex flex-col gap-[calc(5px_+_7_*_var(--hpx))] border-t border-[#f0f0f0] pt-[calc(8px_+_10_*_var(--hpx))] text-[length:var(--f-add-fs)] font-light leading-[1.45] tracking-[0.14px] text-[#2a2728]">
                {[
                  "1 mangrove seedling and e-certificate",
                  "Shoreline protection for local communities",
                  "3 years monitoring through Digital Monitoring Dashboard",
                ].map((benefit) => (
                  <li key={benefit} className="flex items-start gap-[calc(7px_+_5_*_var(--wpx))]">
                    <Image src="/figma/check-turquoise.svg" alt="" width={12} height={12} unoptimized className="mt-[3px] size-[calc(9.5px_+_2.5_*_var(--tpx))] shrink-0" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </article>

            <div className="flex flex-col gap-[calc(6px_+_8_*_var(--hpx))] landscape-ui:col-span-5 landscape-ui:self-start">
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-left text-[length:calc(9.5px_+_1.5_*_var(--tpx))] leading-[1.4] text-[#564e50] landscape-ui:mt-0">
                {showFlight && <li>Flight emissions include non-CO₂ effects (radiative forcing).</li>}
                <li>Factors: UK Government 2026, NZ Ministry for the Environment 2026, Greenview 2026.</li>
              </ul>
            </div>
          </div>

          <div className="mx-auto mt-[calc(10px_+_14_*_var(--hpx))] flex w-full max-w-[1040px] justify-center">
            <button
              type="button"
              onClick={onRestart}
              className="group inline-flex cursor-pointer items-center gap-[calc(5px_+_3_*_var(--wpx))] rounded-[6px] border-0 bg-transparent px-2 py-1 text-[length:var(--f-intro-item-fs)] font-medium leading-[1.4] text-[#0a3e6d] transition hover:text-[#123f69] hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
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
                className="size-[calc(12px_+_4_*_var(--tpx))] shrink-0 transition-transform duration-300 group-hover:rotate-180"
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
        className="sticky bottom-0 z-10 shrink-0 border-t border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-shell-px)] py-[var(--f-footer-py)] nano-short:static nano-short:border-t-0 nano-short:py-[5px]"
      >
        <div className="mx-auto flex w-full max-w-[1040px] items-center justify-end">
          <a
            href="https://www.carbonethics.co/blue-carbon-package"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-h-[var(--f-cta-h)] items-center justify-center gap-[calc(5px_+_3_*_var(--wpx))] whitespace-nowrap rounded-[var(--f-cta-r)] bg-[#0a3e6d] px-[calc(12px_+_8_*_var(--wpx))] py-[calc(2px_+_6_*_var(--hpx))] text-[length:var(--f-cta-fs)] font-bold leading-[var(--f-cta-lh)] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
          >
            <span className="whitespace-nowrap">Absorb Now</span>
            <Image
              src="/figma/circle-arrow-right.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[var(--f-cta-icon)] shrink-0 transition-transform group-hover:translate-x-0.5"
            />
          </a>
        </div>
      </aside>
    </div>
  );
}

