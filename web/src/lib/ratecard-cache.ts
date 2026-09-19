import "server-only";
import { callGateway, type RateCardRow } from "@/src/lib/gateway";
import { buildRateCard, type RateCard } from "@/src/lib/ratecard";
import { SNAPSHOT_ROWS } from "@/src/lib/ratecard-snapshot";

// Dipakai /api/revalidate lewat revalidateTag() -- lihat catatan di fetchFreshRateCard().
export const RATE_CARD_TAG = "rate-card";

/** Ambil baris mentah dari gateway. MELEMPAR kalau gateway gagal atau sheet kosong. */
async function fetchRowsUncached(): Promise<RateCardRow[]> {
  const data = await callGateway<{ rowCount: number; rows: RateCardRow[] }>("rateCard");
  if (!data.rows?.length) throw new Error("rate card kosong");
  return data.rows;
}

/**
 * Ambil + validasi rate card LANGSUNG dari sheet: tanpa cache, tanpa fallback snapshot.
 * Sengaja bisa MELEMPAR — dipakai /api/revalidate untuk memvalidasi hasil edit ESG
 * SEBELUM cache lama yang masih bagus dibuang. getRateCard() tidak bisa dipakai untuk
 * itu karena ia menelan semua error dan mengembalikan snapshot.
 */
export async function fetchFreshRateCard(): Promise<RateCard> {
  return buildRateCard(await fetchRowsUncached());
}

/**
 * SNAPSHOT_ROWS sekarang sumber utama (lihat ratecard-snapshot.ts), bukan fallback darurat --
 * jadi source tetap "live" di sini, BUKAN "snapshot". Menandainya "snapshot" akan membuat
 * computeSubmission menandai SEMUA baris needs_review = true selamanya, padahal ini memang
 * sumber yang disengaja, bukan degradasi.
 */
export async function getRateCard(): Promise<RateCard> {
  return { ...buildRateCard(SNAPSHOT_ROWS), source: "live" };
}
