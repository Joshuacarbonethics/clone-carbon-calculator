"use client";

import { useEffect, useRef } from "react";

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
    };
  }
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
  // Ref "callback terbaru": widget Turnstile hanya di-render sekali (effect di bawah, deps []),
  // tapi callback-nya bisa terpanggil jauh setelah itu — jadi ia membaca cb.current, bukan
  // onVerify yang tertangkap saat mount. Penugasannya di effect, bukan saat render: menulis ref
  // selagi render dilarang (react-hooks/refs) dan tidak aman di render konkuren. Effect ini
  // dideklarasikan LEBIH DULU sehingga sudah berjalan sebelum effect render widget di bawah.
  const cb = useRef(onVerify);
  useEffect(() => { cb.current = onVerify; });
  const unavailableCb = useRef(onUnavailable);
  useEffect(() => { unavailableCb.current = onUnavailable; });

  useEffect(() => {
    const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
    let widgetId: string | undefined;
    const timer = setTimeout(() => {
      if (!widgetId) unavailableCb.current?.();
    }, UNAVAILABLE_AFTER_MS);
    const render = () => {
      if (!ref.current || !window.turnstile || widgetId) return;
      try {
        widgetId = window.turnstile.render(ref.current, {
          sitekey,
          theme: "light",
          size: "flexible",
          callback: (t) => cb.current(t),
          "expired-callback": () => cb.current(""), // token kedaluwarsa -> kosongkan
        });
        clearTimeout(timer);
      } catch (err) {
        console.warn("Turnstile failed to render", err);
      }
    };
    if (window.turnstile) {
      render();
      return () => clearTimeout(timer);
    }
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = SRC; s.async = true; s.defer = true;
      document.body.appendChild(s);
    }
    s.addEventListener("load", render);
    return () => {
      clearTimeout(timer);
      s?.removeEventListener("load", render);
    };
  }, []);

  return <div ref={ref} className="mb-[24px] w-full" />;
}
