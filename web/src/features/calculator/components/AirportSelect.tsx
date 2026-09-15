"use client";

import { useEffect, useState } from "react";
import type { Airport } from "@/src/lib/airports";

const CGK: Airport = { iata: "CGK", name: "Soekarno-Hatta International Airport", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" };

interface Props { label: string; value: string; onChange: (iata: string) => void; pinCgk?: boolean; error?: string }

export function AirportSelect({ label, value, onChange, pinCgk, error }: Props) {
  const [q, setQ] = useState("");
  // `fetched` hanya diisi dari respons /api/airports. Kasus "query terlalu pendek" ditangani
  // sebagai nilai turunan (`results` di bawah), bukan lewat setState sinkron di badan effect --
  // memanggil setState sinkron langsung di effect (bukan di dalam callback network) memicu
  // render berantai dan dilarang oleh aturan react-hooks/set-state-in-effect.
  const [fetched, setFetched] = useState<Airport[]>([]);

  useEffect(() => {
    if (q.trim().length < 2) return;
    // `cancelled` menjaga dua hal: (1) respons lambat dari ketikan LAMA tidak menimpa hasil
    // dari ketikan BARU yang kebetulan selesai lebih dulu (request di luar urutan), dan
    // (2) tidak memanggil setState setelah komponennya dilepas (mis. baris penerbangan ini
    // dihapus selagi pencarian masih berjalan).
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/airports?q=${encodeURIComponent(q)}`)
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as { results?: Airport[] };
          if (cancelled) return;
          const list = data.results ?? [];
          // Pada field To, CGK selalu di urutan pertama bila ikut cocok.
          setFetched(pinCgk ? [...list.filter((a) => a.iata === "CGK"), ...list.filter((a) => a.iata !== "CGK")] : list);
        })
        .catch(() => {
          if (!cancelled) setFetched(pinCgk ? [CGK] : []);
        });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, pinCgk]);

  const results = q.trim().length < 2 ? (pinCgk ? [CGK] : []) : fetched;

  return (
    <div className="mb-4">
      <label className={`mb-1.5 block text-sm font-semibold ${error ? "text-coral-700" : "text-label"}`}>{label}</label>
      {value ? (
        <div className="flex items-center justify-between rounded-xl bg-frost-50 px-3 py-2 text-sm">
          <span>{value}</span>
          <button type="button" className="font-semibold text-navy underline" onClick={() => onChange("")}>Change</button>
        </div>
      ) : (
        <>
          <input aria-label={label} value={q} onChange={(e) => setQ(e.target.value)} placeholder="City or airport code"
            aria-invalid={error ? true : undefined}
            className="h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500" />
          {results.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-xl border border-frost-300">
              {results.map((a) => (
                <li key={a.iata}>
                  <button type="button" onClick={() => onChange(a.iata)} className="w-full border-t border-frost-200 px-3.5 py-3 text-left text-sm first:border-t-0">
                    <b>{a.city} ({a.iata})</b> <span className="text-muted">· {a.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
    </div>
  );
}
