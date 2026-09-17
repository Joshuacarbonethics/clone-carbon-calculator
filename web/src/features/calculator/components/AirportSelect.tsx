"use client";

import { useEffect, useId, useState } from "react";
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
  onChange: (iata: string, airport?: Airport) => void;
  pinCgk?: boolean;
  error?: string;
}

function withPinnedCgk(list: Airport[], pinCgk?: boolean): Airport[] {
  if (!pinCgk) return list;
  return [CGK, ...list.filter((airport) => airport.iata !== "CGK")];
}

export function AirportSelect({ label, value, onChange, pinCgk, error }: Props) {
  const inputId = useId();
  const listboxId = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [fetched, setFetched] = useState<Airport[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    const query = q.trim();
    const timer = window.setTimeout(() => {
      fetch(`/api/airports?q=${encodeURIComponent(query)}`)
        .then(async (response) => {
          const data = (await response.json().catch(() => ({}))) as {
            results?: Airport[];
            error?: string;
          };
          if (cancelled) return;
          if (!response.ok || data.error) {
            setMsg(data.error ?? "Lookup unavailable");
            setFetched([]);
            return;
          }
          setMsg("");
          setFetched(data.results ?? []);
        })
        .catch(() => {
          if (cancelled) return;
          setMsg("Lookup unavailable");
          setFetched([]);
        });
    }, query.length >= 2 ? 250 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, q]);

  const results = open ? withPinnedCgk(fetched, pinCgk) : [];
  const shown = error || (open ? msg : "");

  return (
    <div
      className="mb-4"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <label htmlFor={inputId} className={`mb-1.5 block text-sm font-semibold ${shown ? "text-coral-700" : "text-label"}`}>
        {label}
      </label>
      {value ? (
        <div className="flex items-center justify-between rounded-xl bg-frost-50 px-3 py-2 text-sm">
          <span>{value}</span>
          <button
            type="button"
            className="font-semibold text-navy underline"
            onClick={() => {
              setQ("");
              setOpen(true);
              onChange("");
            }}
          >
            Change
          </button>
        </div>
      ) : (
        <>
          <input
            id={inputId}
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? listboxId : undefined}
            value={q}
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setQ(event.target.value);
              setOpen(true);
            }}
            placeholder="City or airport code"
            autoComplete="off"
            aria-invalid={shown ? true : undefined}
            className="h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500"
          />
          {results.length > 0 && (
            <ul id={listboxId} role="listbox" aria-label={`${label} airport options`} className="mt-2 overflow-hidden rounded-xl border border-frost-300">
              {results.map((airport) => (
                <li key={airport.iata}>
                  <button
                    type="button"
                    onClick={() => {
                      setQ("");
                      setOpen(false);
                      onChange(airport.iata, airport);
                    }}
                    className="w-full border-t border-frost-200 px-3.5 py-3 text-left text-sm first:border-t-0"
                  >
                    <b>{airport.city} ({airport.iata})</b>{" "}
                    <span className="text-muted">· {airport.name}</span>
                  </button>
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
