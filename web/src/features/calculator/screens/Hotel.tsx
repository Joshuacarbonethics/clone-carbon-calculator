"use client";

import { useMemo, useState } from "react";
import type { RateCard } from "@/src/lib/ratecard";
import { LIMITS, type Submission } from "@/src/lib/schema";
import { CarbonFooter } from "../components/CarbonFooter";
import { ChipGroup } from "../components/ChipGroup";
import { Field } from "../components/Field";
import { appendItemWithinLimit, canAddItem } from "../components/itemLimits";
import { useAutoSaveValidItems } from "../components/useAutoSaveValidItems";

type H = Submission["hotels"][number];
interface Local { id: string; city: string; star: string; rooms: string; nights: string }

let idSeq = 0;
const makeId = () => `hotel-${++idSeq}`;
const empty = (): Local => ({ id: makeId(), city: "", star: "", rooms: "1", nights: "1" });
const toLocal = (h: H): Local => ({ id: makeId(), city: h.city, star: String(h.star), rooms: String(h.rooms), nights: String(h.nights) });

function toHotel(hotel: Local): H | null {
  const star = Number(hotel.star);
  const rooms = Number(hotel.rooms);
  const nights = Number(hotel.nights);
  if (!hotel.city.trim() || ![2, 3, 4, 5].includes(star)) return null;
  if (!Number.isInteger(rooms) || rooms < LIMITS.rooms.min || rooms > LIMITS.rooms.max) return null;
  if (!Number.isInteger(nights) || nights < LIMITS.nights.min || nights > LIMITS.nights.max) return null;
  return { city: hotel.city.trim(), star: star as H["star"], rooms, nights };
}

interface Props {
  rateCard: RateCard;
  value: H[];
  onChange: (v: H[]) => void;
  onNext: () => void;
  onBack?: () => void;
  previewTotal?: (patch: { hotels: H[] }) => number;
}

export function Hotel({ rateCard, value, onChange, onNext, previewTotal = () => 0 }: Props) {
  const [items, setItems] = useState<Local[]>(() => (value.length ? value.map(toLocal) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const update = (id: string, p: Partial<Local>) => {
    setItems((x) => x.map((it) => (it.id === id ? { ...it, ...p } : it)));
    setErrors((current) => {
      const nextErrors = { ...current };
      Object.keys(p).forEach((field) => delete nextErrors[`${id}.${field}`]);
      return nextErrors;
    });
  };
  const input = "h-9 w-full rounded-md border border-line px-3 text-[11px] aria-[invalid=true]:border-coral-500";

  // Batasnya diambil dari schema.ts, bukan disalin: batas klien yang lebih longgar
  // (mis. menerima 2,5 kamar atau 9999 malam) baru ketahuan di langkah Submit sebagai
  // pesan "Invalid input" generik tanpa menunjuk field mana yang salah.
  function countError(raw: string, { min, max }: { min: number; max: number }): string {
    const n = Number(raw);
    if (!raw.trim() || !Number.isInteger(n)) return `Enter a whole number from ${min} to ${max}`;
    if (n < min) return `At least ${min}`;
    if (n > max) return `At most ${max}`;
    return "";
  }

  function next() {
    const e: Record<string, string> = {};
    if (items.length > LIMITS.itemsPerScope.max) {
      e.scope = `Add at most ${LIMITS.itemsPerScope.max} hotel stays`;
    }
    items.forEach((h) => {
      if (!h.city.trim()) e[`${h.id}.city`] = "Enter the city";
      if (!h.star) e[`${h.id}.star`] = "Choose a star rating";
      const rooms = countError(h.rooms, LIMITS.rooms);
      const nights = countError(h.nights, LIMITS.nights);
      if (rooms) e[`${h.id}.rooms`] = rooms;
      if (nights) e[`${h.id}.nights`] = nights;
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    onChange(items.map(toHotel).filter((hotel): hotel is H => hotel !== null));
    onNext();
  }

  const validHotels = useMemo(
    () => items.map(toHotel).filter((hotel): hotel is H => hotel !== null),
    [items],
  );
  useAutoSaveValidItems(value, validHotels, items.length, LIMITS.itemsPerScope.max, onChange);

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-medium tracking-tight text-label" tabIndex={-1}>Hotel Stays</h1>
          <p className="mt-1 text-[10px] text-muted">Add each hotel where you stayed for this event.</p>
        </div>
        <button
          type="button"
          disabled={!canAddItem(items.length, LIMITS.itemsPerScope.max)}
          onClick={() => setItems((current) => appendItemWithinLimit(current, empty, LIMITS.itemsPerScope.max))}
          className="shrink-0 pb-0.5 text-[10px] font-medium text-navy disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span aria-hidden>+</span> Add another stay
        </button>
      </div>
      {items.map((h, i) => (
        <div key={h.id} className="mb-3 rounded-[10px] border border-line bg-white p-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[10px] font-medium uppercase tracking-[0.04em] text-frost-700">Stay {i + 1}</h2>
            <button
              type="button"
              className="text-[10px] font-medium text-navy underline underline-offset-2"
              onClick={() => setItems((current) => current.length === 1 ? [empty()] : current.filter((item) => item.id !== h.id))}
            >
              Remove
            </button>
          </div>
          <Field label="City" error={errors[`${h.id}.city`]}>
            {(a) => <input {...a} className={input} value={h.city} onChange={(e) => update(h.id, { city: e.target.value })} />}
          </Field>
          <ChipGroup legend="Star rating" name={`star-${h.id}`} value={h.star} error={errors[`${h.id}.star`]}
            options={rateCard.hotel.map((o) => ({ value: String(o.star), label: `${o.star} ★` }))}
            onChange={(v) => update(h.id, { star: v })} />
          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Rooms" error={errors[`${h.id}.rooms`]}>
                {(a) => <input {...a} type="number" step="1" min={LIMITS.rooms.min} max={LIMITS.rooms.max} inputMode="numeric" className={input} value={h.rooms} onChange={(e) => update(h.id, { rooms: e.target.value })} />}
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Nights" error={errors[`${h.id}.nights`]}>
                {(a) => <input {...a} type="number" step="1" min={LIMITS.nights.min} max={LIMITS.nights.max} inputMode="numeric" className={input} value={h.nights} onChange={(e) => update(h.id, { nights: e.target.value })} />}
              </Field>
            </div>
          </div>
        </div>
      ))}
      {errors.scope && items.length > LIMITS.itemsPerScope.max && (
        <p className="mb-2 text-[13px] font-semibold text-coral-700">{errors.scope}</p>
      )}
      <CarbonFooter totalKg={previewTotal({ hotels: validHotels })} onNext={next} />
    </>
  );
}
