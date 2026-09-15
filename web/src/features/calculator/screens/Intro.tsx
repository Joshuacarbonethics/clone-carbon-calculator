import { ArrowButton } from "../components/ArrowButton";
import { StickyNav } from "../components/StickyNav";

export function Intro({ event, onStart }: { event: string; onStart: () => void }) {
  return (
    <>
      {event && (
        <span className="mb-2.5 self-start rounded-full border border-frost-300 bg-frost-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-navy">
          Event: {event}
        </span>
      )}
      <h1 className="mb-2.5 text-[26px] font-semibold leading-tight tracking-tight text-navy" tabIndex={-1}>
        What’s the carbon footprint of your trip to this event?
      </h1>
      <p className="mb-4 text-[15px] leading-relaxed text-label">
        Tell us how you travelled and where you stayed, and we’ll estimate the emissions. It takes about 3 minutes.
      </p>
      <p className="mb-3.5 rounded-xl bg-frost-50 px-3.5 py-3 text-sm leading-normal text-label">
        <b className="text-navy">We assume round trip travel.</b> Just tell us where you came from, and we’ll count the journey there and back.
      </p>
      <p className="text-[13px] leading-normal text-muted">
        We use your name and email only to match your answers to your event registration.
      </p>
      <StickyNav><ArrowButton type="button" onClick={onStart}>Start</ArrowButton></StickyNav>
    </>
  );
}
