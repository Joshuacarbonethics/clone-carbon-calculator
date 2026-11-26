"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import type { RateCard } from "@/src/lib/ratecard";
import { LIMITS, type Submission } from "@/src/lib/schema";
import { CarbonFooter } from "../components/CarbonFooter";
import { ChipGroup } from "../components/ChipGroup";
import { Field } from "../components/Field";
import { appendItemWithinLimit, canAddItem } from "../components/itemLimits";
import { useAutoSaveValidItems } from "../components/useAutoSaveValidItems";

type H = Submission["hotels"][number];
interface Local { id: string; star: string; rooms: string; nights: string }

let idSeq = 0;
const makeId = () => `hotel-${++idSeq}`;
const empty = (): Local => ({ id: makeId(), star: "", rooms: "1", nights: "1" });
const toLocal = (h: H): Local => ({ id: makeId(), star: String(h.star), rooms: String(h.rooms), nights: String(h.nights) });

function toHotel(hotel: Local): H | null {
  const star = Number(hotel.star);
  const rooms = Number(hotel.rooms);
  const nights = Number(hotel.nights);
  if (![2, 3, 4, 5].includes(star)) return null;
  if (!Number.isInteger(rooms) || rooms < LIMITS.rooms.min || rooms > LIMITS.rooms.max) return null;
  if (!Number.isInteger(nights) || nights < LIMITS.nights.min || nights > LIMITS.nights.max) return null;
  return { star: star as H["star"], rooms, nights };
}

interface Props {
  rateCard: RateCard;
  value: H[];
  onChange: (v: H[]) => void;
  onNext: () => void;
  onBack?: () => void;
  onRemoveCategory?: () => void;
  previewTotal?: (patch: { hotels: H[] }) => number;
}

export function Hotel({ rateCard, value, onChange, onNext, onRemoveCategory, previewTotal = () => 0 }: Props) {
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
  const input =
    "h-[38px] w-full rounded-[8px] border border-[#e0e0e0] bg-[#fdfdfd] px-[12px] py-[8px] text-[14px] font-normal leading-[22px] tracking-[0.14px] text-[#403b3c] tabular-nums outline-none transition hover:border-[#0a3e6d]/40 focus:border-[#0a3e6d] focus:shadow-[0px_0px_0px_4px_rgba(157,209,255,0.2),0px_1px_2px_0px_rgba(0,0,0,0.25)] aria-[invalid=true]:border-coral-500";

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
      <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col">
        <div className="mb-[20px] landscape-ui:mb-[16px] landscape-short:mb-[10px] flex flex-col gap-[6px] landscape-short:gap-[4px] text-[#403b3c]">
          <h1 className="text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#403b3c]" tabIndex={-1}>
            Hotel Stays
          </h1>
          <p className="text-[13px] font-light leading-[18px] tracking-[0.14px] text-[#564e50]">
            Enter details of your hotel stays during the event.
          </p>
        </div>
        <div className="flex flex-col gap-[16px] pb-[24px] landscape-ui:pb-[16px]">
          {items.map((h, i) => (
            <div key={h.id} className="flex flex-col gap-[16px] rounded-[12px] border border-[#e0e0e0] bg-[#fdfdfd] p-[20px] shadow-[0_1px_3px_rgba(10,62,109,0.04)] landscape-short:gap-[12px] landscape-short:p-[16px]">
              <div className="flex items-center justify-between border-b border-[#f0f0f0] pb-[10px] landscape-short:pb-[8px]">
                <h2 className="text-[12px] font-semibold uppercase leading-[16px] tracking-[0.6px] text-[#495f72]">
                  STAY {i + 1}
                </h2>
                <button
                  type="button"
                  className="-my-1 -mr-1.5 cursor-pointer rounded-[4px] px-1.5 py-1 text-[12px] font-medium leading-[16px] tracking-[0.24px] text-[#0a3e6d] underline underline-offset-2 transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
                  onClick={() => {
                    if (items.length === 1 && onRemoveCategory) {
                      onRemoveCategory();
                      return;
                    }
                    setItems((current) => current.length === 1 ? [empty()] : current.filter((item) => item.id !== h.id));
                  }}
                >
                  Remove
                </button>
              </div>
              <div className="grid grid-cols-1 gap-[16px] landscape-ui:grid-cols-2 landscape-ui:items-start landscape-ui:gap-[20px] landscape-short:gap-[12px]">
                <ChipGroup
                  legend="Star rating"
                  name={`star-${h.id}`}
                  value={h.star}
                  error={errors[`${h.id}.star`]}
                  options={rateCard.hotel.map((o) => ({ value: String(o.star), label: `${o.star} ★` }))}
                  onChange={(v) => update(h.id, { star: v })}
                />
                <div className="grid grid-cols-2 gap-[12px]">
                  <Field label="Rooms" error={errors[`${h.id}.rooms`]}>
                    {(a) => (
                      <input
                        {...a}
                        type="number"
                        step="1"
                        min={LIMITS.rooms.min}
                        max={LIMITS.rooms.max}
                        inputMode="numeric"
                        className={input}
                        value={h.rooms}
                        onChange={(e) => update(h.id, { rooms: e.target.value })}
                      />
                    )}
                  </Field>
                  <Field label="Nights" error={errors[`${h.id}.nights`]}>
                    {(a) => (
                      <input
                        {...a}
                        type="number"
                        step="1"
                        min={LIMITS.nights.min}
                        max={LIMITS.nights.max}
                        inputMode="numeric"
                        className={input}
                        value={h.nights}
                        onChange={(e) => update(h.id, { nights: e.target.value })}
                      />
                    )}
                  </Field>
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            disabled={!canAddItem(items.length, LIMITS.itemsPerScope.max)}
            onClick={() => setItems((current) => appendItemWithinLimit(current, empty, LIMITS.itemsPerScope.max))}
            className="flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-[6px] rounded-[10px] px-[16px] py-[8px] text-[13px] font-medium leading-[18px] tracking-[0.2px] text-[#0a3e6d] transition hover:bg-[#eaf6fd]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Image src="/figma/plus-12.svg" alt="" width={12} height={12} unoptimized className="size-[12px]" />
            <span>Add another stay</span>
          </button>
        </div>
        {errors.scope && items.length > LIMITS.itemsPerScope.max && (
          <p className="mb-2 text-[12px] font-semibold text-coral-700">{errors.scope}</p>
        )}
      </div>
      <CarbonFooter totalKg={previewTotal({ hotels: validHotels })} onNext={next} />
    </>
  );
}
