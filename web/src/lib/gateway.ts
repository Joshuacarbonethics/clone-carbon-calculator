import "server-only";

export class GatewayError extends Error {
  constructor(public action: string, message: string) {
    super(`[gateway:${action}] ${message}`);
    this.name = "GatewayError";
  }
}

export interface RateCardRow {
  row: number; activity: string; unit: string; factorCategory: string;
  ef: number; geography: string; source: string; datasetYear: string;
}

const TIMEOUT_MS = 30_000;

export async function callGateway<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!url || !secret) throw new GatewayError(action, "APPS_SCRIPT_URL / APPS_SCRIPT_SECRET belum diisi");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // Content-Type text/plain disengaja: Apps Script tidak menangani preflight.
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, secret, ...payload }),
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let parsed: unknown;
    try { parsed = JSON.parse(text); }
    catch { throw new GatewayError(action, `respons bukan JSON: ${text.slice(0, 200)}`); }

    const body = parsed as { ok?: boolean; data?: T; error?: string };
    // Apps Script SELALU balas 200. Status HTTP tidak bisa dipakai.
    if (!body.ok) throw new GatewayError(action, body.error ?? "ok=false tanpa pesan");
    return body.data as T;
  } finally {
    clearTimeout(timer);
  }
}
