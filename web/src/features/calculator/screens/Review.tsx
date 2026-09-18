"use client";

import { useRef, useState } from "react";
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
  // Token/tiket TIDAK pernah dirender -- disimpan di ref, bukan state. Dua alasan: (1) submit()
  // yang dipicu otomatis dari dalam handleVerify (lihat retryPending) harus membaca nilai
  // TERBARU, bukan closure basi dari sebelum setState ter-commit; (2) dua panggilan onVerify
  // di tick yang sama (React StrictMode me-mount efek dua kali) langsung terlihat satu sama
  // lain lewat ref, bukan dua-duanya membaca token state yang sama-sama masih kosong.
  const tokenRef = useRef("");
  const ticketRef = useRef("");
  const [honeypot, setHoneypot] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Skrip Turnstile tidak pernah termuat (diblok jaringan venue/korporat, atau Cloudflare
  // bermasalah). Tanpa penanda ini tamu cuma melihat kotak kosong lalu mentok di Submit dengan
  // pesan "try again" yang tidak akan pernah berhasil.
  const [verificationBlocked, setVerificationBlocked] = useState(false);
  // Bertambah setiap submit gagal -> dipakai sebagai `key` TurnstileWidget di bawah, supaya
  // widget di-unmount lalu mount ulang alih-alih dipertahankan.
  const [turnstileKey, setTurnstileKey] = useState(0);
  // Penanda pre-verifikasi TERAKHIR yang masih relevan, pola yang sama dengan seqRef di
  // PlaceField: respons yang sudah keburu usang (token diganti, atau widget di-reset) dibuang
  // diam-diam alih-alih menaruh tiket basi ke ref.
  const verifySeq = useRef(0);
  // true di antara "tiket ditolak /api/submit" dan solve baru yang dipicu otomatis untuk
  // menggantikannya -- lihat submit(). Tiket terikat ke IP saat pre-verifikasi (lihat
  // submitTicket.ts); tamu yang IP-nya berubah sebelum klik Submit (jaringan seluler, proxy
  // korporat) akan gagal di pengecekan IP itu. SEBELUM tiket ada, perubahan IP semacam ini
  // tidak pernah menggagalkan submit sama sekali (Cloudflare tidak mensyaratkan IP cocok) --
  // jadi satu retry senyap ini mengembalikan perilaku itu, tanpa melonggarkan verifikasi
  // apa pun: retry-nya tetap perlu solve Turnstile baru yang sungguhan.
  const retryPending = useRef(false);
  const d = draft.data;

  // Token Turnstile sekali pakai: siteverify di server menandainya terpakai begitu dicek,
  // baik hasilnya lolos maupun gagal (dan begitu juga kalau kedaluwarsa). Kalau token lama
  // dipertahankan setelah submit gagal, klik "Submit" berikutnya mengirim token basi dan
  // akan SELALU gagal di langkah Turnstile walau input lain sudah benar -- pengguna terjebak
  // tak bisa retry. Mengganti `turnstileKey` me-remount widget: instance baru me-render ulang
  // tantangan dan mengirim token baru lewat onVerify.
  //
  // Tiketnya ikut dibuang, dan pre-verifikasi yang masih terbang ikut dibatalkan lewat
  // verifySeq. Kalau tidak: percobaan ulang bisa mengesahkan DIRINYA SENDIRI dengan tiket dari
  // solve sebelumnya -- tamu tidak benar-benar perlu menyelesaikan tantangan baru, padahal
  // itulah maksud me-reset widget.
  function resetTurnstile() {
    tokenRef.current = "";
    ticketRef.current = "";
    verifySeq.current += 1;
    setTurnstileKey((k) => k + 1);
  }

  // Pre-verifikasi: begitu widget mengirim token -- biasanya selagi tamu masih membaca
  // ringkasan, jauh sebelum ia menekan Submit -- token itu langsung ditukar ke server. Yang
  // ditanyakan ke Cloudflare persis sama dengan dulu, cuma tidak lagi terjadi di dalam
  // detik-detik tunggu setelah klik; balasannya tiket pendek yang bisa diperiksa /api/submit
  // tanpa jaringan.
  //
  // Kegagalan di sini SENGAJA tidak ditampilkan: tamu belum mencoba mengirim apa pun, dan
  // submit tetap punya jalur lama (token mentah, diverifikasi saat itu juga).
  function handleVerify(t: string) {
    // Callback widget bisa terpanggil lagi dengan token yang SAMA (mis. layar ini ter-render
    // ulang). Token Turnstile sekali pakai di siteverify, jadi menukarnya dua kali membuat
    // penukaran kedua pasti gagal -- dan lebih buruk, bisa menghapus tiket yang sudah didapat.
    if (t === tokenRef.current) return;
    const mySeq = ++verifySeq.current;
    tokenRef.current = t;
    // Token baru (atau token kedaluwarsa -> "") membuat tiket lama tidak relevan lagi.
    ticketRef.current = "";
    if (!t) return;
    // Solve baru datang selagi retry otomatis menunggu (lihat submit()) -- pakai token mentah
    // ini LANGSUNG, tidak perlu menunggu pre-verifikasinya sendiri kelar dulu.
    if (retryPending.current) {
      retryPending.current = false;
      void submit();
      return;
    }
    void fetch("/api/verify-turnstile", { method: "POST", body: JSON.stringify({ token: t }) })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; ticket?: string };
        if (mySeq !== verifySeq.current) return;
        if (res.ok && data.ok && data.ticket) ticketRef.current = data.ticket;
      })
      .catch((err) => console.warn("Pre-verifikasi Turnstile gagal, submit memakai jalur lama", err));
  }

  async function submit() {
    setSaving(true);
    setError("");
    const usedTicket = Boolean(ticketRef.current);
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        // Ada tiket -> /api/submit tidak perlu menelepon Cloudflare sama sekali. Belum ada
        // (tamu mengklik lebih cepat daripada pre-verifikasi, atau pre-verifikasinya gagal) ->
        // kirim token mentah persis seperti sebelum ada fitur ini.
        body: JSON.stringify(
          ticketRef.current
            ? { submissionId: draft.submissionId, ticket: ticketRef.current, honeypot, payload: d }
            : { submissionId: draft.submissionId, turnstileToken: tokenRef.current, honeypot, payload: d },
        ),
      });
      const json = (await res.json()) as { ok: boolean; result?: Result; error?: string };
      // /api/submit membalas ok:true SEGERA setelah hitungan selesai (optimistic) -- penulisan
      // sungguhan ke Apps Script berjalan di background SETELAH respons ini, jadi layar hasil
      // di sini TIDAK berarti baris itu sudah benar-benar mendarat di sheet, cuma bahwa input +
      // verifikasi lolos dan angkanya sudah dihitung server. Ini konsekuensi yang disengaja
      // (lihat komentar after() di app/api/submit/route.ts), bukan bug.
      if (res.ok && json.ok && json.result) {
        onDone(json.result);
        return;
      }
      // Retry senyap HANYA untuk kegagalan verifikasi Turnstile yang memakai tiket (400,
      // pesan persis dari /api/submit) -- bukan untuk kegagalan lain seperti rate limit atau
      // input tidak valid. Solve Turnstile baru tidak akan memperbaiki hal-hal itu, jadi
      // kegagalan semacam itu tetap harus langsung tampil, bukan menunda error demi retry
      // yang sia-sia.
      if (usedTicket && res.status === 400 && json.error === "Verification failed" && !retryPending.current) {
        retryPending.current = true;
        resetTurnstile();
        return;
      }
      setError(json.error ?? "Not saved yet");
      resetTurnstile();
    } catch {
      setError("Not saved yet");
      resetTurnstile();
    } finally {
      // Selagi retry otomatis menunggu solve baru, tombol harus tetap "Calculating..." --
      // bukan berkedip balik ke "Submit" dulu baru "Calculating..." lagi begitu handleVerify
      // memanggil submit() untuk kedua kalinya.
      if (!retryPending.current) setSaving(false);
    }
  }

  const section = (step: Step, title: string, lines: string[]) => (
    <Section title={title} lines={lines} disabled={saving} onEdit={() => onEdit(step)} />
  );

  return (
    <>
      {error && (
        <div role="alert" className="mb-4 rounded-lg border-l-4 border-coral-700 bg-coral-100 px-3.5 py-3 text-sm text-coral-700">
          <b>{error}</b><br />
          {/* Widget yang gagal dimuat itu GEJALA, bukan vonis: kalau verifikasi sedang tidak
              diwajibkan di server, submit tetap berhasil walau widget tidak pernah muncul. Jadi
              penjelasan ini baru dipakai setelah submit BENAR-BENAR gagal -- kalau ditampilkan
              lebih awal, tamu disuruh ganti jaringan padahal formnya baik-baik saja. */}
          {verificationBlocked
            ? "The security check couldn’t load — it’s usually blocked by the Wi-Fi network you’re on. Try switching to mobile data or another network, then reload this page."
            : "We couldn’t save your answers. Nothing was lost. Please try again."}
        </div>
      )}
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>Check your answers</h1>
      {section("about", "About you", [d.name, d.email, d.phoneNumber, d.organization].filter(Boolean))}
      {draft.modes.ground && section("ground", "Ground trips", d.ground.map((g) => `${g.originLabel} → ${g.destinationLabel}, ${g.oneWayKm} km each way`))}
      {draft.modes.flight && section("flight", "Flights", d.flights.map((f) => `${[f.from, f.via, f.to].filter(Boolean).join(" → ")} · ${f.cabinClass}`))}
      {draft.modes.hotel && section("hotel", "Hotel stays", d.hotels.map((h) => `${h.city} · ${h.star}★ · ${h.rooms} room(s) × ${h.nights} night(s)`))}
      {/* Honeypot: tidak terlihat, tidak bisa difokus. Bot yang mengisi akan diabaikan server. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
        <label htmlFor="form_context">Additional context</label>
        <input id="form_context" name="form_context" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>
      <TurnstileWidget
        key={turnstileKey}
        onVerify={handleVerify}
        onUnavailable={() => setVerificationBlocked(true)}
      />
      <StickyNav onBack={onBack} backDisabled={saving}>
        <ArrowButton type="button" onClick={submit} disabled={saving}>{saving ? "Calculating…" : "Submit"}</ArrowButton>
      </StickyNav>
    </>
  );
}
