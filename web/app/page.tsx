import { Wizard } from "@/src/features/calculator/Wizard";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function Page({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const { event } = await searchParams;
  const rateCard = await getRateCard();
  return <Wizard rateCard={rateCard} event={(event ?? "").slice(0, 60)} />;
}
