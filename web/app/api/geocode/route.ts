import { NextResponse } from "next/server";
import { geocode } from "@/src/lib/distance";
import { allow, clientIp } from "@/src/lib/ratelimit";

export async function POST(req: Request) {
  if (!allow(`geocode:${clientIp(req)}`)) {
    return NextResponse.json({ candidates: [], error: "Too many requests" }, { status: 429 });
  }
  const { query } = (await req.json().catch(() => ({}))) as { query?: string };
  if (!query || query.trim().length < 3) {
    return NextResponse.json({ candidates: [], error: "Type at least 3 characters" }, { status: 400 });
  }
  try {
    return NextResponse.json({ candidates: await geocode(query) });
  } catch (err) {
    console.error("[geocode]", err);
    return NextResponse.json({ candidates: [], error: "Lookup unavailable" }, { status: 503 });
  }
}
