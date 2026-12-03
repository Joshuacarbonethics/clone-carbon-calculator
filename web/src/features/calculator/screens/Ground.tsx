"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { haversineKm } from "@/src/lib/calc";
import type { RateCard } from "@/src/lib/ratecard";
import { LIMITS, type Submission } from "@/src/lib/schema";
import { CarbonFooter } from "../components/CarbonFooter";
import { ChipGroup } from "../components/ChipGroup";
import { appendItemWithinLimit, canAddItem } from "../components/itemLimits";
import { PlaceField, type Place } from "../components/PlaceField";
import { incompleteMessage, useToast } from "../components/Toast";
import { useAutoSaveValidItems } from "../components/useAutoSaveValidItems";

export const EVENT_VENUE = {
  label: "Sheraton Hotel, Jakarta",
  lat: -6.24417,
  lng: 106.78388,
};

type Trip = Submission["ground"][number];

interface Local {
  id: string;
  mode: string; choice: string;
  from: Place | null; to: Place | null;
  km: number | null; estimated: boolean;
}

let idSeq = 0;
const makeId = () => `trip-${++idSeq}`;

const empty = (): Local => ({ id: makeId(), mode: "", choice: "", from: null, to: null, km: null, estimated: false });
const DISTANCE_PENDING_ERROR = "Still working out the distance — try again in a moment";

function roundedHaversineKm(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  // Jarak sangat dekat (< 50 m) akan menjadi 0 bila dibulatkan satu desimal. Schema menuntut
  // angka positif dan toTrip() membuang nol, jadi pertahankan resolusi UI minimum 0,1 km.
  return Math.max(0.1, Math.round(haversineKm(from, to) * 10) / 10);
}

// Dipakai untuk memulihkan trip yang sudah tersimpan (mis. kembali dari Review) supaya
// isiannya tidak hilang -- lihat catatan di bawah komponen.
function toLocal(t: Trip): Local {
  const from = { typed: t.originTyped, label: t.originLabel, lat: t.originLatLng.lat, lng: t.originLatLng.lng };
  const to = { typed: t.destinationTyped, label: t.destinationLabel, lat: t.destinationLatLng.lat, lng: t.destinationLatLng.lng };
  return {
    id: makeId(),
    mode: t.mode, choice: t.choice,
    from,
    to,
    // Draft manual lama tidak boleh sekadar diganti label menjadi haversine: hitung ulang dari
    // koordinat supaya provenance baru sesuai dengan angka yang benar-benar disimpan.
    km: t.distanceSource === "manual" ? roundedHaversineKm(from, to) : t.oneWayKm,
    estimated: t.distanceSource !== "maps",
  };
}

// Identitas pasangan from/to yang unik dalam scope layar ini -- dipakai untuk mendeteksi apakah
// respons /api/distance yang baru resolve masih relevan untuk pilihan trip SAAT INI, atau sudah
// basi karena guest mengganti From/To selagi request itu berjalan.
function samePlace(a: Place | null, b: Place | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.lat === b.lat && a.lng === b.lng && a.label === b.label;
}

function toTrip(l: Local): Trip | null {
  if (!l.mode || !l.choice || !l.from || !l.to || !l.km || l.km <= 0 || l.km > LIMITS.oneWayKm.max) return null;
  return {
    mode: l.mode, choice: l.choice,
    originTyped: l.from.typed, originLabel: l.from.label, originLatLng: { lat: l.from.lat, lng: l.from.lng },
    destinationTyped: l.to.typed, destinationLabel: l.to.label, destinationLatLng: { lat: l.to.lat, lng: l.to.lng },
    oneWayKm: l.km, distanceSource: l.estimated ? "haversine" : "maps",
  };
}

interface Props {
  rateCard: RateCard;
  value: Trip[];
  onChange: (v: Trip[]) => void;
  onNext: () => void;
  onBack?: () => void;
  onRemoveCategory?: () => void;
  previewTotal?: (patch: { ground: Trip[] }) => number;
}

export function Ground({ rateCard, value, onChange, onNext, onRemoveCategory, previewTotal = () => 0 }: Props) {
  // Isian tersimpan (`value`) dipulihkan lewat toLocal, bukan dibuang -- kalau tidak, kembali
  // ke step ini (mis. dari Review) akan menampilkan trip kosong padahal datanya sudah ada,
  // dan menekan Continue lagi akan menimpa Submission.ground dengan array kosong/salah.
  const [trips, setTrips] = useState<Local[]>(() => (value.length ? value.map(toLocal) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { showToast, dismissToast } = useToast();
  // Menandai trip mana yang sedang punya request /api/distance berjalan -- dan UNTUK PASANGAN
  // from/to yang mana -- supaya perubahan state lain (mis. mengetik km manual di trip lain)
  // tidak memicu fetch duplikat selama pasangan from/to-nya belum berubah. Kalau pasangannya
  // berubah (guest klik "Change" dan pilih tujuan lain) selagi request lama masih berjalan,
  // entry di sini akan ditimpa oleh request baru -- lihat pengecekan di bawah.
  const pending = useRef<Map<string, { from: Place; to: Place }>>(new Map());

  const update = (id: string, patch: Partial<Local>) => {
    setTrips((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    setErrors((current) => {
      const nextErrors = { ...current };
      Object.keys(patch).forEach((field) => {
        delete nextErrors[`${id}.${field}`];
      });
      if ("from" in patch || "to" in patch) delete nextErrors[`${id}.km`];
      return nextErrors;
    });
  };

  // Hitung jarak begitu From dan To terpilih. Kalau routing gagal, gunakan estimasi
  // garis lurus otomatis karena tamu biasa tidak mengetahui jarak kilometernya.
  // Dikunci per id (bukan index array) supaya penghapusan trip lain tidak membuat hasil
  // jarak nyasar ke trip yang salah setelah index bergeser.
  useEffect(() => {
    trips.forEach((t) => {
      if (!t.from || !t.to || t.km !== null) return;
      const from = t.from;
      const to = t.to;
      const inFlight = pending.current.get(t.id);
      // Request untuk pasangan from/to yang SAMA sudah berjalan -- jangan duplikasi.
      if (inFlight && samePlace(inFlight.from, from) && samePlace(inFlight.to, to)) return;
      const requested = { from, to };
      pending.current.set(t.id, requested);
      const fallbackKm = roundedHaversineKm(from, to);
      fetch("/api/distance", { method: "POST", body: JSON.stringify({ from, to }) })
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as { km?: number };
          const ok = res.ok && typeof data.km === "number" && data.km > 0;
          // Sebelum menerapkan hasil, pastikan trip ini MASIH punya from/to yang sama dengan
          // yang diminta. Kalau guest sudah ganti pilihan selagi request ini berjalan, respons
          // ini basi -- buang diam-diam. Re-run effect (dipicu oleh perubahan trips saat guest
          // mengganti from/to) sudah menembakkan request baru yang benar untuk pasangan saat ini.
          setTrips((ts) => ts.map((x) => {
            if (x.id !== t.id || !samePlace(x.from, requested.from) || !samePlace(x.to, requested.to)) return x;
            return ok
              ? { ...x, km: data.km!, estimated: false }
              : { ...x, km: fallbackKm, estimated: true };
          }));
          setErrors((current) => {
            if (!(`${t.id}.km` in current)) return current;
            const rest = { ...current };
            delete rest[`${t.id}.km`];
            return rest;
          });
        })
        .catch(() => {
          setTrips((ts) => ts.map((x) =>
            x.id === t.id && samePlace(x.from, requested.from) && samePlace(x.to, requested.to)
              ? { ...x, km: fallbackKm, estimated: true }
              : x));
          setErrors((current) => {
            if (!(`${t.id}.km` in current)) return current;
            const rest = { ...current };
            delete rest[`${t.id}.km`];
            return rest;
          });
        })
        .finally(() => {
          // Hanya bersihkan entry kalau masih menunjuk ke request INI -- kalau sudah ditimpa
          // oleh request yang lebih baru (pasangan from/to berbeda), biarkan entry itu.
          const cur = pending.current.get(t.id);
          if (cur && samePlace(cur.from, requested.from) && samePlace(cur.to, requested.to)) {
            pending.current.delete(t.id);
          }
        });
    });
  }, [trips]);

  function selectMode(id: string, modeId: string) {
    const mode = rateCard.groundModes.find((m) => m.id === modeId)!;
    // Moda berfaktor tunggal: pilihan diset otomatis, pertanyaan bahan bakar tidak muncul.
    update(id, { mode: modeId, choice: mode.choices.length === 1 ? mode.choices[0].id : "" });
  }

  function next() {
    const e: Record<string, string> = {};
    if (trips.length > LIMITS.itemsPerScope.max) {
      e.scope = `Add at most ${LIMITS.itemsPerScope.max} ground trips`;
    }
    trips.forEach((t) => {
      if (!t.mode) e[`${t.id}.mode`] = "Choose how you travelled";
      else if (!t.choice) e[`${t.id}.choice`] = "Choose the fuel";
      if (!t.from) e[`${t.id}.from`] = "Type and choose where you started";
      if (!t.to) e[`${t.id}.to`] = "Type and choose where you went";
      // Batas atas diambil dari schema.ts (bukan disalin) supaya sama persis dengan yang
      // ditegakkan server: tanpa ini, 99999 km lolos di layar dan baru ditolak di Submit
      // sebagai "Invalid input" generik, setelah tamu mengisi seluruh form.
      if (t.km !== null && t.km > LIMITS.oneWayKm.max) {
        // Jarak dari Maps pun bisa melebihi batas server (rute lintas benua). Ditangkap di
        // sini supaya tamu melihat penyebabnya di trip yang bersangkutan.
        e[`${t.id}.km`] = `That is over ${LIMITS.oneWayKm.max} km — too far for a ground trip`;
      } else if (t.from && t.to && t.km === null) {
        // Jarak belum ada: request /api/distance masih berjalan (atau belum sempat mulai) dan
        // belum juga gagal. Tanpa cabang ini validasi lolos tanpa error, lalu toTrip()
        // mengembalikan null karena km masih null -- trip tamu hilang diam-diam dari submission.
        e[`${t.id}.km`] = DISTANCE_PENDING_ERROR;
      }
    });
    setErrors(e);
    if (Object.keys(e).length) {
      showToast(incompleteMessage(e));
      return;
    }
    dismissToast();
    onChange(trips.map(toTrip).filter((x): x is Trip => x !== null));
    onNext();
  }

  const validTrips = useMemo(
    () => trips.map(toTrip).filter((trip): trip is Trip => trip !== null),
    [trips],
  );
  useAutoSaveValidItems(value, validTrips, trips.length, LIMITS.itemsPerScope.max, onChange);

  return (
    <>
      <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col">
        <div className="mb-[calc(2px_+_18_*_var(--hpx))] flex flex-col gap-[calc(2px_+_4_*_var(--hpx))] text-[#403b3c] ultra-short:mb-0">
          <h1 className="f-step-h1 text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#403b3c] ultra-short:sr-only" tabIndex={-1}>
            Land Travel
          </h1>
          <p className="text-[length:calc(11px_+_2_*_var(--tpx))] font-light leading-[calc(14px_+_4_*_var(--tpx))] tracking-[0.14px] text-[#564e50] ultra-short:hidden">
            Enter each trip you made by road. We automatically calculate a round trip based on your starting location.
          </p>
        </div>
        <div className="flex flex-col gap-[var(--f-card-gap)] pb-[calc(4px_+_16_*_var(--hpx))]">
          {trips.map((t, i) => {
            const mode = rateCard.groundModes.find((m) => m.id === t.mode);
            const hasMultipleChoices = Boolean(mode && mode.choices.length > 1);
            return (
              <div key={t.id} className="flex flex-col gap-[var(--f-card-gap)] rounded-[var(--f-card-r)] border border-[#e0e0e0] bg-[#fdfdfd] p-[var(--f-card-p)] shadow-[0_1px_3px_rgba(10,62,109,0.04)]">
                <div className="flex items-center justify-between border-b border-[#f0f0f0] pb-[calc(3px_+_7_*_var(--hpx))]">
                  <h2 className="text-[length:var(--f-label-fs)] font-semibold uppercase leading-[var(--f-label-lh)] tracking-[0.6px] text-[#495f72]">
                    TRIP {i + 1}
                  </h2>
                  <button
                    type="button"
                    className="-my-1 -mr-1.5 cursor-pointer rounded-[4px] px-1.5 py-[calc(0px_+_4_*_var(--hpx))] text-[length:var(--f-label-fs)] font-medium leading-[var(--f-label-lh)] tracking-[0.24px] text-[#0a3e6d] underline underline-offset-2 transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
                    onClick={() => {
                      if (trips.length === 1 && onRemoveCategory) {
                        onRemoveCategory();
                        return;
                      }
                      setTrips((current) => current.length === 1 ? [empty()] : current.filter((item) => item.id !== t.id));
                    }}
                  >
                    Remove
                  </button>
                </div>
                <div className="flex flex-col gap-[var(--f-card-gap)]">
                  <div className="grid grid-cols-1 gap-[var(--f-card-gap)] landscape-ui:grid-cols-2 landscape-ui:items-start landscape-ui:gap-x-[calc(8px_+_12_*_var(--wpx))] landscape-ui:gap-y-[var(--f-card-gap)]">
                    <div className={hasMultipleChoices ? "" : "landscape-ui:col-span-2"}>
                      <ChipGroup
                        legend="How did you travel?"
                        name={`mode-${t.id}`}
                        value={t.mode}
                        error={errors[`${t.id}.mode`]}
                        options={rateCard.groundModes.map((m) => ({ value: m.id, label: m.label }))}
                        onChange={(v) => selectMode(t.id, v)}
                      />
                    </div>
                    {hasMultipleChoices && mode && (
                      <ChipGroup
                        legend="Fuel?"
                        name={`choice-${t.id}`}
                        value={t.choice}
                        error={errors[`${t.id}.choice`]}
                        options={mode.choices.map((c) => ({ value: c.id, label: c.label }))}
                        onChange={(v) => update(t.id, { choice: v })}
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-[var(--f-card-gap)] landscape-ui:grid-cols-2 landscape-ui:items-start landscape-ui:gap-x-[calc(8px_+_12_*_var(--wpx))] landscape-ui:gap-y-[var(--f-card-gap)]">
                    <PlaceField
                      label="From"
                      value={t.from}
                      error={errors[`${t.id}.from`]}
                      onChange={(p) => update(t.id, { from: p, km: null, estimated: false })}
                    />
                    <PlaceField
                      label="To"
                      value={t.to}
                      error={errors[`${t.id}.to`]}
                      pinnedPlace={EVENT_VENUE}
                      onChange={(p) => update(t.id, { to: p, km: null, estimated: false })}
                    />
                  </div>
                  {t.km !== null && (
                    <p className="inline-flex w-fit items-center rounded-[6px] bg-[#f3fbfd] px-[var(--f-input-px)] py-[calc(2px_+_3_*_var(--hpx))] text-[length:var(--f-label-fs)] font-medium leading-[var(--f-label-lh)] tracking-[0.2px] text-[#0a3e6d] tabular-nums">
                      ≈ {t.km} km each way{t.estimated ? " (estimated)" : ""}
                    </p>
                  )}
                  {errors[`${t.id}.km`] && (t.km === null || t.km > LIMITS.oneWayKm.max) && (
                    <p className="text-[length:var(--f-label-fs)] font-semibold leading-[var(--f-label-lh)] text-coral-700">{errors[`${t.id}.km`]}</p>
                  )}
                </div>
              </div>
            );
          })}
          <button
            type="button"
            disabled={!canAddItem(trips.length, LIMITS.itemsPerScope.max)}
            onClick={() => setTrips((current) => appendItemWithinLimit(current, empty, LIMITS.itemsPerScope.max))}
            className="flex min-h-[var(--f-add-h)] w-full cursor-pointer items-center justify-center gap-[6px] rounded-[10px] px-[12px] py-[calc(2px_+_6_*_var(--hpx))] text-[length:var(--f-add-fs)] font-medium leading-[1.35] tracking-[0.2px] text-[#0a3e6d] transition hover:bg-[#eaf6fd]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Image src="/figma/plus-12.svg" alt="" width={12} height={12} unoptimized className="size-[calc(10px_+_2_*_var(--tpx))]" />
            <span>Add another trip</span>
          </button>
        </div>
        {errors.scope && trips.length > LIMITS.itemsPerScope.max && (
          <p className="mb-2 text-[12px] font-semibold text-coral-700">{errors.scope}</p>
        )}
      </div>
      <CarbonFooter totalKg={previewTotal({ ground: validTrips })} onNext={next} />
    </>
  );
}
