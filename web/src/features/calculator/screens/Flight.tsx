"use client";

import { useMemo, useState } from "react";
import type { Airport } from "@/src/lib/airports";
import { haversineKm } from "@/src/lib/calc";
import { LIMITS, type Submission } from "@/src/lib/schema";
import { AirportSelect } from "../components/AirportSelect";
import { CarbonFooter } from "../components/CarbonFooter";
import { ChipGroup } from "../components/ChipGroup";
import { appendItemWithinLimit, canAddItem } from "../components/itemLimits";
import { useAutoSaveValidItems } from "../components/useAutoSaveValidItems";

type F = Submission["flights"][number];
interface Local { id: string; from: string; to: string; stop: "direct" | "stop"; via: string; cabinClass: "" | "Economy" | "Business" }

let idSeq = 0;
const makeId = () => `flight-${++idSeq}`;
const empty = (): Local => ({ id: makeId(), from: "", to: "", stop: "direct", via: "", cabinClass: "" });
const toLocal = (f: F): Local => ({ id: makeId(), from: f.from, to: f.to, stop: f.via ? "stop" : "direct", via: f.via ?? "", cabinClass: f.cabinClass });

function toFlight(flight: Local): F | null {
  if (!flight.from || !flight.to || flight.from === flight.to || !flight.cabinClass) return null;
  if (flight.stop === "stop" && !flight.via) return null;
  return {
    from: flight.from,
    to: flight.to,
    via: flight.stop === "stop" ? flight.via : undefined,
    cabinClass: flight.cabinClass,
  };
}

interface Props {
  value: F[];
  onChange: (v: F[]) => void;
  onNext: () => void;
  onBack?: () => void;
  previewTotal?: (patch: { flights: F[] }) => number;
  onAirportSelected?: (airport: Airport) => void;
  airportCache?: Record<string, Airport>;
}

const distanceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function Flight({
  value,
  onChange,
  onNext,
  previewTotal = () => 0,
  onAirportSelected = () => {},
  airportCache = {},
}: Props) {
  const [items, setItems] = useState<Local[]>(() => (value.length ? value.map(toLocal) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Dikunci per id, bukan index array, supaya menghapus satu penerbangan tidak membuat
  // update field penerbangan lain (atau AirportSelect yang sedang mencari) nyasar ke baris salah.
  const update = (id: string, p: Partial<Local>) => {
    setItems((x) => x.map((it) => (it.id === id ? { ...it, ...p } : it)));
    setErrors((current) => {
      const nextErrors = { ...current };
      Object.keys(p).forEach((field) => delete nextErrors[`${id}.${field === "cabinClass" ? "cabin" : field}`]);
      if ("from" in p || "to" in p) delete nextErrors[`${id}.to`];
      return nextErrors;
    });
  };

  function next() {
    const e: Record<string, string> = {};
    if (items.length > LIMITS.itemsPerScope.max) {
      e.scope = `Add at most ${LIMITS.itemsPerScope.max} flights`;
    }
    items.forEach((f) => {
      if (!f.from) e[`${f.id}.from`] = "Choose the departure airport";
      if (!f.to) e[`${f.id}.to`] = "Choose the arrival airport";
      else if (f.from === f.to) e[`${f.id}.to`] = "Departure and arrival must differ";
      if (f.stop === "stop" && !f.via) e[`${f.id}.via`] = "Choose the connecting airport";
      if (!f.cabinClass) e[`${f.id}.cabin`] = "Choose your cabin class";
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    onChange(items.map(toFlight).filter((flight): flight is F => flight !== null));
    onNext();
  }

  const validFlights = useMemo(
    () => items.map(toFlight).filter((flight): flight is F => flight !== null),
    [items],
  );
  useAutoSaveValidItems(value, validFlights, items.length, LIMITS.itemsPerScope.max, onChange);

  function routeDistance(flight: Local): number | null {
    const from = airportCache[flight.from];
    const to = airportCache[flight.to];
    if (!from || !to) return null;
    if (flight.stop !== "stop") return haversineKm(from, to);
    const via = airportCache[flight.via];
    return via ? haversineKm(from, via) + haversineKm(via, to) : null;
  }

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-medium tracking-tight text-label" tabIndex={-1}>Air Travel</h1>
          <p className="mt-1 text-[10px] text-muted">Add each flight. If you had a stop, we count each part separately.</p>
        </div>
        <button
          type="button"
          disabled={!canAddItem(items.length, LIMITS.itemsPerScope.max)}
          onClick={() => setItems((current) => appendItemWithinLimit(current, empty, LIMITS.itemsPerScope.max))}
          className="shrink-0 pb-0.5 text-[10px] font-medium text-navy disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span aria-hidden>+</span> Add another flight
        </button>
      </div>
      {items.map((f, i) => {
        const distance = routeDistance(f);
        return (
          <div key={f.id} className="mb-3 rounded-[10px] border border-line bg-white p-3">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[10px] font-medium uppercase tracking-[0.04em] text-frost-700">Flight {i + 1}</h2>
              <button
                type="button"
                className="text-[10px] font-medium text-navy underline underline-offset-2"
                onClick={() => setItems((current) => current.length === 1 ? [empty()] : current.filter((item) => item.id !== f.id))}
              >
                Remove
              </button>
            </div>
            <AirportSelect label="From" value={f.from} selectedAirport={airportCache[f.from]} error={errors[`${f.id}.from`]} onChange={(v, airport) => {
              if (airport) onAirportSelected(airport);
              update(f.id, { from: v });
            }} />
            <AirportSelect label="To" value={f.to} selectedAirport={airportCache[f.to]} error={errors[`${f.id}.to`]} pinCgk onChange={(v, airport) => {
              if (airport) onAirportSelected(airport);
              update(f.id, { to: v });
            }} />
            <ChipGroup legend="Journey" name={`stop-${f.id}`} value={f.stop}
              options={[{ value: "direct", label: "Direct" }, { value: "stop", label: "With a stop" }]}
              onChange={(v) => update(f.id, { stop: v as Local["stop"], via: v === "direct" ? "" : f.via })} />
            {f.stop === "stop" && (
              <AirportSelect label="Connecting airport" value={f.via} selectedAirport={airportCache[f.via]} error={errors[`${f.id}.via`]} onChange={(v, airport) => {
                if (airport) onAirportSelected(airport);
                update(f.id, { via: v });
              }} />
            )}
            {distance !== null && (
              <p className="-mt-1 mb-3 text-[10px] text-frost-700">{distanceFormatter.format(distance)} km each way</p>
            )}
            <ChipGroup legend="Cabin class" name={`cabin-${f.id}`} value={f.cabinClass} error={errors[`${f.id}.cabin`]}
              options={[{ value: "Economy", label: "Economy" }, { value: "Business", label: "Business" }]}
              onChange={(v) => update(f.id, { cabinClass: v as Local["cabinClass"] })} />
          </div>
        );
      })}
      {errors.scope && items.length > LIMITS.itemsPerScope.max && (
        <p className="mb-2 text-[13px] font-semibold text-coral-700">{errors.scope}</p>
      )}
      <CarbonFooter totalKg={previewTotal({ flights: validFlights })} onNext={next} />
    </>
  );
}
