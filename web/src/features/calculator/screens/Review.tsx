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

function RowList({ rows }: { rows: ReviewRow[] }) {
  return (
    <dl className="flex w-full flex-col gap-[calc(4px_+_6_*_var(--hpx))]">
      {rows.map((row, rowIndex) => (
        <div key={`${row.label}-${rowIndex}`} className="flex flex-col gap-[calc(4px_+_6_*_var(--hpx))]">
          {rowIndex > 0 && <div className="h-px w-full bg-[#eaeaea]" />}
          <div className="flex items-start justify-between gap-3 ultra-narrow:flex-col ultra-narrow:items-start ultra-narrow:gap-0.5">
            <dt className="shrink-0 whitespace-nowrap text-[length:var(--f-rev-row)] font-light leading-[var(--f-rev-row-lh)] tracking-[0.14px] text-[#727272] ultra-narrow:whitespace-normal">
              {row.label}
            </dt>
            <dd className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-right text-[length:var(--f-rev-row)] font-normal leading-[var(--f-rev-row-lh)] tracking-[0.14px] text-[#2a2728] tabular-nums ultra-narrow:w-full ultra-narrow:text-left">
              {row.value || "—"}
            </dd>
          </div>
        </div>
      ))}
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
}: {
  id: string;
  title: string;
  cards: ReviewCard[];
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="flex w-full flex-col gap-[var(--f-card-gap)] rounded-[var(--f-card-r)] border border-[#e0e0e0] bg-[#fdfdfd] p-[var(--f-card-p)]"
    >
      <h3 id={`${id}-heading`} className="text-[length:var(--f-rev-h3)] font-medium leading-[1.4] text-[#2a2728]">
        {title}
      </h3>
      {cards.map((card, cardIndex) => (
        <div
          key={`${id}-${cardIndex}`}
          className={`flex flex-col gap-[calc(5px_+_9_*_var(--hpx))] ${cardIndex > 0 ? "border-t border-[#e0e0e0] pt-[calc(7px_+_9_*_var(--hpx))]" : ""}`}
        >
          {card.badge && (
            <span className="inline-flex self-start rounded-[20px] border border-[#d8e9f5] bg-[#f3fbfd] px-[calc(7px_+_3_*_var(--wpx))] py-[calc(1px_+_2_*_var(--hpx))] text-[length:calc(9.5px_+_1.5_*_var(--tpx))] font-medium leading-[1.4] tracking-[0.36px] text-[#0a3e6d]">
              {card.badge}
            </span>
          )}
          <RowList rows={card.rows} />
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
      <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col">
        <div className="relative mb-[calc(4px_+_16_*_var(--hpx))] flex min-h-[var(--f-back-btn)] w-full items-center justify-center landscape-ui:justify-start landscape-ui:gap-[8px] micro-widget:mb-[3px] micro-widget:justify-start micro-widget:gap-[3px]">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            disabled={saving}
            className="absolute -left-[calc(4px_+_4_*_var(--wpx))] inline-flex size-[var(--f-back-btn)] cursor-pointer items-center justify-center rounded-full outline-none transition hover:bg-[#eaf6fd]/80 focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50 landscape-ui:static landscape-ui:-ml-[calc(4px_+_4_*_var(--wpx))] micro-widget:static micro-widget:-ml-[2px] micro-widget:shrink-0"
          >
            <Image src="/figma/arrow-left.svg" alt="" width={16} height={16} unoptimized className="size-[var(--f-back-icon)]" />
          </button>
          <h1
            className="text-center text-[length:var(--f-rev-h1)] font-medium leading-[1.4] tracking-[-0.1px] text-[#2a2728] landscape-ui:text-left micro-widget:text-left"
            tabIndex={-1}
          >
            Submission Review
          </h1>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border-l-4 border-coral-700 bg-coral-100 px-3.5 py-3 text-sm text-coral-700 micro-widget:mb-[4px] micro-widget:px-[6px] micro-widget:py-[4px] micro-widget:text-[9px] micro-widget:leading-[1.3]">
            <b>{error}</b>
            <br />
            {verificationBlocked
              ? "The security check couldn’t load — it’s usually blocked by the Wi-Fi network you’re on. Try switching to mobile data or another network, then reload this page."
              : "We couldn’t save your answers. Nothing was lost. Please try again."}
          </div>
        )}

        <div className="grid grid-cols-1 gap-[calc(8px_+_20_*_var(--hpx))] pb-[calc(6px_+_18_*_var(--hpx))] landscape-ui:grid-cols-[minmax(336px,5fr)_minmax(0,7fr)] landscape-ui:items-start landscape-ui:gap-x-[calc(14px_+_10_*_var(--wpx))] micro-widget:grid-cols-1 micro-widget:gap-[5px] micro-widget:pb-[4px]">
          <section
            aria-labelledby="review-about-heading"
            className="flex min-w-0 flex-col gap-[calc(4px_+_8_*_var(--hpx))] landscape-ui:lg:sticky landscape-ui:lg:top-0 micro-widget:gap-[3px]"
          >
            <div className="flex items-center justify-between">
              <h2 id="review-about-heading" className="text-[length:var(--f-rev-h2)] font-medium leading-[1.4] text-[#403b3c]">
                Participant Details
              </h2>
              <button
                type="button"
                aria-label="Edit Participant Details"
                onClick={() => onEdit("about")}
                disabled={saving}
                className="-mr-[6px] inline-flex cursor-pointer items-center gap-[5px] rounded-[6px] px-[6px] py-[calc(2px_+_2_*_var(--hpx))] text-[length:var(--f-label-fs)] font-normal leading-[var(--f-label-lh)] tracking-[0.36px] text-[#0a3e6d] underline underline-offset-2 transition hover:bg-[#eaf6fd]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50 micro-widget:mr-0 micro-widget:gap-[3px] micro-widget:px-[3px]"
              >
                <Image src="/figma/edit-02.svg" alt="" width={12} height={12} unoptimized className="size-[calc(10px_+_2_*_var(--tpx))]" />
                Edit
              </button>
            </div>
            <div className="rounded-[var(--f-card-r)] border border-[#e0e0e0] bg-[#fdfdfd] p-[var(--f-card-p)]">
              <RowList rows={aboutRows} />
            </div>
          </section>

          <div className="flex min-w-0 flex-col gap-[calc(4px_+_8_*_var(--hpx))] micro-widget:gap-[3px]">
            <div className="flex items-center justify-between">
              <h2 className="text-[length:var(--f-rev-h2)] font-medium leading-[1.4] text-[#403b3c]">
                Category (<span className="text-[#0a3e6d]">{selectedCount}</span>)
              </h2>
              <button
                ref={addCategoryRef}
                type="button"
                aria-label="Edit Category"
                onClick={onAddCategory}
                disabled={saving}
                className="-mr-[6px] inline-flex cursor-pointer items-center gap-[5px] rounded-[6px] px-[6px] py-[calc(2px_+_2_*_var(--hpx))] text-[length:var(--f-label-fs)] font-normal leading-[var(--f-label-lh)] tracking-[0.36px] text-[#0a3e6d] underline underline-offset-2 transition hover:bg-[#eaf6fd]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50 micro-widget:mr-0 micro-widget:gap-[3px] micro-widget:px-[3px]"
              >
                <Image src="/figma/edit-02.svg" alt="" width={12} height={12} unoptimized className="size-[calc(10px_+_2_*_var(--tpx))]" />
                Edit
              </button>
            </div>

            {draft.modes.ground && (
              <CategoryGroupCard id="review-ground" title="Land Travel" cards={groundCards} />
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

      <div className="sticky bottom-0 -mx-[var(--f-shell-px)] mt-auto border-t border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-shell-px)] py-[var(--f-footer-py)] nano-short:static nano-short:mx-0 nano-short:border-t-0 nano-short:px-0 nano-short:py-[5px] micro-widget:py-[2px]">
        <div className="mx-auto flex w-full max-w-[1040px] items-center justify-end">
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="group flex min-h-[var(--f-cta-h)] cursor-pointer items-center justify-center gap-[calc(5px_+_3_*_var(--wpx))] whitespace-nowrap rounded-[var(--f-cta-r)] bg-[#0a3e6d] px-[calc(12px_+_8_*_var(--wpx))] py-[calc(2px_+_6_*_var(--hpx))] text-[length:var(--f-cta-fs)] font-bold leading-[var(--f-cta-lh)] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 micro-widget:w-full"
          >
            <span className="whitespace-nowrap">{saving ? "Calculating…" : "Submit"}</span>
            <Image
              src="/figma/circle-arrow-right.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[var(--f-cta-icon)] shrink-0 transition-transform group-hover:translate-x-0.5"
            />
          </button>
        </div>
      </div>
    </>
  );
}

