import { Wizard } from "@/src/features/calculator/Wizard";
import { parseLayoutMode } from "@/src/features/calculator/embed";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<{
    event?: string | string[];
    view?: string | string[];
  }>;
}) {
  const { event, view } = await searchParams;
  const eventParam = Array.isArray(event) ? event[0] : event;
  const initialView = parseLayoutMode(view);
  const rateCard = await getRateCard();
  return (
    <Wizard
      rateCard={rateCard}
      event={(eventParam ?? "").slice(0, 60)}
      embedded
      initialView={initialView}
    />
  );
}
