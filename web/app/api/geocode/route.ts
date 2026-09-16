import { NextResponse } from "next/server";
import { geocode } from "@/src/lib/distance";
import { reversePlace, searchPlaces } from "@/src/lib/places";
import { allow, clientIp } from "@/src/lib/ratelimit";

interface Body { query?: unknown; lat?: unknown; lng?: unknown; provider?: unknown }

const isCoord = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;

  // Tiga alur numpang endpoint ini dengan karakter beda: live-suggestion (ketik) nembak tiap
  // ~300ms, "Search more" numpang kuota Apps Script yang paling terbatas, dan klik peta jarang
  // tapi HARUS selalu berhasil. Key rate-limit dipisah per alur -- kalau digabung satu bucket,
  // ketikan yang banyak bisa menghabiskan jatah sebelum klik peta sempat jalan, dan reverse-
  // geocode jatuh ke fallback koordinat padahal Photon punya hasilnya.
  if (body && isCoord(body.lat) && isCoord(body.lng)) {
    if (!allow(`geocode-reverse:${clientIp(req)}`, 30)) {
      return NextResponse.json({ candidate: null, error: "Too many requests" }, { status: 429 });
    }
    try {
      return NextResponse.json({ candidate: await reversePlace(body.lat, body.lng) });
    } catch (err) {
      console.error("[geocode:reverse]", err);
      return NextResponse.json({ candidate: null, error: "Lookup unavailable" }, { status: 503 });
    }
  }

  const useGoogle = body?.provider === "google";
  const rateKey = useGoogle ? `geocode-google:${clientIp(req)}` : `geocode:${clientIp(req)}`;
  if (!allow(rateKey, useGoogle ? 10 : 30)) {
    return NextResponse.json({ candidates: [], error: "Too many requests" }, { status: 429 });
  }

  const query = body && typeof body.query === "string" ? body.query : "";
  if (!query || query.trim().length < 3) {
    return NextResponse.json({ candidates: [], error: "Type at least 3 characters" }, { status: 400 });
  }
  try {
    const candidates = useGoogle ? await geocode(query) : await searchPlaces(query);
    return NextResponse.json({ candidates });
  } catch (err) {
    console.error("[geocode]", err);
    return NextResponse.json({ candidates: [], error: "Lookup unavailable" }, { status: 503 });
  }
}
