import { Wizard } from "@/src/features/calculator/Wizard";
import { parseLayoutMode, parseShowToggle } from "@/src/features/calculator/embed";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    event?: string | string[];
    embed?: string | string[];
    view?: string | string[];
    toggle?: string | string[];
  }>;
}) {
  const { event, embed, view, toggle } = await searchParams;
  // Next memberi string[] kalau parameter yang sama muncul lebih dari sekali (?event=a&event=b).
  // Ambil yang pertama; tanpa ini .slice() menghasilkan array, yang nanti ditolak schema
  // di langkah terakhir.
  const eventParam = Array.isArray(event) ? event[0] : event;
  const embedParam = Array.isArray(embed) ? embed[0] : embed;
  const embedded = embedParam === "1" || embedParam === "true";
  const initialView = parseLayoutMode(view);
  const showViewToggle = parseShowToggle(toggle);
  const rateCard = await getRateCard();
  return (
    <Wizard
      rateCard={rateCard}
      event={(eventParam ?? "").slice(0, 60)}
      embedded={embedded}
      initialView={initialView}
      showViewToggle={showViewToggle}
    />
  );
}

