import { Wizard } from "@/src/features/calculator/Wizard";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function Page({ searchParams }: { searchParams: Promise<{ event?: string | string[] }> }) {
  const { event } = await searchParams;
  // Next memberi string[] kalau parameter yang sama muncul lebih dari sekali (?event=a&event=b).
  // Ambil yang pertama; tanpa ini .slice() menghasilkan array, yang nanti ditolak schema
  // di langkah terakhir.
  const eventParam = Array.isArray(event) ? event[0] : event;
  const rateCard = await getRateCard();
  return <Wizard rateCard={rateCard} event={(eventParam ?? "").slice(0, 60)} />;
}
