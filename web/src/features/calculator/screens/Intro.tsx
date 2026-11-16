import Image from "next/image";
import { Info } from "lucide-react";
import { ArrowButton } from "../components/ArrowButton";

const READY_ITEMS = [
  { icon: "/5. Iconography/Map icon Blue.png", label: "Where you travelled from" },
  { icon: "/5. Iconography/Business Travel – Flights_Blue.png", label: "Your airports, if you flew" },
  { icon: "/5. Iconography/Accomodation_Blue.png", label: "Your hotel and number of nights" },
];

export function Intro({ event, onStart }: { event: string; onStart: () => void }) {
  const eventName = event || "this event";

  return (
    <div className="flex min-h-full flex-1 flex-col bg-navy">
      <header className="flex shrink-0 flex-col bg-navy px-5 pb-11 pt-6 text-white sm:px-6">
        <div className="flex items-center gap-3">
          <Image
            src="/Logo_Horizontal_White.png"
            alt="CarbonEthics"
            width={122}
            height={38}
            priority
            unoptimized
            className="h-auto w-[122px]"
          />
          <span aria-hidden className="h-7 w-px bg-white/45" />
          <span className="max-w-14 text-[9px] font-medium leading-[1.25] text-white/90">
            Carbon Calculator
          </span>
        </div>

        <div className="mt-7 flex flex-col items-center text-center">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-white" aria-hidden>
            <Image
              src="/5. Iconography/ Carbon footprint Icon Blue.png"
              alt=""
              width={28}
              height={28}
              unoptimized
              className="h-7 w-7 object-contain"
            />
          </span>
          <h1 className="mt-4 text-[21px] font-medium leading-tight tracking-[-0.01em] text-white" tabIndex={-1}>
            Carbon Footprint Calculator
          </h1>
          <p className="mt-3 max-w-[360px] text-[13px] font-light leading-[1.4] text-white/90">
            Use this calculator to estimate the emissions associated with your travel and accommodation for {eventName}.
          </p>
        </div>
      </header>

      <div className="-mt-5 flex min-h-[360px] flex-1 flex-col rounded-t-[20px] bg-[var(--white)] px-5 pt-7">
        <h2 className="text-[15px] font-medium text-label">Have this ready</h2>
        <ul className="mt-3 space-y-2.5">
          {READY_ITEMS.map((item) => (
            <li key={item.label} className="flex items-center gap-2.5 text-[13px] leading-5 text-label">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-frost-50" aria-hidden>
                <Image src={item.icon} alt="" width={15} height={15} unoptimized className="h-[15px] w-[15px] object-contain" />
              </span>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex gap-2.5 rounded-[11px] border border-navy bg-frost-25 px-3 py-3 text-[12px] leading-[1.4] text-navy">
          <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 fill-navy stroke-white" />
          <p>
            <b>We assume round trip travel.</b> Just tell us where you came from, and we’ll count the journey there and back.
          </p>
        </div>

        <div className="sticky bottom-0 -mx-5 mt-auto flex justify-end border-t border-line bg-[var(--white)] px-5 pb-4 pt-3">
          <ArrowButton type="button" size="compact" onClick={onStart}>Start Calculate</ArrowButton>
        </div>
      </div>
    </div>
  );
}
