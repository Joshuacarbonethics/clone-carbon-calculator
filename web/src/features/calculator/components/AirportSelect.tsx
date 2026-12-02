"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Airport } from "@/src/lib/airports";

const CGK: Airport = {
  iata: "CGK",
  name: "Soekarno-Hatta International Airport",
  city: "Jakarta",
  country: "Indonesia",
  lat: -6.125567,
  lng: 106.655897,
  type: "large_airport",
};

interface Props {
  label: string;
  value: string;
  selectedAirport?: Airport;
  onChange: (iata: string, airport?: Airport) => void;
  pinCgk?: boolean;
  error?: string;
}

interface LookupState {
  query: string;
  results: Airport[];
  message: string;
}

function withPinnedCgk(list: Airport[], pinCgk?: boolean): Airport[] {
  if (!pinCgk) return list;
  return [CGK, ...list.filter((airport) => airport.iata !== "CGK")];
}

interface DropdownPlacement {
  openUpward: boolean;
  maxHeight?: number;
}

function findScrollContainer(node: HTMLElement | null): HTMLElement | null {
  let current = node?.parentElement ?? null;
  while (current && current !== document.body) {
    const overflowY = window.getComputedStyle(current).overflowY;
    if (overflowY === "auto" || overflowY === "scroll") return current;
    current = current.parentElement;
  }
  return null;
}

function measureDropdownPlacement(anchor: HTMLElement | null): DropdownPlacement {
  if (!anchor || typeof window === "undefined") return { openUpward: false };
  const rect = anchor.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return { openUpward: false };
  const scroller = findScrollContainer(anchor);
  const bounds = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
  const viewportBottom = Math.min(bounds.bottom, window.innerHeight);
  const viewportTop = Math.max(bounds.top, 0);
  const ultraShort = window.innerHeight <= 360;
  // Reserve space for the sticky CarbonFooter on normal heights; on ultra-short (<= 360px),
  // allow the z-30 listbox to float over the z-20 footer while staying inside the scroll container.
  const footerClearance = ultraShort ? 6 : window.innerHeight <= 600 ? 72 : 92;
  const gap = ultraShort ? 6 : 10;
  const spaceBelow = viewportBottom - footerClearance - rect.bottom;
  const spaceAbove = rect.top - viewportTop;
  const openUpward = ultraShort
    ? spaceBelow < 84 && spaceAbove > spaceBelow
    : spaceBelow < 180 && spaceAbove > spaceBelow;
  const available = Math.floor((openUpward ? spaceAbove : spaceBelow) - gap);
  const cap = ultraShort
    ? 96
    : window.innerHeight <= 600
      ? 132
      : window.innerHeight <= 700 || window.innerWidth <= 389
        ? 168
        : 200;
  const maxHeight = ultraShort
    ? Math.max(36, Math.min(cap, available))
    : available > 56
      ? Math.min(cap, available)
      : cap;
  return { openUpward, maxHeight };
}

export function AirportSelect({ label, value, selectedAirport, onChange, pinCgk, error }: Props) {
  const inputId = useId();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const focusAfterChange = useRef(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [lookup, setLookup] = useState<LookupState>({ query: "", results: [], message: "" });
  const [placement, setPlacement] = useState<DropdownPlacement>({ openUpward: false });

  const updatePlacement = useCallback(() => {
    setPlacement(measureDropdownPlacement(anchorRef.current));
  }, []);

  const query = q.trim();
  const currentLookup = lookup.query === query ? lookup : { query, results: [], message: "" };
  const availableResults = withPinnedCgk(currentLookup.results, pinCgk);
  const results = open ? availableResults : [];
  const lookupMessage = open ? currentLookup.message : "";
  const shown = lookupMessage || error || "";

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch(`/api/airports?q=${encodeURIComponent(query)}`)
        .then(async (response) => {
          const data = (await response.json().catch(() => ({}))) as {
            results?: Airport[];
            error?: string;
          };
          if (cancelled) return;
          if (!response.ok || data.error) {
            setLookup({ query, results: [], message: data.error ?? "Lookup unavailable" });
            return;
          }
          setLookup({ query, results: data.results ?? [], message: "" });
        })
        .catch(() => {
          if (!cancelled) setLookup({ query, results: [], message: "Lookup unavailable" });
        });
    }, query.length >= 2 ? 250 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  useEffect(() => {
    if (!value && focusAfterChange.current) {
      focusAfterChange.current = false;
      inputRef.current?.focus();
    }
  }, [value]);

  const listOpen = results.length > 0;
  useEffect(() => {
    if (!listOpen) return;
    const scroller = findScrollContainer(anchorRef.current);
    const rafId = window.requestAnimationFrame(updatePlacement);
    window.addEventListener("resize", updatePlacement);
    scroller?.addEventListener("scroll", updatePlacement, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updatePlacement);
      scroller?.removeEventListener("scroll", updatePlacement);
    };
  }, [listOpen, updatePlacement]);

  function selectAirport(airport: Airport) {
    setQ("");
    setOpen(false);
    setActiveIndex(-1);
    onChange(airport.iata, airport);
  }

  function optionId(index: number) {
    return `${listboxId}-option-${index}`;
  }

  return (
    <div
      className="w-full"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          setOpen(false);
          setActiveIndex(-1);
        }
      }}
    >
      <label
        htmlFor={inputId}
        className={`mb-[var(--f-label-mb)] block text-[length:var(--f-label-fs)] font-semibold leading-[var(--f-label-lh)] tracking-[0.36px] ${shown ? "text-coral-700" : "text-[#2a2728]"}`}
      >
        {label}
      </label>
      {value ? (
        <button
          type="button"
          aria-label={`Change ${label} airport`}
          className="flex min-h-[var(--f-input-h)] w-full cursor-pointer items-center justify-between gap-[8px] rounded-[var(--f-input-r)] border border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-input-px)] py-[calc(2px_+_5_*_var(--hpx))] text-left text-[length:var(--f-input-fs)] font-normal leading-[var(--f-input-lh)] tracking-[0.14px] text-[#403b3c] outline-none transition hover:border-[#0a3e6d]/45 hover:bg-[#f8fcff] focus-visible:border-[#0a3e6d] focus-visible:ring-2 focus-visible:ring-navy/25"
          onClick={() => {
            focusAfterChange.current = true;
            setQ("");
            setOpen(true);
            setActiveIndex(-1);
            onChange("");
          }}
        >
          <span className="min-w-0 flex-1 truncate">{selectedAirport ? `${selectedAirport.city} (${value})` : value}</span>
          <Image src="/figma/chevron-down.svg" alt="" width={16} height={16} unoptimized className="size-[calc(12px_+_4_*_var(--tpx))] flex-none" />
        </button>
      ) : (
        <div ref={anchorRef} className="relative">
          <input
            ref={inputRef}
            id={inputId}
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded={results.length > 0}
            aria-controls={results.length > 0 ? listboxId : undefined}
            aria-activedescendant={activeIndex >= 0 && activeIndex < results.length ? optionId(activeIndex) : undefined}
            value={q}
            onFocus={() => {
              updatePlacement();
              setOpen(true);
            }}
            onChange={(event) => {
              updatePlacement();
              setQ(event.target.value);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && availableResults.length > 0) {
                event.preventDefault();
                if (!open) {
                  updatePlacement();
                  setOpen(true);
                }
                setActiveIndex((current) => !open || current >= availableResults.length - 1 ? 0 : current + 1);
              } else if (event.key === "ArrowUp" && availableResults.length > 0) {
                event.preventDefault();
                if (!open) {
                  updatePlacement();
                  setOpen(true);
                }
                setActiveIndex((current) => !open || current <= 0 ? availableResults.length - 1 : current - 1);
              } else if (event.key === "Enter" && activeIndex >= 0 && activeIndex < results.length) {
                event.preventDefault();
                selectAirport(results[activeIndex]);
              } else if (event.key === "Escape" && open) {
                event.preventDefault();
                setOpen(false);
                setActiveIndex(-1);
              }
            }}
            placeholder="City or airport code"
            autoComplete="off"
            aria-invalid={shown ? true : undefined}
            className="h-[var(--f-input-h)] w-full rounded-[var(--f-input-r)] border border-[#e0e0e0] bg-[#fdfdfd] py-[calc(2px_+_6_*_var(--hpx))] pl-[var(--f-input-px)] pr-[calc(28px_+_8_*_var(--tpx))] text-[length:var(--f-input-fs)] font-normal leading-[var(--f-input-lh)] tracking-[0.14px] text-[#403b3c] placeholder:text-[#949494] outline-none transition hover:border-[#0a3e6d]/40 focus:border-[#0a3e6d] focus:shadow-[0px_0px_0px_4px_rgba(157,209,255,0.2),0px_1px_2px_0px_rgba(0,0,0,0.25)] aria-[invalid=true]:border-coral-500"
          />
          <Image
            src="/figma/chevron-down.svg"
            alt=""
            width={16}
            height={16}
            unoptimized
            className={`pointer-events-none absolute right-[var(--f-input-px)] top-1/2 size-[calc(12px_+_4_*_var(--tpx))] -translate-y-1/2 transition-transform duration-150 ${results.length > 0 ? "rotate-180" : ""}`}
          />
          {results.length > 0 && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label={`${label} airport options`}
              style={placement.maxHeight ? { maxHeight: `${placement.maxHeight}px` } : undefined}
              className={`custom-scrollbar absolute left-0 right-0 z-30 max-h-[200px] portrait-compact:max-h-[168px] landscape-short:max-h-[132px] overflow-y-auto rounded-[8px] border border-frost-300 bg-white shadow-[0_8px_24px_rgba(10,62,109,0.12)] ${
                placement.openUpward ? "bottom-full mb-1.5 ultra-short:mb-1" : "top-full mt-1.5 ultra-short:mt-1"
              }`}
            >
              {results.map((airport, index) => (
                <li
                  id={optionId(index)}
                  key={airport.iata}
                  role="option"
                  aria-selected={activeIndex === index}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectAirport(airport)}
                  className={`cursor-pointer border-t border-frost-200 px-[calc(9px_+_3_*_var(--wpx))] py-[calc(5px_+_5_*_var(--hpx))] text-left text-[length:calc(11px_+_2_*_var(--tpx))] leading-[calc(14px_+_4_*_var(--tpx))] text-[#403b3c] transition-colors first:border-t-0 hover:bg-frost-50 ${activeIndex === index ? "bg-frost-50" : "bg-white"}`}
                >
                  <b className="font-semibold text-[#2a2728]">{airport.city} ({airport.iata})</b>{" "}
                  <span className="text-muted">· {airport.name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {shown && <p className="mt-1.5 text-[12px] font-semibold leading-[16px] text-coral-700">{shown}</p>}
    </div>
  );
}
