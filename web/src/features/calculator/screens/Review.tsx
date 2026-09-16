"use client";

import { useState } from "react";
import type { Draft, Result, Step } from "../state";
import { ArrowButton } from "../components/ArrowButton";
import { StickyNav } from "../components/StickyNav";
import { TurnstileWidget } from "../components/TurnstileWidget";

interface Props {
  draft: Draft;
  onEdit: (step: Step) => void;
  onBack: () => void;
  onDone: (r: Result) => void;
}

/**
 * Dideklarasikan di level modul, BUKAN di dalam Review: komponen yang dibuat ulang setiap
 * render adalah tipe komponen baru setiap kali, jadi React membuang lalu memasang ulang
 * subtree-nya (state internal apa pun ikut hilang). Lihat aturan react-hooks/static-components.
 */
function Section({ title, lines, onEdit, disabled }: {
  title: string; lines: string[]; onEdit: () => void; disabled: boolean;
}) {
  return (
    <div className="border-t border-frost-200 py-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <button
          type="button"
          className="text-sm font-semibold text-navy underline disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onEdit}
          disabled={disabled}
        >
          Change
        </button>
      </div>
      <ul className="mt-1.5 list-disc pl-4 text-sm leading-relaxed text-label">
        {lines.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
    </div>
  );
}

export function Review({ draft, onEdit, onBack, onDone }: Props) {
  const [token, setToken] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Bertambah setiap submit gagal -> dipakai sebagai `key` TurnstileWidget di bawah, supaya
  // widget di-unmount lalu mount ulang alih-alih dipertahankan.
  const [turnstileKey, setTurnstileKey] = useState(0);
  const d = draft.data;

  // Token Turnstile sekali pakai: siteverify di server menandainya terpakai begitu dicek,
  // baik hasilnya lolos maupun gagal (dan begitu juga kalau kedaluwarsa). Kalau token lama
  // dipertahankan setelah submit gagal, klik "Submit" berikutnya mengirim token basi dan
  // akan SELALU gagal di langkah Turnstile walau input lain sudah benar -- pengguna terjebak
  // tak bisa retry. Mengganti `turnstileKey` me-remount widget: instance baru me-render ulang
  // tantangan dan mengirim token baru lewat onVerify.
  function resetTurnstile() {
    setToken("");
    setTurnstileKey((k) => k + 1);
  }

  async function submit() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        body: JSON.stringify({ submissionId: draft.submissionId, turnstileToken: token, honeypot, payload: d }),
      });
      const json = (await res.json()) as { ok: boolean; result?: Result; error?: string };
      // Layar hasil HANYA muncul kalau server benar-benar mengonfirmasi tersimpan.
      if (res.ok && json.ok && json.result) {
        onDone(json.result);
      } else {
        setError(json.error ?? "Not saved yet");
        resetTurnstile();
      }
    } catch {
      setError("Not saved yet");
      resetTurnstile();
    } finally {
      setSaving(false);
    }
  }

  const section = (step: Step, title: string, lines: string[]) => (
    <Section title={title} lines={lines} disabled={saving} onEdit={() => onEdit(step)} />
  );

  return (
    <>
      {error && (
        <div role="alert" className="mb-4 rounded-lg border-l-4 border-coral-700 bg-coral-100 px-3.5 py-3 text-sm text-coral-700">
          <b>{error}</b><br />We couldn’t save your answers. Nothing was lost. Please try again.
        </div>
      )}
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>Check your answers</h1>
      {section("about", "About you", [d.name, d.email, d.guestCategory])}
      {draft.modes.ground && section("ground", "Ground trips", d.ground.map((g) => `${g.originLabel} → ${g.destinationLabel}, ${g.oneWayKm} km each way`))}
      {draft.modes.flight && section("flight", "Flights", d.flights.map((f) => `${[f.from, f.via, f.to].filter(Boolean).join(" → ")} · ${f.cabinClass}`))}
      {draft.modes.hotel && section("hotel", "Hotel stays", d.hotels.map((h) => `${h.city} · ${h.star}★ · ${h.rooms} room(s) × ${h.nights} night(s)`))}
      {/* Honeypot: tidak terlihat, tidak bisa difokus. Bot yang mengisi akan diabaikan server. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
        <label htmlFor="form_context">Additional context</label>
        <input id="form_context" name="form_context" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>
      <TurnstileWidget key={turnstileKey} onVerify={setToken} />
      <StickyNav onBack={onBack} backDisabled={saving}>
        <ArrowButton type="button" onClick={submit} disabled={saving}>{saving ? "Saving…" : "Submit"}</ArrowButton>
      </StickyNav>
    </>
  );
}
