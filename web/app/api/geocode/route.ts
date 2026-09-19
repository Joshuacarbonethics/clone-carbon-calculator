import { NextResponse } from "next/server";
import { geocode } from "@/src/lib/distance";
import { reversePlace, searchPlaces } from "@/src/lib/places";
import { allow, clientIp } from "@/src/lib/ratelimit";

export const maxDuration = 45;

interface Body { query?: unknown; lat?: unknown; lng?: unknown; provider?: unknown }

function isLatitude(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -90 && value <= 90;
}

function isLongitude(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -180 && value <= 180;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;

  const hasCoordinates = body && (body.lat !== undefined || body.lng !== undefined);
  if (hasCoordinates && (!isLatitude(body.lat) || !isLongitude(body.lng))) {
    return NextResponse.json({ candidate: null, error: "Invalid coordinates" }, { status: 400 });
  }

  if (body && isLatitude(body.lat) && isLongitude(body.lng)) {
    if (!allow(`geocode-reverse:${clientIp(req)}`, 150)) {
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
  if (!allow(rateKey, useGoogle ? 40 : 150)) {
    return NextResponse.json({ candidates: [], error: "Too many requests" }, { status: 429 });
  }

  const query = body && typeof body.query === "string" ? body.query.trim() : "";
  if (query.length < 3 || query.length > 200) {
    return NextResponse.json({ candidates: [], error: "Type between 3 and 200 characters" }, { status: 400 });
  }
  try {
    const candidates = useGoogle ? await geocode(query) : await searchPlaces(query);
    return NextResponse.json({ candidates });
  } catch (error) {
    console.error("[geocode]", error);
    return NextResponse.json({ candidates: [], error: "Lookup unavailable" }, { status: 503 });
  }
}
