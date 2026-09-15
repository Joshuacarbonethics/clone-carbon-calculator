/**
 * Pembatas per IP, best-effort. Di serverless tiap instance punya memori sendiri,
 * jadi batas ini tidak global. Tujuannya meredam pemanggilan beruntun dari satu klien,
 * bukan menjadi pertahanan tunggal. Kuota Maps juga dilindungi cache di Apps Script.
 */
const hits = new Map<string, number[]>();

export function allow(key: string, limit = 30, windowMs = 60_000, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
}
