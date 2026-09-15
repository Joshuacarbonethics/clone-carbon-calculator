"use client";

import { useEffect, useRef, useState } from "react";
import type { RateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { ChipGroup } from "../components/ChipGroup";
import { PlaceField, type Place } from "../components/PlaceField";
import { StickyNav } from "../components/StickyNav";

type Trip = Submission["ground"][number];

interface Local {
  id: string;
  mode: string; choice: string;
  from: Place | null; to: Place | null;
  km: number | null; manualKm: string; distanceFailed: boolean;
}

let idSeq = 0;
const makeId = () => `trip-${++idSeq}`;

const empty = (): Local => ({ id: makeId(), mode: "", choice: "", from: null, to: null, km: null, manualKm: "", distanceFailed: false });

// Dipakai untuk memulihkan trip yang sudah tersimpan (mis. kembali dari Review) supaya
// isiannya tidak hilang -- lihat catatan di bawah komponen.
function toLocal(t: Trip): Local {
  const manual = t.distanceSource === "manual";
  return {
    id: makeId(),
    mode: t.mode, choice: t.choice,
    from: { typed: t.originTyped, label: t.originLabel, lat: t.originLatLng.lat, lng: t.originLatLng.lng },
    to: { typed: t.destinationTyped, label: t.destinationLabel, lat: t.destinationLatLng.lat, lng: t.destinationLatLng.lng },
    km: manual ? null : t.oneWayKm,
    manualKm: manual ? String(t.oneWayKm) : "",
    distanceFailed: manual,
  };
}

function toTrip(l: Local): Trip | null {
  const km = l.distanceFailed ? Number(l.manualKm) : l.km;
  if (!l.mode || !l.choice || !l.from || !l.to || !km || km <= 0) return null;
  return {
    mode: l.mode, choice: l.choice,
    originTyped: l.from.typed, originLabel: l.from.label, originLatLng: { lat: l.from.lat, lng: l.from.lng },
    destinationTyped: l.to.typed, destinationLabel: l.to.label, destinationLatLng: { lat: l.to.lat, lng: l.to.lng },
    oneWayKm: km, distanceSource: l.distanceFailed ? "manual" : "maps",
  };
}

interface Props {
  rateCard: RateCard;
  value: Trip[];
  onChange: (v: Trip[]) => void;
  onNext: () => void;
  onBack: () => void;
}

export function Ground({ rateCard, value, onChange, onNext, onBack }: Props) {
  // Isian tersimpan (`value`) dipulihkan lewat toLocal, bukan dibuang -- kalau tidak, kembali
  // ke step ini (mis. dari Review) akan menampilkan trip kosong padahal datanya sudah ada,
  // dan menekan Continue lagi akan menimpa Submission.ground dengan array kosong/salah.
  const [trips, setTrips] = useState<Local[]>(() => (value.length ? value.map(toLocal) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Menandai trip mana yang sedang punya request /api/distance berjalan, supaya perubahan
  // state lain (mis. mengetik km manual di trip lain) tidak memicu fetch duplikat untuk
  // trip yang requestnya belum selesai.
  const pending = useRef<Set<string>>(new Set());

  const update = (id: string, patch: Partial<Local>) =>
    setTrips((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  // Hitung jarak begitu From dan To terpilih. Kalau gagal, tawarkan isian km manual.
  // Dikunci per id (bukan index array) supaya penghapusan trip lain tidak membuat hasil
  // jarak nyasar ke trip yang salah setelah index bergeser.
  useEffect(() => {
    trips.forEach((t) => {
      if (!t.from || !t.to || t.km !== null || t.distanceFailed || pending.current.has(t.id)) return;
      pending.current.add(t.id);
      fetch("/api/distance", { method: "POST", body: JSON.stringify({ from: t.from, to: t.to }) })
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as { km?: number };
          if (res.ok && typeof data.km === "number" && data.km > 0) update(t.id, { km: data.km });
          else update(t.id, { distanceFailed: true });
        })
        .catch(() => update(t.id, { distanceFailed: true }))
        .finally(() => pending.current.delete(t.id));
    });
  }, [trips]);

  function selectMode(id: string, modeId: string) {
    const mode = rateCard.groundModes.find((m) => m.id === modeId)!;
    // Moda berfaktor tunggal: pilihan diset otomatis, pertanyaan bahan bakar tidak muncul.
    update(id, { mode: modeId, choice: mode.choices.length === 1 ? mode.choices[0].id : "" });
  }

  function next() {
    const e: Record<string, string> = {};
    trips.forEach((t) => {
      if (!t.mode) e[`${t.id}.mode`] = "Choose how you travelled";
      else if (!t.choice) e[`${t.id}.choice`] = "Choose the fuel";
      if (!t.from) e[`${t.id}.from`] = "Search and choose where you started";
      if (!t.to) e[`${t.id}.to`] = "Search and choose where you went";
      if (t.distanceFailed && !(Number(t.manualKm) > 0)) e[`${t.id}.km`] = "Enter an estimated distance";
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    onChange(trips.map(toTrip).filter((x): x is Trip => x !== null));
    onNext();
  }

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>Ground trips</h1>
      <p className="mb-4 text-[15px] text-label">Add each trip you made by road.</p>
      {trips.map((t, i) => {
        const mode = rateCard.groundModes.find((m) => m.id === t.mode);
        return (
          <div key={t.id} className="mb-3.5 rounded-2xl border border-frost-300 bg-white p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-frost-700">Trip {i + 1}</h2>
              {trips.length > 1 && (
                <button type="button" className="text-sm font-semibold text-navy underline" onClick={() => setTrips((x) => x.filter((y) => y.id !== t.id))}>
                  Remove
                </button>
              )}
            </div>
            <ChipGroup legend="How did you travel?" name={`mode-${t.id}`} value={t.mode} error={errors[`${t.id}.mode`]}
              options={rateCard.groundModes.map((m) => ({ value: m.id, label: m.label }))}
              onChange={(v) => selectMode(t.id, v)} />
            {mode && mode.choices.length > 1 && (
              <ChipGroup legend="Fuel" name={`choice-${t.id}`} value={t.choice} error={errors[`${t.id}.choice`]}
                options={mode.choices.map((c) => ({ value: c.id, label: c.label }))}
                onChange={(v) => update(t.id, { choice: v })} />
            )}
            <PlaceField label="From" value={t.from} error={errors[`${t.id}.from`]} onChange={(p) => update(t.id, { from: p, km: null, distanceFailed: false })} />
            <PlaceField label="To" value={t.to} error={errors[`${t.id}.to`]} onChange={(p) => update(t.id, { to: p, km: null, distanceFailed: false })} />
            {t.km !== null && <p className="-mt-1.5 mb-3.5 text-[13px] text-frost-700">≈ {t.km} km each way</p>}
            {t.distanceFailed && (
              <div className="mb-4">
                <label htmlFor={`km-${t.id}`} className="mb-1.5 block text-sm font-semibold text-label">Estimated distance (km, one way)</label>
                <p className="mb-2 text-[13px] text-muted">We couldn’t calculate it automatically. Our team will review this trip.</p>
                <input id={`km-${t.id}`} type="number" inputMode="decimal" min="0.1" value={t.manualKm}
                  onChange={(e) => update(t.id, { manualKm: e.target.value })}
                  aria-invalid={errors[`${t.id}.km`] ? true : undefined}
                  className="h-[46px] w-32 rounded-xl border border-line px-3.5 aria-[invalid=true]:border-coral-500" />
                {errors[`${t.id}.km`] && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{errors[`${t.id}.km`]}</p>}
              </div>
            )}
          </div>
        );
      })}
      <button type="button" onClick={() => setTrips((t) => [...t, empty()])}
        className="mb-1 min-h-12 w-full rounded-2xl border-[1.5px] border-dashed border-frost-400 bg-frost-25 font-semibold text-navy">
        + Add another trip
      </button>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
