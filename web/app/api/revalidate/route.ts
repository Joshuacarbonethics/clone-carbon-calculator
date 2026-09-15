import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getRateCard, RATE_CARD_TAG } from "@/src/lib/ratecard-cache";

export async function POST(req: Request) {
  const { secret } = (await req.json().catch(() => ({}))) as { secret?: string };
  if (!process.env.REVALIDATE_SECRET || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ ok: false, error: "secret tidak cocok" }, { status: 401 });
  }
  // { expire: 0 } memaksa cache miss keras secara langsung. Profil bernama "max" hanya
  // menandai entry stale-but-still-served (tetap disajikan sambil refetch di background),
  // jadi edit sheet baru akan terlihat setelah request berikutnya - bukan yang ini. Lihat
  // panduan revalidateTag Next.js untuk kasus webhook/route handler yang memicu invalidasi.
  revalidateTag(RATE_CARD_TAG, { expire: 0 });
  try {
    const rc = await getRateCard();
    return NextResponse.json({ ok: true, groundModes: rc.groundModes.length, hotel: rc.hotel.length });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 422 });
  }
}
