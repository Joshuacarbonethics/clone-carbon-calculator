"use client";

import { useEffect, useState } from "react";
import type { Airport } from "@/src/lib/airports";

const CGK: Airport = { iata: "CGK", name: "Soekarno-Hatta International Airport", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" };

interface Props {
  label: string; value: string; onChange: (iata: string) => void; pinCgk?: boolean; error?: string;
  /** Objek Airport LENGKAP (bukan cuma IATA) -- dipakai buat live preview total, lihat Wizard.tsx. */
  onPick?: (airport: Airport) => void;
}

export function AirportSelect({ label, value, onChange, pinCgk, error, onPick }: Props) {
  const [q, setQ] = useState("");
  // Dropdown-nya sendiri baru tampil begitu field DIFOKUS -- prefetch (di bawah) tetap jalan
  // dari awal supaya datanya sudah siap saat difokus, tapi tidak langsung "ngambang" di layar
  // sebelum tamu klik field-nya.
  const [focused, setFocused] = useState(false);
  // Diisi dari respons /api/airports -- baik daftar telusur (query >=2 huruf) MAUPUN daftar
  // default (query kosong/pendek, dikirim begitu field ini muncul, tanpa tamu ketik apa pun).
  // Server yang memutuskan mana yang dikirim; komponen ini cuma menampilkan apa pun yang balik.
  const [fetched, setFetched] = useState<Airport[]>([]);
  // Pesan kegagalan lookup (beda dengan "tidak ada hasil") -- sama seperti `msg` di PlaceField,
  // supaya gangguan gateway (mis. 503) tidak diam-diam tampil sama seperti "tidak ketemu".
  const [msg, setMsg] = useState("");

  useEffect(() => {
    // `cancelled` menjaga dua hal: (1) respons lambat dari ketikan LAMA tidak menimpa hasil
    // dari ketikan BARU yang kebetulan selesai lebih dulu (request di luar urutan), dan
    // (2) tidak memanggil setState setelah komponennya dilepas (mis. baris penerbangan ini
    // dihapus selagi pencarian masih berjalan).
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/airports?q=${encodeURIComponent(q)}`)
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as { results?: Airport[]; error?: string };
          if (cancelled) return;
          if (!res.ok || data.error) {
            setMsg(data.error ?? "Lookup unavailable");
            setFetched(pinCgk ? [CGK] : []);
            return;
          }
          setMsg("");
          const list = data.results ?? [];
          // Pada field To, CGK selalu di urutan pertama bila ikut cocok -- baik itu daftar
          // telusur maupun daftar default.
          setFetched(pinCgk ? [...list.filter((a) => a.iata === "CGK"), ...list.filter((a) => a.iata !== "CGK")] : list);
        })
        .catch(() => {
          if (cancelled) return;
          setMsg("Lookup unavailable");
          setFetched(pinCgk ? [CGK] : []);
        });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, pinCgk]);

  const results = fetched;
  const shown = error || msg;

  return (
    <div className="mb-4">
      <label className={`mb-1.5 block text-sm font-semibold ${shown ? "text-coral-700" : "text-label"}`}>{label}</label>
      {value ? (
        <div className="flex items-center justify-between rounded-xl bg-frost-50 px-3 py-2 text-sm">
          <span>{value}</span>
          <button type="button" className="font-semibold text-navy underline" onClick={() => onChange("")}>Change</button>
        </div>
      ) : (
        <>
          <input aria-label={label} value={q} onChange={(e) => setQ(e.target.value)} placeholder="City or airport code"
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            aria-invalid={shown ? true : undefined}
            className="h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500" />
          {focused && results.length > 0 && (
            // onMouseDown preventDefault: klik opsi TIDAK BOLEH memicu blur input duluan --
            // tanpa ini, dropdown-nya bisa keburu tertutup sebelum klik-nya sempat terdaftar.
            <ul onMouseDown={(e) => e.preventDefault()} className="mt-2 max-h-72 overflow-y-auto rounded-xl border border-frost-300">
              {results.map((a) => (
                <li key={a.iata}>
                  <button type="button" onClick={() => { onChange(a.iata); onPick?.(a); }} className="w-full border-t border-frost-200 px-3.5 py-3 text-left text-sm first:border-t-0">
                    <b>{a.city} ({a.iata})</b> <span className="text-muted">· {a.name}</span>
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
