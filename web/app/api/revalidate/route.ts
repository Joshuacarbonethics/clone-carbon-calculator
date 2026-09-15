import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getRateCard, RATE_CARD_TAG } from "@/src/lib/ratecard-cache";

export async function POST(req: Request) {
  const { secret } = (await req.json().catch(() => ({}))) as { secret?: string };
  if (!process.env.REVALIDATE_SECRET || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ ok: false, error: "secret tidak cocok" }, { status: 401 });
  }
  // Next.js 16: revalidateTag butuh argumen kedua (profil cacheLife). "max" = kedaluwarsa
  // segera, setara perilaku revalidateTag(tag) satu-argumen di versi Next sebelumnya.
  revalidateTag(RATE_CARD_TAG, "max");
  try {
    const rc = await getRateCard();
    return NextResponse.json({ ok: true, groundModes: rc.groundModes.length, hotel: rc.hotel.length });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 422 });
  }
}
