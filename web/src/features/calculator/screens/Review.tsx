"use client";

import Image from "next/image";
import { useRef, useState, type Ref } from "react";
import type { Draft, Result, Step } from "../state";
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

function RowList({ rows, trailingLine = false }: { rows: ReviewRow[]; trailingLine?: boolean }) {
  return (
    <dl className="flex w-full flex-col gap-[8px]">
      {rows.map((row, rowIndex) => (
        <div key={`${row.label}-${rowIndex}`} className="flex flex-col gap-[8px]">
          {rowIndex > 0 && <div className="h-px w-full bg-[#e0e0e0]" />}
          <div className="flex items-start justify-between gap-4">
            <dt className="whitespace-nowrap text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#727272]">
              {row.label}
            </dt>
            <dd className="min-w-0 max-w-[65%] break-words text-right text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#2a2728]">
              {row.value || "—"}
            </dd>
          </div>
        </div>
      ))}
      {trailingLine && rows.length > 0 && <div className="h-px w-full bg-[#e0e0e0]" />}
    </dl>
  );
}

/**
 * Dideklarasikan di level modul, BUKAN di dalam Review: komponen yang dibuat ulang setiap
 * render adalah tipe komponen baru setiap kali, jadi React membuang lalu memasang ulang
 * subtree-nya (state internal apa pun ikut hilang). Lihat aturan react-hooks/static-components.
 */
function CategoryGroupCard({
  id,
  title,
  cards,
  trailingLine = false,
}: {
  id: string;
  title: string;
  cards: ReviewCard[];
  trailingLine?: boolean;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="flex w-full flex-col gap-[16px] rounded-[10px] border border-[#e0e0e0] bg-[#fdfdfd] p-[20px]"
    >
      <h3 id={`${id}-heading`} className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#403b3c]">
        {title}
      </h3>
      {cards.map((card, cardIndex) => (
        <div key={`${id}-${cardIndex}`} className="flex flex-col gap-[16px]">
          {card.badge && (
            <span className="inline-flex self-start rounded-[20px] border border-[#e0e0e0] px-[8px] py-[4px] text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#403b3c]">
              {card.badge}
            </span>
          )}
          <RowList rows={card.rows} trailingLine={trailingLine} />
        </div>
      ))}
    </section>
  );
}

export function Review({ draft, onEdit, onAddCategory, onBack, onDone, addCategoryRef }: Props) {
  const tokenRef = useRef("");
  const ticketRef = useRef("");
  const [honeypot, setHoneypot] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [verificationBlocked, setVerificationBlocked] = useState(false);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const verifySeq = useRef(0);
  const retryPending = useRef(false);
  const d = draft.data;

  function resetTurnstile() {
    tokenRef.current = "";
    ticketRef.current = "";
    verifySeq.current += 1;
    setTurnstileKey((k) => k + 1);
  }

  function handleVerify(t: string) {
    if (t === tokenRef.current) return;
    const mySeq = ++verifySeq.current;
    tokenRef.current = t;
    ticketRef.current = "";
    if (!t) return;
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
        body: JSON.stringify(
          ticketRef.current
            ? { submissionId: draft.submissionId, ticket: ticketRef.current, honeypot, payload: d }
            : { submissionId: draft.submissionId, turnstileToken: tokenRef.current, honeypot, payload: d },
        ),
      });
      const json = (await res.json()) as { ok: boolean; result?: Result; error?: string };
      if (res.ok && json.ok && json.result) {
        onDone(json.result);
        return;
      }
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
      if (!retryPending.current) setSaving(false);
    }
  }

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

  const aboutRows: ReviewRow[] = [
    { label: "Name", value: d.name },
    { label: "Email", value: d.email },
    { label: "Phone Number", value: d.phoneNumber },
    { label: "Organization", value: d.organization },
  ];

  const groundCards: ReviewCard[] = d.ground.map((ground, index) => ({
    badge: `TRIP ${index + 1}`,
    rows: [
      { label: "How did you travel?", value: modeLabels[ground.mode] ?? ground.mode },
      ...(ground.choice && ground.choice !== "no-choice"
        ? [{ label: "Fuel?", value: choiceLabels[ground.choice] ?? ground.choice }]
        : []),
      { label: "From", value: ground.originLabel },
      { label: "To", value: ground.destinationLabel },
    ],
  }));

  const flightCards: ReviewCard[] = d.flights.map((flight, index) => ({
    badge: `FLIGHTS ${index + 1}`,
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

  const selectedCount = [draft.modes.ground, draft.modes.flight, draft.modes.hotel].filter(Boolean).length;

  return (
    <>
      <div className="mx-auto flex w-full max-w-[880px] flex-1 flex-col">
        <div className="relative mb-[24px] landscape-ui:mb-[20px] landscape-short:mb-[12px] flex h-[24px] w-full items-center justify-center">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            disabled={saving}
            className="absolute left-0 inline-flex size-[16px] cursor-pointer items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Image src="/figma/arrow-left.svg" alt="" width={16} height={16} unoptimized className="size-[16px]" />
          </button>
          <h1 className="text-center text-[16px] font-medium leading-[24px] text-[#403b3c]" tabIndex={-1}>
            Submission Review
          </h1>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border-l-4 border-coral-700 bg-coral-100 px-3.5 py-3 text-sm text-coral-700">
            <b>{error}</b>
            <br />
            {verificationBlocked
              ? "The security check couldn’t load — it’s usually blocked by the Wi-Fi network you’re on. Try switching to mobile data or another network, then reload this page."
              : "We couldn’t save your answers. Nothing was lost. Please try again."}
          </div>
        )}

        <div className="grid grid-cols-1 gap-[32px] pb-[24px] landscape-ui:grid-cols-12 landscape-ui:items-start landscape-ui:gap-[24px]">
          <section aria-labelledby="review-about-heading" className="flex flex-col gap-[12px] landscape-ui:col-span-5">
            <div className="flex items-center justify-between">
              <h2 id="review-about-heading" className="text-[16px] font-medium leading-[24px] text-[#403b3c]">
                Participant Details
              </h2>
              <button
                type="button"
                aria-label="Edit Participant Details"
                onClick={() => onEdit("about")}
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-[4px] text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#0a3e6d] underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Image src="/figma/edit-02.svg" alt="" width={12} height={12} unoptimized className="size-[12px]" />
                Edit
              </button>
            </div>
            <div className="rounded-[10px] border border-[#e0e0e0] bg-[#fdfdfd] p-[20px]">
              <RowList rows={aboutRows} />
            </div>
          </section>

          <div className="flex flex-col gap-[12px] landscape-ui:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-medium leading-[24px] text-[#403b3c]">
                Category (<span className="text-[#0a3e6d]">{selectedCount}</span>)
              </h2>
              <button
                ref={addCategoryRef}
                type="button"
                aria-label="Edit Category"
                onClick={onAddCategory}
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-[4px] text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#0a3e6d] underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Image src="/figma/edit-02.svg" alt="" width={12} height={12} unoptimized className="size-[12px]" />
                Edit
              </button>
            </div>

            {draft.modes.ground && (
              <CategoryGroupCard id="review-ground" title="Land Travel" cards={groundCards} trailingLine />
            )}
            {draft.modes.flight && (
              <CategoryGroupCard id="review-flight" title="Air Travel" cards={flightCards} />
            )}
            {draft.modes.hotel && (
              <CategoryGroupCard id="review-hotel" title="Hotel Stays" cards={hotelCards} />
            )}
          </div>
        </div>

        {/* Honeypot: tidak terlihat, tidak bisa difokus. Bot yang mengisi akan diabaikan server. */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
          <label htmlFor="form_context">Additional context</label>
          <input
            id="form_context"
            name="form_context"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        <TurnstileWidget
          key={turnstileKey}
          onVerify={handleVerify}
          onUnavailable={handleUnavailable}
        />
      </div>

      <div className="sticky bottom-0 -mx-[24px] mt-auto border-t border-[#e0e0e0] bg-[#fdfdfd] px-[24px] pb-[23px] pt-[20px] landscape-ui:-mx-[36px] landscape-ui:px-[36px] landscape-ui:py-[14px] landscape-short:py-[10px]">
        <div className="mx-auto flex w-full max-w-[880px] items-center justify-end">
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="flex min-h-[40px] cursor-pointer items-center justify-center gap-[5px] rounded-[12px] bg-[#0a3e6d] px-[16px] py-[8px] text-[16px] font-bold leading-[24px] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{saving ? "Calculating…" : "Submit"}</span>
            <Image src="/figma/circle-arrow-right.svg" alt="" width={20} height={20} unoptimized className="size-[20px] shrink-0" />
          </button>
        </div>
      </div>
    </>
  );
}

