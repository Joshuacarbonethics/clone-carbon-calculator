"use client";

import { useState } from "react";
import type { RateCard } from "@/src/lib/ratecard";
import { LIMITS, type Submission } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { ChipGroup } from "../components/ChipGroup";
import { Field } from "../components/Field";
import { LiveTotal } from "../components/LiveTotal";
import { StickyNav } from "../components/StickyNav";

type H = Submission["hotels"][number];
interface Local { id: string; city: string; star: string; rooms: string; nights: string }

let idSeq = 0;
const makeId = () => `hotel-${++idSeq}`;
const empty = (): Local => ({ id: makeId(), city: "", star: "", rooms: "1", nights: "1" });
const toLocal = (h: H): Local => ({ id: makeId(), city: h.city, star: String(h.star), rooms: String(h.rooms), nights: String(h.nights) });

// Cuma valid kalau LOLOS batas rooms/nights yang sama dengan next() -- draft yang belum
// lengkap/di luar batas tidak ikut masuk preview, sama seperti tidak akan lolos Continue.
function toHotel(h: Local): H | null {
  const rooms = Number(h.rooms);
  const nights = Number(h.nights);
  if (!h.city.trim() || !h.star) return null;
  if (!Number.isInteger(rooms) || rooms < LIMITS.rooms.min || rooms > LIMITS.rooms.max) return null;
  if (!Number.isInteger(nights) || nights < LIMITS.nights.min || nights > LIMITS.nights.max) return null;
  return { city: h.city.trim(), star: Number(h.star) as 2 | 3 | 4 | 5, rooms, nights };
}

interface Props {
  rateCard: RateCard; value: H[]; onChange: (v: H[]) => void; onNext: () => void; onBack: () => void;
  // Preview instan pakai stay yang SEDANG diisi di layar ini, sebelum Continue ditekan.
  previewTotal?: (patch: { hotels: H[] }) => number;
}

export function Hotel({ rateCard, value, onChange, onNext, onBack, previewTotal = () => 0 }: Props) {
  const [items, setItems] = useState<Local[]>(() => (value.length ? value.map(toLocal) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const update = (id: string, p: Partial<Local>) => setItems((x) => x.map((it) => (it.id === id ? { ...it, ...p } : it)));
  const input = "h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500";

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
    onChange(validHotels);
    onNext();
  }

  const validHotels = items.map(toHotel).filter((x): x is H => x !== null);

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>Hotel stays</h1>
      <p className="mb-4 text-[15px] text-label">Add each hotel where you stayed for this event.</p>
      {items.map((h, i) => (
        <div key={h.id} className="mb-3.5 rounded-2xl border border-frost-300 bg-white p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-frost-700">Stay {i + 1}</h2>
            {items.length > 1 && (
              <button type="button" className="text-sm font-semibold text-navy underline" onClick={() => setItems((x) => x.filter((y) => y.id !== h.id))}>
                Remove
              </button>
            )}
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
      <button type="button" onClick={() => setItems((x) => [...x, empty()])}
        className="mb-1 min-h-12 w-full rounded-2xl border-[1.5px] border-dashed border-frost-400 bg-frost-25 font-semibold text-navy">
        + Add another stay
      </button>
      <StickyNav onBack={onBack} after={<LiveTotal totalKg={previewTotal({ hotels: validHotels })} />}>
        <ArrowButton type="button" onClick={next}>Continue</ArrowButton>
      </StickyNav>
    </>
  );
}
