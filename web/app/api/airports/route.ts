import { NextResponse } from "next/server";
import { getAirports, searchAirports } from "@/src/lib/airports";
import { allow, clientIp } from "@/src/lib/ratelimit";

export async function GET(req: Request) {
  if (!allow(`airports:${clientIp(req)}`, 60)) {
    return NextResponse.json({ results: [], error: "Too many requests" }, { status: 429 });
  }
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) return NextResponse.json({ results: [] });
  try {
    const results = searchAirports(await getAirports(), q);
    return NextResponse.json({ results });
  } catch (err) {
    console.error("[airports]", err);
    return NextResponse.json({ results: [], error: "airport lookup failed" }, { status: 503 });
  }
}
