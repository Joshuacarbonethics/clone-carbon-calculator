"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState } from "react";

// Dynamic + ssr:false wajib -- leaflet menyentuh `window` di level modul (bukan cuma di dalam
// komponen), jadi kalau MapPicker diimport statis, Next tetap meng-eval modul itu saat SSR
// (walau "use client") dan crash "window is not defined". Ini bikin bundle-nya lepas total
// dari render server, baru dimuat di browser pas benar-benar dipakai.
const MapPicker = dynamic(() => import("./MapPicker").then((module) => module.MapPicker), { ssr: false });

export interface Place { typed: string; label: string; lat: number; lng: number }

interface Props {
  label: string;
  value: Place | null;
  onChange: (place: Place | null) => void;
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
const FAILED_MSG = 'Couldn\'t search automatically — try "Search on map" instead';

export function PlaceField({ label, value, onChange, error, pinnedPlace }: Props) {
  const [query, setQuery] = useState(value?.typed ?? "");
  const [focused, setFocused] = useState(false);
  const [candidates, setCandidates] = useState<{ label: string; lat: number; lng: number }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [usedGoogle, setUsedGoogle] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const sequence = useRef(0);
  const changeRef = useRef<HTMLButtonElement>(null);
  const runSearchRef = useRef<(nextQuery: string, provider?: "google") => Promise<void>>(async () => {});
  const inputId = useId();

  const runSearch = useCallback(async (nextQuery: string, provider?: "google") => {
    const requestId = ++sequence.current;
    if (provider) setUsedGoogle(true);
    setLoading(true);
    setMessage("");

    try {
      const body: Record<string, string> = { query: nextQuery };
      if (provider) body.provider = provider;
      const response = await fetch("/api/geocode", { method: "POST", body: JSON.stringify(body) });
      if (requestId !== sequence.current) return;

      const data = (await response.json()) as {
        candidates: { label: string; lat: number; lng: number }[];
        error?: string;
      };
      if (requestId !== sequence.current) return;
      const notFound = response.ok && data.candidates.length === 0;

      if (!response.ok || notFound) {
        setCandidates(notFound ? [] : null);
        if (!provider) void runSearchRef.current(nextQuery, "google");
        else setMessage(notFound ? "Not found, try a more specific address" : FAILED_MSG);
      } else if (provider) {
        setCandidates((current) => [...(current ?? []), ...data.candidates]);
      } else {
        setCandidates(data.candidates);
      }
    } catch {
      if (requestId !== sequence.current) return;
      if (!provider) void runSearchRef.current(nextQuery, "google");
      else setMessage(FAILED_MSG);
    } finally {
      if (requestId === sequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearchRef.current = runSearch;
  }, [runSearch]);

  useEffect(() => {
    if (value) return;
    const normalized = query.trim();
    if (normalized.length < MIN_CHARS) return;

    const timer = window.setTimeout(() => {
      void runSearch(normalized);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, value, runSearch]);

  function onType(nextQuery: string) {
    sequence.current += 1;
    setShowMap(false);
    setQuery(nextQuery);
    setCandidates(null);
    setLoading(false);
    setMessage("");
    setUsedGoogle(false);
  }

  async function handleMapPick(lat: number, lng: number) {
    const requestId = ++sequence.current;
    const fallback = `Map point (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

    try {
      const response = await fetch("/api/geocode", { method: "POST", body: JSON.stringify({ lat, lng }) });
      const data = (await response.json().catch(() => ({}))) as { candidate?: { label: string } | null; error?: string };
      if (requestId !== sequence.current) return;
      if (data.error) console.warn(`[map-pick] reverse geocode failed: ${data.error}`);
      onChange({ typed: "", label: data.candidate?.label ?? fallback, lat, lng });
    } catch {
      if (requestId !== sequence.current) return;
      onChange({ typed: "", label: fallback, lat, lng });
    } finally {
      if (requestId === sequence.current) {
        setShowMap(false);
        window.setTimeout(() => changeRef.current?.focus(), 0);
      }
    }
  }

  function closeMap() {
    sequence.current += 1;
    setShowMap(false);
  }

  function selectCandidate(candidate: { label: string; lat: number; lng: number }) {
    sequence.current += 1;
    setShowMap(false);
    setLoading(false);
    onChange({ typed: query, ...candidate });
    window.setTimeout(() => changeRef.current?.focus(), 0);
  }

  if (value) {
    return (
      <div className="w-full">
        <span className="mb-[6px] block text-[12px] font-semibold leading-[16px] tracking-[0.36px] text-[#2a2728]">
          {label}
        </span>
        <div className="flex min-h-[38px] items-center justify-between gap-[8px] rounded-[8px] bg-[#eaf6fd] px-[12px] py-[8px]">
          <span className="min-w-0 flex-1 truncate text-[14px] font-normal leading-[22px] tracking-[0.14px] text-[#403b3c]">
            {value.label}
          </span>
          <button
            ref={changeRef}
            type="button"
            className="shrink-0 cursor-pointer text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#0a3e6d] underline underline-offset-2"
            onClick={() => {
              onChange(null);
              setCandidates(null);
              setMessage("");
              setUsedGoogle(false);
            }}
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  const shown = error || message;
  const pinned = pinnedPlace && focused && !query.trim() && !candidates ? pinnedPlace : null;
  return (
    <div
      className="w-full"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setFocused(false);
      }}
    >
      <div className="mb-[6px] flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className={`text-[12px] font-semibold leading-[16px] tracking-[0.36px] ${shown ? "text-coral-700" : "text-[#2a2728]"}`}
        >
          {label}
        </label>
        <button
          type="button"
          onClick={() => setShowMap(true)}
          className="flex items-center gap-1 text-[10px] font-medium text-navy underline underline-offset-2"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="shrink-0"
          >
            <path d="M9 20 4 18V4l5 2 6-2 5 2v14l-5-2-6 2Z" />
            <path d="M9 6v14M15 4v14" />
          </svg>
          Search on map
        </button>
      </div>
      <input
        id={inputId}
        aria-label={label}
        value={query}
        placeholder="Address, building or area"
        autoComplete="off"
        aria-invalid={shown ? true : undefined}
        onChange={(event) => onType(event.target.value)}
        onFocus={() => setFocused(true)}
        className="h-[38px] w-full rounded-[8px] border border-[#e0e0e0] bg-[#fdfdfd] px-[12px] py-[8px] text-[14px] font-normal leading-[22px] tracking-[0.14px] text-[#403b3c] outline-none transition focus:border-[#0a3e6d] focus:shadow-[0px_0px_0px_4px_rgba(157,209,255,0.2),0px_1px_2px_0px_rgba(0,0,0,0.25)] aria-[invalid=true]:border-coral-500"
      />

      {loading && <p role="status" aria-live="polite" className="mt-1.5 text-[11px] text-frost-700">Searching…</p>}
      {shown && <p role="status" aria-live="polite" className="mt-1.5 text-[11px] font-semibold text-coral-700">{shown}</p>}

      {pinned && (
        <div
          className="mt-2 overflow-hidden rounded-lg border border-frost-300 bg-white"
          onMouseDown={(event) => event.preventDefault()}
        >
          <button
            type="button"
            onClick={() => onChange({ typed: "", ...pinned })}
            className="block w-full px-3 py-2.5 text-left text-xs leading-snug"
          >
            {pinned.label}
          </button>
        </div>
      )}
      {candidates && (candidates.length > 0 || !usedGoogle) && (
        <div className="mt-2 overflow-hidden rounded-lg border border-frost-300 bg-white">
          {candidates.map((candidate) => (
            <button
              key={`${candidate.label}-${candidate.lat}-${candidate.lng}`}
              type="button"
              onClick={() => selectCandidate(candidate)}
              className="block w-full border-t border-frost-200 px-3 py-2.5 text-left text-xs leading-snug first:border-t-0"
            >
              {candidate.label}
            </button>
          ))}
          {!usedGoogle && (
            <button
              type="button"
              onClick={() => void runSearch(query.trim(), "google")}
              disabled={loading}
              className="flex w-full items-center gap-2 border-t border-frost-200 px-3 py-2.5 text-left text-xs font-semibold text-navy disabled:opacity-60"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                className="shrink-0"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              Search more
            </button>
          )}
        </div>
      )}
      {showMap && <MapPicker onPick={handleMapPick} onClose={closeMap} />}
    </div>
  );
}
