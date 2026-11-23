import { Wizard } from "@/src/features/calculator/Wizard";
import { parseLayoutMode, parseShowToggle } from "@/src/features/calculator/embed";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<{
    event?: string | string[];
    view?: string | string[];
    toggle?: string | string[];
  }>;
}) {
  const { event, view, toggle } = await searchParams;
  const eventParam = Array.isArray(event) ? event[0] : event;
  const initialView = parseLayoutMode(view);
  const showViewToggle = parseShowToggle(toggle);
  const rateCard = await getRateCard();
  return (
    <Wizard
      rateCard={rateCard}
      event={(eventParam ?? "").slice(0, 60)}
      embedded
      initialView={initialView}
      showViewToggle={showViewToggle}
    />
  );
}
