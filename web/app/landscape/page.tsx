import { Wizard } from "@/src/features/calculator/Wizard";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function LandscapePage({
  searchParams,
}: {
  searchParams: Promise<{
    event?: string | string[];
    embed?: string | string[];
  }>;
}) {
  const { event, embed } = await searchParams;
  const eventParam = Array.isArray(event) ? event[0] : event;
  const embedParam = Array.isArray(embed) ? embed[0] : embed;
  const embedded = embedParam === "1" || embedParam === "true";
  const rateCard = await getRateCard();
  return (
    <Wizard
      rateCard={rateCard}
      event={(eventParam ?? "").slice(0, 60)}
      embedded={embedded}
      initialView="landscape"
    />
  );
}
