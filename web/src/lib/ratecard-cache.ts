import "server-only";
import { unstable_cache } from "next/cache";
import { callGateway, type RateCardRow } from "@/src/lib/gateway";
import { buildRateCard, type RateCard } from "@/src/lib/ratecard";
import { SNAPSHOT_ROWS } from "@/src/lib/ratecard-snapshot";

export const RATE_CARD_TAG = "rate-card";

const fetchRows = unstable_cache(
  async (): Promise<RateCardRow[]> => {
    const data = await callGateway<{ rowCount: number; rows: RateCardRow[] }>("rateCard");
    if (!data.rows?.length) throw new Error("rate card kosong");
    return data.rows;
  },
  ["rate-card-rows"],
  { tags: [RATE_CARD_TAG], revalidate: 3600 },
);

export async function getRateCard(): Promise<RateCard> {
  try {
    return buildRateCard(await fetchRows());
  } catch (err) {
    // Lantai: snapshot yang dibekukan saat build. Form tetap jalan walau sheet tak terjangkau.
    console.error("[rate-card] memakai snapshot build:", err);
    return buildRateCard(SNAPSHOT_ROWS);
  }
}
