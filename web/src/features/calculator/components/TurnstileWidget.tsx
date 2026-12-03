"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        o: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "flexible";
          callback: (t: string) => void;
          "expired-callback": () => void;
        },
      ) => string;
      reset: (id?: string) => void;
      remove?: (id?: string) => void;
    };
  }
}

const COMPACT_QUERY = "(max-width: 319px)";

function subscribeCompact(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia(COMPACT_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getCompactSnapshot() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(COMPACT_QUERY).matches;
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js";
/**
 * Setelah sekian lama tanpa widget yang berhasil dirender, anggap skripnya memang tidak akan
 * datang (diblok firewall venue/korporat, atau Cloudflare bermasalah). Tanpa sinyal ini tamu
 * cuma melihat kotak kosong, lalu mentok di Submit dengan pesan "try again" yang menyesatkan.
 */
const UNAVAILABLE_AFTER_MS = 8_000;

export function TurnstileWidget({ onVerify, onUnavailable }: {
  onVerify: (token: string) => void;
  onUnavailable?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isCompact = useSyncExternalStore(subscribeCompact, getCompactSnapshot, () => false);
  // Ref "callback terbaru": callback membaca cb.current agar tidak perlu render ulang widget saat handler berubah.
  const cb = useRef(onVerify);
  useEffect(() => { cb.current = onVerify; });
  const unavailableCb = useRef(onUnavailable);
  useEffect(() => { unavailableCb.current = onUnavailable; });

  useEffect(() => {
    const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
    const container = ref.current;
    let widgetId: string | undefined;
    const timer = setTimeout(() => {
      if (!widgetId) unavailableCb.current?.();
    }, UNAVAILABLE_AFTER_MS);
    const render = () => {
      if (!container || !window.turnstile || widgetId) return;
      try {
        widgetId = window.turnstile.render(container, {
          sitekey,
          theme: "light",
          size: isCompact ? "compact" : "flexible",
          callback: (t) => cb.current(t),
          "expired-callback": () => cb.current(""), // token kedaluwarsa -> kosongkan
        });
        clearTimeout(timer);
      } catch (err) {
        console.warn("Turnstile failed to render", err);
      }
    };
    const cleanupWidget = () => {
      clearTimeout(timer);
      if (widgetId) {
        try {
          window.turnstile?.remove?.(widgetId);
        } catch {
          // Abaikan bila mock atau instance sudah terlepas
        }
        container?.replaceChildren();
        widgetId = undefined;
      }
    };
    if (window.turnstile) {
      render();
      return cleanupWidget;
    }
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = SRC; s.async = true; s.defer = true;
      document.body.appendChild(s);
    }
    s.addEventListener("load", render);
    return () => {
      s?.removeEventListener("load", render);
      cleanupWidget();
    };
  }, [isCompact]);

  return (
    <div
      ref={ref}
      className={`mb-[calc(4px_+_20_*_var(--hpx))] w-full ${
        isCompact
          ? "flex justify-center micro-widget:-mx-[var(--f-shell-px)] micro-widget:w-[calc(100%+2*var(--f-shell-px))]"
          : ""
      }`}
    />
  );
}
