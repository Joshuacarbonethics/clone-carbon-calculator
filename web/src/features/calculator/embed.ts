import type { Result, Step } from "./state";

export const EMBED_MESSAGE_SOURCE = "carbonethics-calculator" as const;

export type LayoutMode = "mobile" | "landscape";

/**
 * Threshold tunggal untuk mengizinkan mode tampilan landscape di standalone:
 * - Layar landscape >= 768px (desktop, tablet landscape), ATAU
 * - HP yang diputar landscape (lebar >= 640px, tinggi <= 500px, orientasi landscape).
 * Di dalam iframe (`EMBED_LANDSCAPE_QUERY`), begitu lebar >= 560px dengan rasio landscape,
 * langsung beralih ke landscape full agar tidak pernah menyisakan ruang kosong di kiri/kanan.
 */
export const LANDSCAPE_THRESHOLD_QUERY =
  "(min-width: 768px) and (orientation: landscape), (min-width: 640px) and (max-height: 500px) and (orientation: landscape)";

export const EMBED_LANDSCAPE_QUERY = "(min-width: 560px) and (orientation: landscape)";

export function parseLayoutMode(raw?: string | string[]): LayoutMode | undefined {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "mobile" || value === "portrait") return "mobile";
  if (value === "landscape" || value === "desktop" || value === "wide") return "landscape";
  return undefined;
}

export function parseShowToggle(raw?: string | string[]): boolean {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "0" || value === "false" || value === "off" || value === "hide") return false;
  return true;
}

export type EmbedEvent =
  | { type: "ready" }
  | { type: "step"; step: Step }
  | { type: "complete"; result: Result }
  | { type: "restart" };

export type EmbedMessage = EmbedEvent & {
  source: typeof EMBED_MESSAGE_SOURCE;
};

/**
 * Deteksi aman apakah aplikasi sedang berjalan di dalam <iframe>.
 * Akses ke `window.top` pada iframe lintas-domain dapat melempar SecurityError —
 * kalau terlempar, artinya memang berada di dalam frame lintas-domain.
 */
export function isInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Kirim event lifecycle ke halaman induk (parent) lewat `postMessage` saat berjalan di dalam iframe.
 * Opsional: kunci target origin lewat `NEXT_PUBLIC_EMBED_PARENT_ORIGIN` jika ingin lebih ketat.
 */
export function postEmbedMessage(event: EmbedEvent): void {
  if (!isInIframe()) return;
  const targetOrigin = process.env.NEXT_PUBLIC_EMBED_PARENT_ORIGIN?.trim() || "*";
  const payload: EmbedMessage = {
    source: EMBED_MESSAGE_SOURCE,
    ...event,
  };
  try {
    window.parent.postMessage(payload, targetOrigin);
  } catch {
    // Abaikan jika parent memblokir postMessage pada sandbox ketat.
  }
}
