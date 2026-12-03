"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import type { Airport } from "@/src/lib/airports";
import { haversineKm } from "@/src/lib/calc";
import { LIMITS, type Submission } from "@/src/lib/schema";
import { AirportSelect } from "../components/AirportSelect";
import { CarbonFooter } from "../components/CarbonFooter";
import { ChipGroup } from "../components/ChipGroup";
import { appendItemWithinLimit, canAddItem } from "../components/itemLimits";
import { incompleteMessage, useToast } from "../components/Toast";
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
  onRemoveCategory?: () => void;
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
  onRemoveCategory,
  previewTotal = () => 0,
  onAirportSelected = () => {},
  airportCache = {},
}: Props) {
  const [items, setItems] = useState<Local[]>(() => (value.length ? value.map(toLocal) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { showToast, dismissToast } = useToast();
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
    if (Object.keys(e).length) {
      showToast(incompleteMessage(e));
      return;
    }
    dismissToast();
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
      <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col">
        <div className="mb-[calc(2px_+_18_*_var(--hpx))] flex flex-col gap-[calc(2px_+_4_*_var(--hpx))] text-[#403b3c] ultra-short:mb-0">
          <h1 className="f-step-h1 text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#403b3c] ultra-short:sr-only" tabIndex={-1}>
            Air Travel
          </h1>
          <p className="text-[length:calc(11px_+_2_*_var(--tpx))] font-light leading-[calc(14px_+_4_*_var(--tpx))] tracking-[0.14px] text-[#564e50] ultra-short:hidden">
            Enter your flight details. For connecting journeys, add each flight segment separately. We automatically calculate a round trip based on your starting location.
          </p>
        </div>
        <div className="flex flex-col gap-[var(--f-card-gap)] pb-[calc(4px_+_16_*_var(--hpx))]">
          {items.map((f, i) => {
            const distance = routeDistance(f);
            return (
              <div key={f.id} className="flex flex-col gap-[var(--f-card-gap)] rounded-[var(--f-card-r)] border border-[#e0e0e0] bg-[#fdfdfd] p-[var(--f-card-p)] shadow-[0_1px_3px_rgba(10,62,109,0.04)]">
                <div className="flex items-center justify-between border-b border-[#f0f0f0] pb-[calc(3px_+_7_*_var(--hpx))]">
                  <h2 className="text-[length:var(--f-label-fs)] font-semibold uppercase leading-[var(--f-label-lh)] tracking-[0.6px] text-[#495f72]">
                    FLIGHT {i + 1}
                  </h2>
                  <button
                    type="button"
                    className="-my-1 -mr-1.5 cursor-pointer rounded-[4px] px-1.5 py-[calc(0px_+_4_*_var(--hpx))] text-[length:var(--f-label-fs)] font-medium leading-[var(--f-label-lh)] tracking-[0.24px] text-[#0a3e6d] underline underline-offset-2 transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
                    onClick={() => {
                      if (items.length === 1 && onRemoveCategory) {
                        onRemoveCategory();
                        return;
                      }
                      setItems((current) => current.length === 1 ? [empty()] : current.filter((item) => item.id !== f.id));
                    }}
                  >
                    Remove
                  </button>
                </div>
                <div className="flex flex-col gap-[var(--f-card-gap)]">
                  <div className="grid grid-cols-1 gap-[var(--f-card-gap)] landscape-ui:grid-cols-2 landscape-ui:items-start landscape-ui:gap-x-[calc(8px_+_12_*_var(--wpx))] landscape-ui:gap-y-[var(--f-card-gap)]">
                    <AirportSelect
                      label="From"
                      value={f.from}
                      selectedAirport={airportCache[f.from]}
                      error={errors[`${f.id}.from`]}
                      onChange={(v, airport) => {
                        if (airport) onAirportSelected(airport);
                        update(f.id, { from: v });
                      }}
                    />
                    <AirportSelect
                      label="To"
                      value={f.to}
                      selectedAirport={airportCache[f.to]}
                      error={errors[`${f.id}.to`]}
                      pinCgk
                      onChange={(v, airport) => {
                        if (airport) onAirportSelected(airport);
                        update(f.id, { to: v });
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-[var(--f-card-gap)] landscape-ui:grid-cols-2 landscape-ui:items-start landscape-ui:gap-x-[calc(8px_+_12_*_var(--wpx))] landscape-ui:gap-y-[var(--f-card-gap)]">
                    <div className="flex flex-col gap-[var(--f-card-gap)]">
                      <ChipGroup
                        legend="Journey"
                        name={`stop-${f.id}`}
                        value={f.stop}
                        options={[
                          { value: "direct", label: "Direct" },
                          { value: "stop", label: "With a Stop" },
                        ]}
                        onChange={(v) => update(f.id, { stop: v as Local["stop"], via: v === "direct" ? "" : f.via })}
                      />
                      {f.stop === "stop" && (
                        <AirportSelect
                          label="Connecting airport"
                          value={f.via}
                          selectedAirport={airportCache[f.via]}
                          error={errors[`${f.id}.via`]}
                          onChange={(v, airport) => {
                            if (airport) onAirportSelected(airport);
                            update(f.id, { via: v });
                          }}
                        />
                      )}
                    </div>
                    <ChipGroup
                      legend="Cabin class"
                      name={`cabin-${f.id}`}
                      value={f.cabinClass}
                      error={errors[`${f.id}.cabin`]}
                      options={[
                        { value: "Economy", label: "Economy" },
                        { value: "Business", label: "Business" },
                      ]}
                      onChange={(v) => update(f.id, { cabinClass: v as Local["cabinClass"] })}
                    />
                  </div>
                  {distance !== null && (
                    <p className="inline-flex w-fit items-center rounded-[6px] bg-[#f3fbfd] px-[var(--f-input-px)] py-[calc(2px_+_3_*_var(--hpx))] text-[length:var(--f-label-fs)] font-medium leading-[var(--f-label-lh)] tracking-[0.2px] text-[#0a3e6d] tabular-nums">
                      {distanceFormatter.format(distance)} km each way
                    </p>
                  )}
                </div>
              </div>
            );
          })}
          <button
            type="button"
            disabled={!canAddItem(items.length, LIMITS.itemsPerScope.max)}
            onClick={() => setItems((current) => appendItemWithinLimit(current, empty, LIMITS.itemsPerScope.max))}
            className="flex min-h-[var(--f-add-h)] w-full cursor-pointer items-center justify-center gap-[6px] rounded-[10px] px-[12px] py-[calc(2px_+_6_*_var(--hpx))] text-[length:var(--f-add-fs)] font-medium leading-[1.35] tracking-[0.2px] text-[#0a3e6d] transition hover:bg-[#eaf6fd]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Image src="/figma/plus-12.svg" alt="" width={12} height={12} unoptimized className="size-[calc(10px_+_2_*_var(--tpx))]" />
            <span>Add another flight</span>
          </button>
        </div>
        {errors.scope && items.length > LIMITS.itemsPerScope.max && (
          <p className="mb-2 text-[12px] font-semibold text-coral-700">{errors.scope}</p>
        )}
      </div>
      <CarbonFooter totalKg={previewTotal({ flights: validFlights })} onNext={next} />
    </>
  );
}
