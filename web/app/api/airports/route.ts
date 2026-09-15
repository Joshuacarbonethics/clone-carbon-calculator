import { NextResponse } from "next/server";
import { getAirports, searchAirports } from "@/src/lib/airports";

export async function GET(req: Request) {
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
