"use client";

import { useState } from "react";

export interface Place { typed: string; label: string; lat: number; lng: number }

interface Props {
  label: string;
  value: Place | null;
  onChange: (p: Place | null) => void;
  error?: string;
}

export function PlaceField({ label, value, onChange, error }: Props) {
  const [q, setQ] = useState(value?.typed ?? "");
  const [cands, setCands] = useState<{ label: string; lat: number; lng: number }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function search() {
    if (q.trim().length < 3) return setMsg("Type at least 3 characters");
    setLoading(true); setMsg(""); setCands(null);
    try {
      const res = await fetch("/api/geocode", { method: "POST", body: JSON.stringify({ query: q }) });
      const data = (await res.json()) as { candidates: { label: string; lat: number; lng: number }[]; error?: string };
      if (!res.ok) setMsg(data.error ?? "Lookup unavailable");
      else if (data.candidates.length === 0) setMsg("Not found, try a more specific address");
      else setCands(data.candidates);
    } catch {
      setMsg("Lookup unavailable");
    } finally {
      setLoading(false);
    }
  }

  if (value) {
    return (
      <div className="mb-3">
        <span className="mb-1.5 block text-xs font-medium text-label">{label}</span>
        <div className="flex min-h-9 items-center justify-between gap-2.5 rounded-md bg-frost-50 px-3 py-2 text-[10px]">
          <span className="min-w-0 truncate">{value.label}</span>
          <button type="button" className="shrink-0 font-medium text-navy underline underline-offset-2" onClick={() => { onChange(null); setCands(null); }}>
            Change
          </button>
        </div>
      </div>
    );
  }

  const shown = error || msg;
  return (
    <div className="mb-3">
      <label className={`mb-1.5 block text-xs font-medium ${shown ? "text-coral-700" : "text-label"}`}>{label}</label>
      <div className="flex gap-2">
        <input aria-label={label} value={q} placeholder="Address, building or area" autoComplete="off"
          aria-invalid={shown ? true : undefined}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!loading) void search(); } }}
          className="h-10 w-full rounded-lg border border-line px-3 text-sm aria-[invalid=true]:border-coral-500" />
        <button type="button" onClick={search} disabled={loading}
          className="h-10 whitespace-nowrap rounded-lg border border-navy px-3 text-xs font-medium text-navy disabled:opacity-60">
          {loading ? "Searching…" : "Search"}
        </button>
      </div>
      {cands && (
        <fieldset className="mt-2 overflow-hidden rounded-xl border border-frost-300 p-0">
          <legend className="sr-only">Choose the matching place</legend>
          <p className="bg-frost-25 px-3.5 py-2.5 text-[13px] font-semibold text-label">Which one did you mean?</p>
          {cands.map((c) => (
            <label key={c.label} className="flex cursor-pointer gap-2.5 border-t border-frost-200 px-3.5 py-3 text-sm">
              <input type="radio" name={`${label}-cand`} onChange={() => onChange({ typed: q, label: c.label, lat: c.lat, lng: c.lng })} />
              <span>{c.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      {shown && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{shown}</p>}
    </div>
  );
}
