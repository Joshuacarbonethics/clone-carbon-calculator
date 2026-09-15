import { NextResponse } from "next/server";
import { getDistanceKm } from "@/src/lib/distance";
import { allow, clientIp } from "@/src/lib/ratelimit";

interface Body { from?: { lat?: number; lng?: number }; to?: { lat?: number; lng?: number } }

const valid = (p?: { lat?: number; lng?: number }): p is { lat: number; lng: number } =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

export async function POST(req: Request) {
  if (!allow(`distance:${clientIp(req)}`)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const parsed = (await req.json().catch(() => null)) as Body | null;
  const body: Body = parsed && typeof parsed === "object" ? parsed : {};
  if (!valid(body.from) || !valid(body.to)) {
    return NextResponse.json({ error: "Invalid points" }, { status: 400 });
  }
  try {
    return NextResponse.json({ km: await getDistanceKm(body.from, body.to) });
  } catch (err) {
    // 503 memberi tahu browser untuk menawarkan isian km manual.
    console.error("[distance]", err);
    return NextResponse.json({ error: "Distance unavailable" }, { status: 503 });
  }
}
