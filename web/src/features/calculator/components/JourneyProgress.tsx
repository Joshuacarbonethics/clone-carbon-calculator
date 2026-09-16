import Image from "next/image";
import { selectedTravelSteps, type Modes, type Step, type TravelStep } from "../state";

export type JourneyNavStep = "about" | TravelStep;

interface Props {
  modes: Modes;
  active: TravelStep;
  visited: ReadonlySet<Step>;
  onNavigate: (step: JourneyNavStep) => void;
}

const TRAVEL_ITEMS = {
  ground: { label: "Ground Trips", icon: "/5. Iconography/Map icon Blue.png" },
  flight: { label: "Flight", icon: "/5. Iconography/Business Travel – Flights_Blue.png" },
  hotel: { label: "Hotel Stays", icon: "/5. Iconography/Accomodation_Blue.png" },
} satisfies Record<TravelStep, { label: string; icon: string }>;

function AboutIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-none stroke-navy" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="3" />
      <path d="M6.5 19c.4-3.4 2.4-5.2 5.5-5.2s5.1 1.8 5.5 5.2" />
    </svg>
  );
}

export function JourneyProgress({ modes, active, visited, onNavigate }: Props) {
  const items: Array<{ key: JourneyNavStep; label: string; icon?: string }> = [
    { key: "about", label: "About You" },
    ...selectedTravelSteps(modes).map((key) => ({ key, ...TRAVEL_ITEMS[key] })),
  ];

  return (
    <nav aria-label="Calculator progress" className="border-b border-line bg-white px-2.5 pt-3">
      <ol className="flex items-start">
        {items.map((item) => {
          const current = item.key === active;
          const canNavigate = visited.has(item.key) && !current;
          const complete = visited.has(item.key) && !current;
          return (
            <li key={item.key} className="min-w-0 flex-1">
              <button
                type="button"
                aria-label={item.label}
                aria-current={current ? "step" : undefined}
                disabled={!canNavigate}
                onClick={() => onNavigate(item.key)}
                className={`relative flex w-full flex-col items-center gap-1 pb-2 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/30 ${
                  current ? "text-label" : visited.has(item.key) ? "text-muted" : "text-muted/65"
                }`}
              >
                <span className="relative grid h-10 w-10 place-items-center rounded-full bg-frost-100">
                  {item.icon ? (
                    <Image src={item.icon} alt="" width={19} height={19} className="h-[19px] w-[19px] object-contain" />
                  ) : (
                    <AboutIcon />
                  )}
                  {complete && (
                    <span aria-hidden className="absolute -right-0.5 -top-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-[#51B9A6] text-[9px] font-bold leading-none text-white">✓</span>
                  )}
                </span>
                <span className="whitespace-nowrap text-[9px] leading-tight">{item.label}</span>
                {current && <span aria-hidden className="absolute inset-x-[18%] bottom-0 h-0.5 bg-navy" />}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
