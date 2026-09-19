import { NextResponse } from "next/server";
import { defaultAirports, getAirports, searchAirports } from "@/src/lib/airports";
import { allow, clientIp } from "@/src/lib/ratelimit";

export async function GET(req: Request) {
  if (!allow(`airports:${clientIp(req)}`, 200)) {
    return NextResponse.json({ results: [], error: "Too many requests" }, { status: 429 });
  }
  const q = new URL(req.url).searchParams.get("q") ?? "";
  try {
    const airports = await getAirports();
    const results = q.trim().length < 2
      ? defaultAirports(airports)
      : searchAirports(airports, q);
    return NextResponse.json({ results });
  } catch (err) {
    console.error("[airports]", err);
    return NextResponse.json({ results: [], error: "airport lookup failed" }, { status: 503 });
  }
}
