"use client";

import { useEffect, useRef, useState } from "react";
import { haversineKm } from "@/src/lib/calc";
import type { RateCard } from "@/src/lib/ratecard";
import { LIMITS, type Submission } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { ChipGroup } from "../components/ChipGroup";
import { LiveTotal } from "../components/LiveTotal";
import { PlaceField, type Place } from "../components/PlaceField";
import { StickyNav } from "../components/StickyNav";

/**
 * Venue acara, ditawarkan lebih dulu di field "To". GANTI INI TIAP EVENT.
 *
 * Koordinatnya diambil dari Photon (penyedia geocoding yang sama dengan yang dipakai form ini),
 * bukan diketik dari ingatan -- kalau venue berubah, ambil ulang lewat pencarian di form ini
 * atau lewat /api/geocode, jangan mengarang angkanya.
 */
export const EVENT_VENUE = {
  label: "Hotel Indonesia Kempinski, Jalan M.H. Thamrin, Jakarta, Java, Indonesia",
  lat: -6.1952375,
  lng: 106.8221687,
};

type Trip = Submission["ground"][number];

interface Local {
  id: string;
  mode: string; choice: string;
  from: Place | null; to: Place | null;
  km: number | null;
  // true kalau km berasal dari fallback garis lurus (haversine), bukan rute Maps sungguhan --
  // tamu TIDAK PERNAH diminta mengetik jarak sendiri (dulu begitu, dia pasti tidak tahu
  // jaraknya). Lihat efek fetch /api/distance di bawah.
  estimated: boolean;
}

let idSeq = 0;
const makeId = () => `trip-${++idSeq}`;

const empty = (): Local => ({ id: makeId(), mode: "", choice: "", from: null, to: null, km: null, estimated: false });

// Dipakai untuk memulihkan trip yang sudah tersimpan (mis. kembali dari Review) supaya
// isiannya tidak hilang -- lihat catatan di bawah komponen. "manual" cuma tersisa di draft
// LAMA (sebelum fallback otomatis ini ada); diperlakukan sama seperti "haversine" karena
// keduanya sama-sama sudah punya angka final, bukan lagi menunggu isian tamu.
function toLocal(t: Trip): Local {
  return {
    id: makeId(),
    mode: t.mode, choice: t.choice,
    from: { typed: t.originTyped, label: t.originLabel, lat: t.originLatLng.lat, lng: t.originLatLng.lng },
    to: { typed: t.destinationTyped, label: t.destinationLabel, lat: t.destinationLatLng.lat, lng: t.destinationLatLng.lng },
    km: t.oneWayKm,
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
  if (!l.mode || !l.choice || !l.from || !l.to || !l.km || l.km <= 0) return null;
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
  onBack: () => void;
  // Preview instan pakai trip yang SEDANG diisi di layar ini, sebelum Continue ditekan --
  // beda dari draft.data yang cuma ke-update setelah onChange(). Lihat Wizard.tsx.
  previewTotal?: (patch: { ground: Trip[] }) => number;
}

export function Ground({ rateCard, value, onChange, onNext, onBack, previewTotal = () => 0 }: Props) {
  // Isian tersimpan (`value`) dipulihkan lewat toLocal, bukan dibuang -- kalau tidak, kembali
  // ke step ini (mis. dari Review) akan menampilkan trip kosong padahal datanya sudah ada,
  // dan menekan Continue lagi akan menimpa Submission.ground dengan array kosong/salah.
  const [trips, setTrips] = useState<Local[]>(() => (value.length ? value.map(toLocal) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Menandai trip mana yang sedang punya request /api/distance berjalan -- dan UNTUK PASANGAN
  // from/to yang mana -- supaya perubahan state lain (mis. mengetik km manual di trip lain)
  // tidak memicu fetch duplikat selama pasangan from/to-nya belum berubah. Kalau pasangannya
  // berubah (guest klik "Change" dan pilih tujuan lain) selagi request lama masih berjalan,
  // entry di sini akan ditimpa oleh request baru -- lihat pengecekan di bawah.
  const pending = useRef<Map<string, { from: Place; to: Place }>>(new Map());

  const update = (id: string, patch: Partial<Local>) =>
    setTrips((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  // Hitung jarak begitu From dan To terpilih. Kalau routing Maps gagal, JANGAN minta tamu
  // mengetik sendiri (dia pasti tidak tahu jaraknya) -- langsung pakai estimasi garis lurus
  // (haversine, metode yang sama dipakai perhitungan penerbangan), ditandai needs_review di
  // baris sheet-nya. Dikunci per id (bukan index array) supaya penghapusan trip lain tidak
  // membuat hasil jarak nyasar ke trip yang salah setelah index bergeser.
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
      const fallbackKm = Math.round(haversineKm(from, to) * 10) / 10;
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
            return ok ? { ...x, km: data.km!, estimated: false } : { ...x, km: fallbackKm, estimated: true };
          }));
          // Buang pesan "Still working out..." basi yang mungkin tertinggal dari percobaan
          // Continue SEBELUMNYA (waktu km masih null) -- tanpa ini, pesan itu terus nongol
          // berbarengan dengan "≈ X km each way" sampai guest menekan Continue lagi.
          setErrors((e) => {
            if (!(`${t.id}.km` in e)) return e;
            const { [`${t.id}.km`]: _stale, ...rest } = e;
            return rest;
          });
        })
        .catch(() => {
          setTrips((ts) => ts.map((x) =>
            x.id === t.id && samePlace(x.from, requested.from) && samePlace(x.to, requested.to)
              ? { ...x, km: fallbackKm, estimated: true }
              : x));
          setErrors((e) => {
            if (!(`${t.id}.km` in e)) return e;
            const { [`${t.id}.km`]: _stale, ...rest } = e;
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
    trips.forEach((t) => {
      if (!t.mode) e[`${t.id}.mode`] = "Choose how you travelled";
      else if (!t.choice) e[`${t.id}.choice`] = "Choose the fuel";
      if (!t.from) e[`${t.id}.from`] = "Search and choose where you started";
      if (!t.to) e[`${t.id}.to`] = "Search and choose where you went";
      // Batas atas diambil dari schema.ts (bukan disalin) supaya sama persis dengan yang
      // ditegakkan server: tanpa ini, 99999 km lolos di layar dan baru ditolak di Submit
      // sebagai "Invalid input" generik, setelah tamu mengisi seluruh form.
      if (t.km !== null && t.km > LIMITS.oneWayKm.max) {
        // Jarak dari Maps ATAU dari estimasi garis lurus bisa sama-sama melebihi batas
        // server (rute/jarak lintas benua). Ditangkap di sini supaya tamu melihat
        // penyebabnya di trip yang bersangkutan.
        e[`${t.id}.km`] = `That is over ${LIMITS.oneWayKm.max} km — too far for a ground trip`;
      } else if (t.from && t.to && t.km === null) {
        // Jarak belum ada: request /api/distance masih berjalan (atau belum sempat mulai) dan
        // belum juga gagal. Tanpa cabang ini validasi lolos tanpa error, lalu toTrip()
        // mengembalikan null karena km masih null -- trip tamu hilang diam-diam dari submission.
        e[`${t.id}.km`] = "Still working out the distance — try again in a moment";
      }
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    onChange(validTrips);
    onNext();
  }

  const validTrips = trips.map(toTrip).filter((x): x is Trip => x !== null);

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
            <PlaceField label="From" value={t.from} error={errors[`${t.id}.from`]} onChange={(p) => update(t.id, { from: p, km: null, estimated: false })} />
            <PlaceField label="To" value={t.to} error={errors[`${t.id}.to`]} pinnedPlace={EVENT_VENUE}
              onChange={(p) => update(t.id, { to: p, km: null, estimated: false })} />
            {t.km !== null && (
              <p className="-mt-1.5 mb-3.5 text-[13px] text-frost-700">≈ {t.km} km each way{t.estimated ? " (estimated)" : ""}</p>
            )}
            {errors[`${t.id}.km`] && (
              <p className="-mt-2 mb-3.5 text-[13px] font-semibold text-coral-700">{errors[`${t.id}.km`]}</p>
            )}
          </div>
        );
      })}
      <button type="button" onClick={() => setTrips((t) => [...t, empty()])}
        className="mb-1 min-h-12 w-full rounded-2xl border-[1.5px] border-dashed border-frost-400 bg-frost-25 font-semibold text-navy">
        + Add another trip
      </button>
      <StickyNav onBack={onBack} after={<LiveTotal totalKg={previewTotal({ ground: validTrips })} />}>
        <ArrowButton type="button" onClick={next}>Continue</ArrowButton>
      </StickyNav>
    </>
  );
}
