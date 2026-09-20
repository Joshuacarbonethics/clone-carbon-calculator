"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

// Dynamic + ssr:false wajib -- leaflet menyentuh `window` di level modul (bukan cuma di dalam
// komponen), jadi kalau MapPicker diimport statis, Next tetap meng-eval modul itu saat SSR
// (walau "use client") dan crash "window is not defined". Ini bikin bundle-nya lepas total
// dari render server, baru dimuat di browser pas benar-benar dipakai.
const MapPicker = dynamic(() => import("./MapPicker").then((m) => m.MapPicker), { ssr: false });

export interface Place { typed: string; label: string; lat: number; lng: number }

interface Props {
  label: string;
  value: Place | null;
  onChange: (p: Place | null) => void;
  error?: string;
  /**
   * Tempat yang ditawarkan lebih dulu begitu field diklik, selagi tamu belum mengetik apa pun --
   * dipakai untuk venue acara di field "To". Hampir semua tamu menuju tempat yang sama, jadi
   * menyuruh mereka mengetik alamat identik itu kerja sia-sia, dan tiap orang bisa memilih titik
   * yang sedikit berbeda sehingga jaraknya tidak konsisten antar kiriman.
   */
  pinnedPlace?: { label: string; lat: number; lng: number };
}

const MIN_CHARS = 3;
const DEBOUNCE_MS = 300;
// Ditampilin cuma setelah Photon MAUPUN Google gagal -- nunjuk ke jalan keluar yang beneran ada
// ("Search on map"), bukan istilah teknis ("Lookup unavailable") yang bikin tamu buntu.
const FAILED_MSG = 'Couldn\'t search automatically — try "Search on map" instead';

export function PlaceField({ label, value, onChange, error, pinnedPlace }: Props) {
  const [q, setQ] = useState(value?.typed ?? "");
  const [focused, setFocused] = useState(false);
  const [cands, setCands] = useState<{ label: string; lat: number; lng: number }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [usedGoogle, setUsedGoogle] = useState(false);
  const [showMap, setShowMap] = useState(false);
  // Penanda request TERAKHIR yang masih relevan. Dipakai buat dua hal: debounce yang menembak
  // fetch baru sebelum yang lama sempat resolve, dan "Search more" yang bisa nyusul sementara
  // pencarian otomatis masih berjalan. Respons yang bukan dari request seq TERKINI dibuang diam.
  const seqRef = useRef(0);
  // runSearch eskalasi ke dirinya sendiri (Photon 0 hasil -> coba Google) -- referensi lewat ref
  // ini (bukan manggil nama `runSearch` langsung dari dalam definisinya) supaya tidak kena
  // react-hooks/immutability ("accessed before it is declared") pada useCallback di bawah.
  const runSearchRef = useRef<(query: string, provider?: "google") => Promise<void>>(async () => {});

  // useCallback([]) sengaja -- semua yang dipakai di dalam ini cuma parameter atau setter
  // useState (stabil dijamin React), jadi identitasnya bisa distabilkan tanpa dependency apa
  // pun. Ini yang bikin runSearch aman dimasukkan ke deps effect debounce di bawah.
  const runSearch = useCallback(async (query: string, provider?: "google") => {
    const mySeq = ++seqRef.current;
    if (provider) setUsedGoogle(true);
    setLoading(true);
    setMsg("");
    try {
      const body: Record<string, string> = { query };
      if (provider) body.provider = provider;
      const res = await fetch("/api/geocode", { method: "POST", body: JSON.stringify(body) });
      if (mySeq !== seqRef.current) return;
      const data = (await res.json()) as { candidates: { label: string; lat: number; lng: number }[]; error?: string };
      const notFound = res.ok && data.candidates.length === 0;
      if (!res.ok || notFound) {
        setCands(notFound ? [] : null);
        // Photon nggak nemu APAPUN alasannya (kosong ATAU error/timeout) -- otomatis eskalasi ke
        // Google (Apps Script) dulu tanpa nunggu klik "Search more", biar tamu nggak mentok cuma
        // gara-gara satu provider lagi bermasalah. Pesan cuma ditampilin kalau ini SUDAH percobaan
        // terakhir (provider google) -- daripada nge-flash "Not found"/error sesaat lalu ketutup
        // "Searching..." lagi selagi Google dicoba.
        if (!provider) void runSearchRef.current(query, "google");
        else setMsg(notFound ? "Not found, try a more specific address" : FAILED_MSG);
      }
      else if (provider) {
        // "Search more" nambah di bawah hasil Photon yang sudah ada, bukan mengganti/reset --
        // biar kelihatan satu daftar yang nyambung, bukan ganti tampilan yang bikin tamu bingung
        // (hasil sebelumnya yang sudah dilihat mendadak hilang).
        setCands((prev) => [...(prev ?? []), ...data.candidates]);
      }
      else setCands(data.candidates);
    } catch {
      if (mySeq !== seqRef.current) return;
      if (!provider) void runSearchRef.current(query, "google");
      else setMsg(FAILED_MSG);
    } finally {
      if (mySeq === seqRef.current) setLoading(false);
    }
  }, []);
  // Sinkronisasi ref di effect, bukan langsung di body render -- nulis ref selagi render
  // dilarang (bisa bikin komponen tidak update sesuai ekspektasi).
  useEffect(() => { runSearchRef.current = runSearch; }, [runSearch]);

  useEffect(() => {
    if (value) return;
    const query = q.trim();
    if (query.length < MIN_CHARS) return;
    const timer = setTimeout(() => { void runSearch(query); }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [q, value, runSearch]);

  function onType(v: string) {
    setQ(v);
    setCands(null);
    setMsg("");
    setUsedGoogle(false);
  }

  async function handleMapPick(lat: number, lng: number) {
    setShowMap(false);
    const fallback = `Map point (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    try {
      const res = await fetch("/api/geocode", { method: "POST", body: JSON.stringify({ lat, lng }) });
      const data = (await res.json().catch(() => ({}))) as { candidate?: { label: string } | null; error?: string };
      // `error` (rate limit / lookup gagal) beda dari "genuinely tidak ada nama tempat di situ" --
      // keduanya sama-sama fallback ke koordinat, tapi yang pertama layak di-log biar kelihatan
      // di console kalau titik yang JELAS punya nama (mis. tengah kota) malah jatuh ke koordinat.
      if (data.error) console.warn(`[map-pick] reverse geocode gagal: ${data.error}`);
      onChange({ typed: "", label: data.candidate?.label ?? fallback, lat, lng });
    } catch {
      onChange({ typed: "", label: fallback, lat, lng });
    }
  }

  if (value) {
    return (
      <div className="mb-4">
        <span className="mb-1.5 block text-sm font-semibold text-label">{label}</span>
        <div className="flex items-center justify-between gap-2.5 rounded-xl bg-frost-50 px-3 py-2 text-sm">
          <span>{value.label}</span>
          <button type="button" className="font-semibold text-navy underline"
            onClick={() => { onChange(null); setCands(null); setMsg(""); setUsedGoogle(false); }}>
            Change
          </button>
        </div>
      </div>
    );
  }

  const shown = error || msg;
  // Ditawarkan hanya selagi field difokus dan tamu belum mengetik apa pun. Begitu ia mengetik,
  // hasil pencarian yang mengambil alih -- venue tidak boleh menutupi apa yang sedang dicari.
  const pinned = pinnedPlace && focused && !q.trim() && !cands ? pinnedPlace : null;
  return (
    <div className="mb-4">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className={`text-sm font-semibold ${shown ? "text-coral-700" : "text-label"}`}>{label}</label>
        <button type="button" onClick={() => setShowMap(true)}
          className="flex items-center gap-1 text-sm font-semibold text-navy underline">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
            strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none">
            <path d="M9 20 4 18V4l5 2 6-2 5 2v14l-5-2-6 2Z" />
            <path d="M9 6v14M15 4v14" />
          </svg>
          Search on map
        </button>
      </div>
      <input aria-label={label} value={q} placeholder="Address, building or area" autoComplete="off"
        aria-invalid={shown ? true : undefined}
        onChange={(e) => onType(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500" />
      {loading && <p className="mt-1.5 text-[13px] text-frost-700">Searching…</p>}
      {shown && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{shown}</p>}
      {pinned && (
        // onMouseDown di-preventDefault supaya blur input tidak menutup daftar ini SEBELUM
        // klik tombolnya sempat terdaftar -- pola yang sama dipakai AirportSelect.
        <div className="mt-2 overflow-hidden rounded-xl border border-frost-300" onMouseDown={(e) => e.preventDefault()}>
          <button type="button"
            onClick={() => onChange({ typed: "", label: pinned.label, lat: pinned.lat, lng: pinned.lng })}
            className="block w-full px-3.5 py-3 text-left text-sm leading-snug">
            {pinned.label}
          </button>
        </div>
      )}
      {cands && (
        <div className="mt-2 overflow-hidden rounded-xl border border-frost-300">
          {cands.map((c) => (
            <button key={`${c.label}-${c.lat}-${c.lng}`} type="button"
              onClick={() => onChange({ typed: q, label: c.label, lat: c.lat, lng: c.lng })}
              className="block w-full border-t border-frost-200 px-3.5 py-3 text-left text-sm leading-snug first:border-t-0">
              {c.label}
            </button>
          ))}
          {!usedGoogle && (
            <button type="button" onClick={() => void runSearch(q.trim(), "google")} disabled={loading}
              className="flex w-full items-center gap-2 border-t border-frost-200 px-3.5 py-3 text-left text-sm font-semibold text-navy first:border-t-0 disabled:opacity-60">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}
                strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none">
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              Search more
            </button>
          )}
        </div>
      )}
      {showMap && <MapPicker onPick={handleMapPick} onClose={() => setShowMap(false)} />}
    </div>
  );
}
