"use client";

import { useMemo, useState } from "react";
import { allFunFactSentences, equivalences } from "@/src/lib/funfacts";
import { ArrowButton } from "../components/ArrowButton";
import type { Result as R } from "../state";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

export function Result({ result, showFlight, onRestart }: { result: R; showFlight: boolean; onRestart: () => void }) {
  const facts = useMemo(() => allFunFactSentences(equivalences(result.totalKg)), [result.totalKg]);
  const [slide, setSlide] = useState(0);
  const parts = [
    { key: "ground", label: "Ground", kg: result.groundKg, color: "bg-turquoise-500" },
    { key: "flight", label: "Flights", kg: result.flightKg, color: "bg-navy" },
    { key: "hotel", label: "Hotel", kg: result.hotelKg, color: "bg-sand-500" },
  ].filter((p) => p.kg > 0);
  const max = Math.max(...parts.map((p) => p.kg), 1);

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>Your travel footprint</h1>
      <div className="mb-4 rounded-2xl bg-navy p-5 text-white">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] opacity-80">Estimated emissions · round trip</p>
        <p className="mt-2 text-[44px] font-semibold leading-none tracking-tight">
          {fmt(result.totalKg)} <span className="text-lg font-medium tracking-normal">kg CO₂e</span>
        </p>
        <p className="mt-2 text-sm opacity-80">{(result.totalKg / 1000).toLocaleString("en-US", { maximumFractionDigits: 2 })} tonnes CO₂e</p>
      </div>
      <div className="mb-4 grid gap-2.5">
        {parts.map((p) => (
          <div key={p.key} className="grid grid-cols-[64px_1fr_auto] items-center gap-2.5 text-sm">
            <span>{p.label}</span>
            <div className="h-2.5 overflow-hidden rounded-full bg-frost-200">
              <i className={`block h-full rounded-full ${p.color}`} style={{ width: `${Math.max((p.kg / max) * 100, 2)}%` }} />
            </div>
            <b>{fmt(p.kg)} kg</b>
          </div>
        ))}
      </div>
      <div className="mb-3.5 rounded-2xl border border-sand-400 bg-sand-100 p-4 text-sand-800">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em]">Did you know?</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous fact"
              onClick={() => setSlide((i) => (i - 1 + facts.length) % facts.length)}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-sand-400"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next fact"
              onClick={() => setSlide((i) => (i + 1) % facts.length)}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-sand-400"
            >
              ›
            </button>
          </div>
        </div>
        <p className="text-sm leading-relaxed">{facts[slide]}</p>
        <div className="mt-2.5 flex justify-center gap-1.5">
          {facts.map((f, i) => (
            <button
              key={f}
              type="button"
              aria-label={`Go to fact ${i + 1}`}
              onClick={() => setSlide(i)}
              className={`h-1.5 w-1.5 rounded-full ${i === slide ? "bg-sand-800" : "bg-sand-400"}`}
            />
          ))}
        </div>
      </div>
      <div className="mb-3.5 rounded-2xl border border-frost-300 bg-frost-25 p-4">
        <h2 className="mb-1.5 text-lg font-semibold text-navy">Want to do something about it?</h2>
        <p className="mb-3.5 text-sm leading-relaxed text-label">CarbonEthics helps organisations measure, reduce and offset the emissions of their events.</p>
        <a href="https://carbonethics.co" target="_blank" rel="noopener"
          className="inline-flex items-center gap-3 rounded-[17px] border border-navy px-5 py-3 font-semibold text-navy">
          Learn more →
        </a>
      </div>
      <ul className="mb-4 list-disc pl-4 text-[12.5px] leading-relaxed text-muted">
        {showFlight && <li>Flight emissions include non-CO₂ effects (radiative forcing).</li>}
        {/* Singkatan lembaganya sengaja tidak ditampilkan ke tamu (permintaan ESG). Kolom `source`
            di rate card -- yang ikut tertulis ke sheet untuk audit -- tetap menyebut
            BEIS/DEFRA/DESNZ lengkap; ini murni teks tampilan. */}
        <li>Factors: UK Government 2026, NZ Ministry for the Environment 2026, Greenview 2026.</li>
      </ul>
      <div className="mb-4 flex justify-center">
        <ArrowButton type="button" variant="outline" onClick={onRestart}>Start over</ArrowButton>
      </div>
    </>
  );
}
