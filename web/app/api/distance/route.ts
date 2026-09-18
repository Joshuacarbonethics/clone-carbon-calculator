import { NextResponse } from "next/server";
import { getDistanceKm } from "@/src/lib/distance";
import { allow, clientIp } from "@/src/lib/ratelimit";

interface Body { from?: { lat?: number; lng?: number }; to?: { lat?: number; lng?: number } }

const valid = (p?: { lat?: number; lng?: number }): p is { lat: number; lng: number } =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

export async function POST(req: Request) {
  // Jatah dihitung untuk event fisik: SEMUA tamu di WiFi venue keluar sebagai satu IP (NAT),
  // jadi angkanya harus muat puluhan tamu sekaligus, bukan cuma satu orang. Lihat
  // tests/event-capacity.test.ts.
  if (!allow(`distance:${clientIp(req)}`, 150)) {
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
    // Default: getDistanceKm cuma coba Apps Script. Kalau ENABLE_DISTANCE_FALLBACK=true, sudah
    // coba ORS -> OSRM -> Apps Script duluan. 503 di sini berarti semua penyedia yang aktif
    // gagal. Ground.tsx lalu otomatis pakai estimasi garis lurus (haversine) di sisi klien.
    console.error("[distance]", err);
    return NextResponse.json({ error: "Distance unavailable" }, { status: 503 });
  }
}
