import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { fetchFreshRateCard, RATE_CARD_TAG } from "@/src/lib/ratecard-cache";
import { allow, clientIp } from "@/src/lib/ratelimit";

export async function POST(req: Request) {
  // Endpoint ini normalnya hanya dipanggil trigger Apps Script setelah ESG mengedit sheet —
  // beberapa kali sehari, bukan beberapa kali sedetik. Batas rendah supaya tebakan secret
  // beruntun tidak gratis. Empat route lain sudah memakai pola allow() yang sama.
  if (!allow(`revalidate:${clientIp(req)}`, 10, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  // `as` hanya berlaku saat kompilasi. Body JSON `null` lolos dari .catch() (parse-nya
  // berhasil), lalu destructuring null melempar TypeError -> 500 tak terkendali.
  // Pola dua baris yang sama sudah dipakai di /api/geocode dan /api/distance.
  const parsed = (await req.json().catch(() => null)) as { secret?: unknown } | null;
  const secret = parsed && typeof parsed.secret === "string" ? parsed.secret : "";
  if (!process.env.REVALIDATE_SECRET || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ ok: false, error: "secret tidak cocok" }, { status: 401 });
  }

  // VALIDASI DULU, BARU BUANG CACHE. Urutan ini load-bearing: kalau revalidateTag jalan
  // lebih dulu, cache lama yang masih bagus sudah telanjur hilang saat ternyata hasil edit
  // ESG rusak. fetchFreshRateCard() sengaja mengambil langsung dari gateway tanpa fallback
  // snapshot, jadi rate card yang rusak benar-benar MELEMPAR di sini — getRateCard() tidak
  // pernah bisa melempar (ia menelan error dan mengembalikan snapshot), sehingga endpoint ini
  // dulu selalu 200 apa pun isinya.
  //
  // Validasi yang berlaku saat ini hanya yang sudah dilakukan buildRateCard: kelengkapan
  // 4 baris pesawat, minimal 1 baris hotel, dan konsistensi unit per jenis baris. Validator
  // invarian penuh dari spec §3.4 (EF_t = CO2+CH4+N2O, EF_kg = EF_t x 1000, dll.) BELUM ada —
  // sengaja di luar lingkup, dicatat sebagai follow-up.
  let rc;
  try {
    rc = await fetchFreshRateCard();
  } catch (err) {
    console.error("[revalidate] rate card baru ditolak, cache lama dipertahankan:", err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 422 });
  }

  // { expire: 0 } memaksa cache miss keras secara langsung. Profil bernama "max" hanya
  // menandai entry stale-but-still-served (tetap disajikan sambil refetch di background),
  // jadi edit sheet baru akan terlihat setelah request berikutnya - bukan yang ini. Lihat
  // panduan revalidateTag Next.js untuk kasus webhook/route handler yang memicu invalidasi.
  revalidateTag(RATE_CARD_TAG, { expire: 0 });
  return NextResponse.json({ ok: true, groundModes: rc.groundModes.length, hotel: rc.hotel.length });
}
