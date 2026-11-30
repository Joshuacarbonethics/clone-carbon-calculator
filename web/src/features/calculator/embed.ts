import type { Result, Step } from "./state";

export const EMBED_MESSAGE_SOURCE = "carbonethics-calculator" as const;

export type LayoutMode = "mobile" | "landscape";

/**
 * Threshold tunggal untuk mengizinkan mode tampilan landscape di standalone:
 * layar dengan lebar >= 640px dan orientasi landscape (desktop, tablet landscape, HP landscape).
 * Di dalam iframe (`EMBED_LANDSCAPE_QUERY`), ambang lebar diturunkan ke >= 560px agar
 * container embed yang lebih sempit tetap rapi tanpa menyisakan ruang kosong.
 */
export const LANDSCAPE_THRESHOLD_QUERY = "(min-width: 640px) and (orientation: landscape)";

export const EMBED_LANDSCAPE_QUERY = "(min-width: 560px) and (orientation: landscape)";

export function parseLayoutMode(raw?: string | string[]): LayoutMode | undefined {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "mobile" || value === "portrait") return "mobile";
  if (value === "landscape" || value === "desktop" || value === "wide") return "landscape";
  return undefined;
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
