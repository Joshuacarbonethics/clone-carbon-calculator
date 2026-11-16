import Image from "next/image";
import { selectedTravelSteps, type Modes, type TravelStep } from "../state";

export type JourneyNavStep = TravelStep;

interface Props {
  modes: Modes;
  active: TravelStep;
  completed: ReadonlySet<TravelStep>;
  onNavigate: (step: JourneyNavStep) => void;
}

const TRAVEL_ITEMS = {
  ground: { label: "Ground Trips", icon: "/5. Iconography/Map icon Blue.png" },
  flight: { label: "Flight", icon: "/5. Iconography/Business Travel – Flights_Blue.png" },
  hotel: { label: "Hotel Stays", icon: "/5. Iconography/Accomodation_Blue.png" },
} satisfies Record<TravelStep, { label: string; icon: string }>;

export function JourneyProgress({ modes, active, completed, onNavigate }: Props) {
  const items = selectedTravelSteps(modes).map((key) => ({ key, ...TRAVEL_ITEMS[key] }));

  return (
    <nav aria-label="Calculator progress" className="border-b border-line bg-white px-2.5 pt-3">
      <ol className="flex items-start">
        {items.map((item) => {
          const current = item.key === active;
          const complete = completed.has(item.key);
          const statusId = `journey-${item.key}-status`;
          return (
            <li key={item.key} className="min-w-0 flex-1">
              <button
                type="button"
                aria-label={item.label}
                aria-current={current ? "step" : undefined}
                aria-describedby={complete ? statusId : undefined}
                onClick={() => onNavigate(item.key)}
                className={`relative flex w-full flex-col items-center gap-1 pb-2 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy/30 ${
                  current ? "text-label" : complete ? "text-muted" : "text-muted/65"
                }`}
              >
                <span className="relative grid h-10 w-10 place-items-center rounded-full bg-frost-100">
                  <Image src={item.icon} alt="" width={19} height={19} className="h-[19px] w-[19px] object-contain" />
                  {complete && (
                    <span aria-hidden className="absolute -right-0.5 -top-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-[#51B9A6] text-white">
                      <svg aria-hidden width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m2.5 6 2.1 2.1L9.5 3.5" />
                      </svg>
                    </span>
                  )}
                </span>
                <span className="whitespace-nowrap text-[9px] leading-tight">{item.label}</span>
                {complete && <span id={statusId} className="sr-only">Completed</span>}
                {current && <span aria-hidden className="absolute inset-x-[18%] bottom-0 h-0.5 bg-navy" />}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
