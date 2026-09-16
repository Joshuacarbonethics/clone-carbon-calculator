import "server-only";
import { unstable_cache } from "next/cache";
import { callGateway, type RateCardRow } from "@/src/lib/gateway";
import { buildRateCard, type RateCard } from "@/src/lib/ratecard";
import { SNAPSHOT_ROWS } from "@/src/lib/ratecard-snapshot";

export const RATE_CARD_TAG = "rate-card";

/** Ambil baris mentah dari gateway. MELEMPAR kalau gateway gagal atau sheet kosong. */
async function fetchRowsUncached(): Promise<RateCardRow[]> {
  const data = await callGateway<{ rowCount: number; rows: RateCardRow[] }>("rateCard");
  if (!data.rows?.length) throw new Error("rate card kosong");
  return data.rows;
}

const fetchRows = unstable_cache(fetchRowsUncached, ["rate-card-rows"], {
  tags: [RATE_CARD_TAG],
  revalidate: 3600,
});

/**
 * Ambil + validasi rate card LANGSUNG dari sheet: tanpa cache, tanpa fallback snapshot.
 * Sengaja bisa MELEMPAR — dipakai /api/revalidate untuk memvalidasi hasil edit ESG
 * SEBELUM cache lama yang masih bagus dibuang. getRateCard() tidak bisa dipakai untuk
 * itu karena ia menelan semua error dan mengembalikan snapshot.
 */
export async function fetchFreshRateCard(): Promise<RateCard> {
  return buildRateCard(await fetchRowsUncached());
}

export async function getRateCard(): Promise<RateCard> {
  try {
    return { ...buildRateCard(await fetchRows()), source: "live" };
  } catch (err) {
    // Lantai: snapshot yang dibekukan saat build. Form tetap jalan walau sheet tak terjangkau.
    // `source: "snapshot"` merambat ke computeSubmission, yang menandai SEMUA baris hasil
    // hitungan ini needs_review = true — angka dari faktor beku tidak boleh masuk laporan
    // tanpa ditinjau, dan ketahuannya tidak boleh bergantung pada forensik rate_card_version.
    console.error("[rate-card] memakai snapshot build:", err);
    return { ...buildRateCard(SNAPSHOT_ROWS), source: "snapshot" };
  }
}
