"use client";

import { useRef, useState, type Ref } from "react";
import type { Draft, Result, Step } from "../state";
import { ArrowButton } from "../components/ArrowButton";
import { StickyNav } from "../components/StickyNav";
import { TurnstileWidget } from "../components/TurnstileWidget";

interface Props {
  draft: Draft;
  onEdit: (step: Step) => void;
  onAddCategory: () => void;
  onBack: () => void;
  onDone: (r: Result) => void;
  addCategoryRef?: Ref<HTMLButtonElement>;
}

interface ReviewRow {
  label: string;
  value: string;
}

interface ReviewCard {
  badge?: string;
  rows: ReviewRow[];
}

/**
 * Dideklarasikan di level modul, BUKAN di dalam Review: komponen yang dibuat ulang setiap
 * render adalah tipe komponen baru setiap kali, jadi React membuang lalu memasang ulang
 * subtree-nya (state internal apa pun ikut hilang). Lihat aturan react-hooks/static-components.
 */
function Section({ id, title, cards, onEdit, disabled }: {
  id: string; title: string; cards: ReviewCard[]; onEdit: () => void; disabled: boolean;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="mb-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 id={`${id}-heading`} className="text-[13px] font-medium text-label">{title}</h2>
        <button
          type="button"
          aria-label={`Edit ${title}`}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-navy underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onEdit}
          disabled={disabled}
        >
          <svg aria-hidden className="h-3 w-3" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12.8 3.2 16.8 7.2 7.3 16.7 3 17l.3-4.3 9.5-9.5Z" />
            <path d="m11.5 4.5 4 4" />
          </svg>
          Edit
        </button>
      </div>
      <div className="space-y-2">
        {cards.map((card, cardIndex) => (
          <div key={`${id}-${cardIndex}`} className="rounded-[10px] border border-line bg-white px-3 py-2">
            {card.badge && (
              <span className="mb-1.5 inline-flex rounded-full border border-line px-2 py-0.5 text-[9px] font-medium text-frost-700">
                {card.badge}
              </span>
            )}
            <dl>
              {card.rows.map((row, rowIndex) => (
                <div key={`${row.label}-${rowIndex}`} className={`flex items-start justify-between gap-4 py-1.5 ${rowIndex ? "border-t border-line" : ""}`}>
                  <dt className="text-[10px] text-muted">{row.label}</dt>
                  <dd className="max-w-[62%] text-right text-[10px] text-label">{row.value || "—"}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Review({ draft, onEdit, onAddCategory, onBack, onDone, addCategoryRef }: Props) {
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

  function handleUnavailable() {
    setVerificationBlocked(true);
    // Saat retry tiket sedang menunggu solve baru, widget yang tidak pernah termuat berarti
    // solve itu tidak akan datang. Lepaskan state loading dan tampilkan panduan jaringan;
    // tanpa ini tamu terkunci selamanya pada tombol "Calculating…" yang disabled.
    if (!retryPending.current) return;
    retryPending.current = false;
    setSaving(false);
    setError("Verification failed");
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

  const section = (step: Step, title: string, cards: ReviewCard[]) => (
    <Section id={`review-${step}`} title={title} cards={cards} disabled={saving} onEdit={() => onEdit(step)} />
  );

  const modeLabels: Record<string, string> = {
    car: "Car",
    motorcycle: "Motorcycle",
    bus: "Bus",
    "mini-bus-angkot-jaklingko": "Mini Bus (Angkot/Jaklingko)",
  };
  const choiceLabels: Record<string, string> = {
    petrol: "Petrol",
    diesel: "Diesel",
    electricity: "Electricity",
    unknown: "Unknown",
  };

  const aboutCards: ReviewCard[] = [{
    rows: [
      { label: "Name", value: d.name },
      { label: "Email", value: d.email },
      { label: "Phone number", value: d.phoneNumber },
      { label: "Organization", value: d.organization },
    ],
  }];
  const groundCards: ReviewCard[] = d.ground.map((ground, index) => ({
    badge: `TRIP ${index + 1}`,
    rows: [
      { label: "How did you travel?", value: modeLabels[ground.mode] ?? ground.mode },
      ...(ground.choice && ground.choice !== "no-choice"
        ? [{ label: "Fuel", value: choiceLabels[ground.choice] ?? ground.choice }]
        : []),
      { label: "From", value: ground.originLabel },
      { label: "To", value: ground.destinationLabel },
      { label: "Distance", value: `${ground.oneWayKm} km each way` },
    ],
  }));
  const flightCards: ReviewCard[] = d.flights.map((flight, index) => ({
    badge: `FLIGHT ${index + 1}`,
    rows: [
      { label: "From", value: flight.from },
      { label: "To", value: flight.to },
      { label: "Journey", value: flight.via ? "With a Stop" : "Direct" },
      ...(flight.via ? [{ label: "Connecting airport", value: flight.via }] : []),
      { label: "Cabin class", value: flight.cabinClass },
    ],
  }));
  const hotelCards: ReviewCard[] = d.hotels.map((hotel, index) => ({
    badge: `STAY ${index + 1}`,
    rows: [
      { label: "Star rating", value: `${hotel.star} ★` },
      { label: "Rooms", value: String(hotel.rooms) },
      { label: "Nights", value: String(hotel.nights) },
    ],
  }));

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
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[20px] font-medium tracking-tight text-label" tabIndex={-1}>Review</h1>
        <button
          ref={addCategoryRef}
          type="button"
          onClick={onAddCategory}
          disabled={saving}
          className="text-[10px] font-medium text-navy underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + Add new
        </button>
      </div>
      {section("about", "About you", aboutCards)}
      {draft.modes.ground && section("ground", "Land Travel", groundCards)}
      {draft.modes.flight && section("flight", "Air Travel", flightCards)}
      {draft.modes.hotel && section("hotel", "Hotel Stays", hotelCards)}
      {/* Honeypot: tidak terlihat, tidak bisa difokus. Bot yang mengisi akan diabaikan server. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
        <label htmlFor="form_context">Additional context</label>
        <input id="form_context" name="form_context" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>
      <TurnstileWidget
        key={turnstileKey}
        onVerify={handleVerify}
        onUnavailable={handleUnavailable}
      />
      <StickyNav onBack={onBack} backDisabled={saving}>
        <ArrowButton type="button" onClick={submit} disabled={saving}>{saving ? "Calculating…" : "Submit"}</ArrowButton>
      </StickyNav>
    </>
  );
}
