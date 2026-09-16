import { NextResponse } from "next/server";
import { geocode } from "@/src/lib/distance";
import { reversePlace, searchPlaces } from "@/src/lib/places";
import { allow, clientIp } from "@/src/lib/ratelimit";

interface Body { query?: unknown; lat?: unknown; lng?: unknown; provider?: unknown }

function isCoordinate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;

  if (body && isCoordinate(body.lat) && isCoordinate(body.lng)) {
    if (!allow(`geocode-reverse:${clientIp(req)}`, 30)) {
      return NextResponse.json({ candidate: null, error: "Too many requests" }, { status: 429 });
    }
    try {
      return NextResponse.json({ candidate: await reversePlace(body.lat, body.lng) });
    } catch (error) {
      console.error("[geocode:reverse]", error);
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
  } catch (error) {
    console.error("[geocode]", error);
    return NextResponse.json({ candidates: [], error: "Lookup unavailable" }, { status: 503 });
  }
}
