"use client";

import { useEffect, useId, useRef, useState } from "react";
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

export function AirportSelect({ label, value, selectedAirport, onChange, pinCgk, error }: Props) {
  const inputId = useId();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const focusAfterChange = useRef(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [lookup, setLookup] = useState<LookupState>({ query: "", results: [], message: "" });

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
      className="mb-4"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          setOpen(false);
          setActiveIndex(-1);
        }
      }}
    >
      <label htmlFor={inputId} className={`mb-1.5 block text-xs font-medium ${shown ? "text-coral-700" : "text-label"}`}>
        {label}
      </label>
      {value ? (
        <button
          type="button"
          aria-label={`Change ${label} airport`}
          className="flex h-9 w-full items-center justify-between rounded-md border border-line bg-white px-3 text-left text-[11px] text-label outline-none transition hover:border-frost-700 focus-visible:ring-2 focus-visible:ring-navy/30"
          onClick={() => {
            focusAfterChange.current = true;
            setQ("");
            setOpen(true);
            setActiveIndex(-1);
            onChange("");
          }}
        >
          <span className="min-w-0 truncate">{selectedAirport ? `${selectedAirport.city} (${value})` : value}</span>
          <svg aria-hidden className="ml-2 h-3 w-3 flex-none text-navy" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </button>
      ) : (
        <>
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
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setQ(event.target.value);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && availableResults.length > 0) {
                event.preventDefault();
                if (!open) setOpen(true);
                setActiveIndex((current) => !open || current >= availableResults.length - 1 ? 0 : current + 1);
              } else if (event.key === "ArrowUp" && availableResults.length > 0) {
                event.preventDefault();
                if (!open) setOpen(true);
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
            className="h-9 w-full rounded-md border border-line px-3 text-[11px] aria-[invalid=true]:border-coral-500"
          />
          {results.length > 0 && (
            <ul id={listboxId} role="listbox" aria-label={`${label} airport options`} className="mt-1.5 max-h-64 overflow-y-auto rounded-md border border-frost-300">
              {results.map((airport, index) => (
                <li
                  id={optionId(index)}
                  key={airport.iata}
                  role="option"
                  aria-selected={activeIndex === index}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectAirport(airport)}
                  className={`cursor-pointer border-t border-frost-200 px-3 py-2.5 text-left text-[11px] first:border-t-0 ${activeIndex === index ? "bg-frost-50" : "bg-white"}`}
                >
                  <b>{airport.city} ({airport.iata})</b>{" "}
                  <span className="text-muted">· {airport.name}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {shown && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{shown}</p>}
    </div>
  );
}
