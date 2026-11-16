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
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="7.5" y="2.5" width="9" height="19" rx="2" />
        <path d="M10 5h4M11 18.5h2" />
      </svg>
    ),
  },
  {
    label: "LED Light",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.5 14.5C14.6 15.2 14 16.2 14 17h-4c0-.8-.6-1.8-1.5-2.5Z" />
      </svg>
    ),
  },
  {
    label: "Laptop",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="5" y="4" width="14" height="11" rx="1.5" />
        <path d="M3 18h18l-1 2H4l-1-2Z" />
      </svg>
    ),
  },
  {
    label: "Air Conditioner",
    icon: (
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <rect x="3" y="4" width="18" height="8" rx="2" />
        <path d="M7 9h10M8 15c0 1.3 1 2 2 2M12 15c0 2 1 3 2.5 3M16 15c0 1.2.8 2 1.8 2" />
      </svg>
    ),
  },
];

function CircleArrow() {
  return (
    <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-white text-navy">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14M12 5l7 7-7 7" />
      </svg>
    </span>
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
  const parts = [
    { key: "ground", label: "Land Travel", kg: result.groundKg, color: "#5EB7A9" },
    { key: "flight", label: "Air Travel", kg: result.flightKg, color: "#0A3E6D" },
    { key: "hotel", label: "Hotel Stays", kg: result.hotelKg, color: "#BCDEED" },
  ].filter((part) => part.kg > 0);
  const breakdownTotal = parts.reduce((sum, part) => sum + part.kg, 0);
  let stop = 0;
  const donutStops = parts.flatMap((part) => {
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-5">
        <h1 className="mb-3 text-[11px] font-medium text-label" tabIndex={-1}>Your total carbon emissions</h1>

        <section className="mb-4 rounded-[14px] bg-navy px-4 py-4 text-white">
          <p className="text-[33px] font-light leading-none tracking-tight">
            {fmt(result.totalKg)} <span className="text-[12px] font-medium tracking-normal">kg CO₂e</span>
          </p>
          <p className="mt-2 max-w-[310px] text-[9px] leading-[1.4] text-white/85">
            The estimated carbon impact of your round trip to the event, across all categories.
          </p>
        </section>

        <section aria-label="Emissions breakdown" className="mb-4 flex items-center gap-5 border-b border-line pb-4">
          <div
            role="img"
            aria-label="Emissions breakdown chart"
            className="relative h-[76px] w-[76px] shrink-0 rounded-full"
            style={{ background: donutBackground }}
          >
            <span className="absolute inset-[17px] rounded-full bg-white" />
          </div>
          <ul className="min-w-0 flex-1 space-y-2 text-[10px] text-label">
            {parts.length > 0 ? parts.map((part) => (
                <li key={part.key} className="flex items-center gap-2">
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
                  <span className="flex-1">{part.label}</span>
                  <strong className="font-medium text-ink">{fmt(part.kg)} kg</strong>
                </li>
              )) : (
                <li className="text-muted">No emissions recorded</li>
              )}
          </ul>
        </section>

        <section className="mb-4 rounded-[14px] bg-[#E4FAF6] px-4 py-4">
          <div className="mb-3 flex items-center gap-2 text-[8px] font-semibold uppercase tracking-[0.08em] text-label">
            <span className="grid h-7 w-7 place-items-center rounded-[5px] bg-[#D5F2EC]">
              <Image src="/5. Iconography/ Carbon Education Icon Blue.png" alt="" width={17} height={17} unoptimized className="h-[17px] w-[17px] object-contain" />
            </span>
            Did you know?
          </div>
          <p className="text-[11px] leading-[1.5] text-ink">
            It would take about <strong className="font-semibold text-navy">{treeLabel}</strong> growing for{" "}
            <strong className="font-semibold text-navy">20 years</strong> to sequester an amount comparable to your footprint.
          </p>
        </section>

        <section aria-label="Daily Activities Comparison" className="mb-5">
          <h2 className="mb-3 text-[12px] font-medium text-label">Daily Activities Comparison</h2>
          <article className="rounded-[14px] border border-line p-4">
            <div className="mb-3 flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[7px] bg-sand-100 text-sand-800">{activity.icon}</span>
              <p className="text-[8px] font-semibold uppercase tracking-[0.08em] text-muted">{activity.label}</p>
            </div>
            <p role="status" aria-live="polite" aria-atomic="true" className="text-[11px] leading-[1.5] text-label">
              {comparisonSentences[slide]}
            </p>
          </article>
          <div ref={absorbTargetRef} role="group" aria-label="Comparison pages" className="scroll-mt-4 mt-4 flex items-center justify-center gap-5 text-navy">
            <button type="button" aria-label="Previous comparison" onClick={() => changeSlide(slide - 1)} className="grid h-7 w-7 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-navy/30">
              <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            </button>
            <div className="flex items-center gap-0.5">
              {comparisonSentences.map((sentence, index) => (
                <button
                  key={sentence}
                  type="button"
                  aria-label={`Go to comparison ${index + 1}`}
                  aria-current={index === slide ? "true" : undefined}
                  onClick={() => changeSlide(index)}
                  className="grid h-6 w-8 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
                >
                  <span aria-hidden className={`h-1.5 rounded-full transition-all ${index === slide ? "w-6 bg-navy" : "w-1.5 bg-line"}`} />
                </button>
              ))}
            </div>
            <button type="button" aria-label="Next comparison" onClick={() => changeSlide(slide + 1)} className="grid h-7 w-7 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-navy/30">
              <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </div>
        </section>

        <section className="border-t border-line px-1 pb-36 pt-7 text-center">
          <p className="mx-auto mb-5 max-w-[350px] text-[15px] leading-[1.5] text-label">
            You can absorb your <strong className="font-semibold text-navy">{fmt(result.totalKg)} kg CO₂e</strong> footprint by adopting{" "}
            <strong className="font-semibold text-navy">{treeLabel}</strong>. Absorb now by purchasing our Blue Carbon Package
          </p>

          <article className="rounded-[16px] border border-line p-5 text-left">
            <h2 className="text-[20px] font-medium text-ink">Blue Carbon Package</h2>
            <p className="mt-1 text-[18px] font-semibold text-navy">
              Rp125.000 <span className="text-[11px] font-normal text-muted">/ 1 package</span>
            </p>
            <p className="mt-3 flex items-center gap-2 text-[11px] text-frost-700">
              <Image src="/5. Iconography/ Mangrove Icon Blue.png" alt="" width={18} height={18} unoptimized className="h-[18px] w-[18px] object-contain" />
              Absorb up to 110 kg CO₂e
            </p>
            <ul className="my-5 space-y-2 text-[11px] leading-[1.35] text-label">
              <li className="flex gap-2"><span aria-hidden className="text-turquoise-500">✓</span> 1 mangrove seedling</li>
              <li className="flex gap-2"><span aria-hidden className="text-turquoise-500">✓</span> Seagrass research with the Ministry of Marine Affairs and Fisheries</li>
              <li className="flex gap-2"><span aria-hidden className="text-turquoise-500">✓</span> Supporting local communities</li>
            </ul>
            <a
              href="https://web-staging.carbonethics.co/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-[9px] bg-navy text-[13px] font-semibold text-white transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
            >
              View Detail <CircleArrow />
            </a>
          </article>

          <ul className="mt-5 list-disc pl-4 text-left text-[10px] leading-relaxed text-muted">
            {showFlight && <li>Flight emissions include non-CO₂ effects (radiative forcing).</li>}
            {/* Singkatan lembaganya sengaja tidak ditampilkan ke tamu (permintaan ESG). Kolom `source`
                di rate card -- yang ikut tertulis ke sheet untuk audit -- tetap menyebut
                BEIS/DEFRA/DESNZ lengkap; ini murni teks tampilan. */}
            <li>Factors: UK Government 2026, NZ Ministry for the Environment 2026, Greenview 2026.</li>
          </ul>
          <div className="mt-4 flex justify-center">
            <ArrowButton type="button" variant="outline" size="compact" onClick={onRestart}>Start over</ArrowButton>
          </div>
        </section>
      </div>

      <aside aria-label="Absorption action" className="sticky bottom-0 z-10 shrink-0 border-t border-line bg-white/95 px-3 py-3 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => absorbTargetRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="ml-auto flex h-10 min-w-[148px] items-center justify-center gap-2 rounded-[9px] bg-navy px-3 text-[12px] font-semibold text-white transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2"
        >
          Absorb Now <CircleArrow />
        </button>
      </aside>
    </div>
  );
}
