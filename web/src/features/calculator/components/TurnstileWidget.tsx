"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, o: { sitekey: string; callback: (t: string) => void; "expired-callback": () => void }) => string;
      reset: (id?: string) => void;
    };
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js";

export function TurnstileWidget({ onVerify }: { onVerify: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onVerify);
  cb.current = onVerify;

  useEffect(() => {
    const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
    let widgetId: string | undefined;
    const render = () => {
      if (!ref.current || !window.turnstile || widgetId) return;
      try {
        widgetId = window.turnstile.render(ref.current, {
          sitekey,
          callback: (t) => cb.current(t),
          "expired-callback": () => cb.current(""), // token kedaluwarsa -> kosongkan
        });
      } catch (err) {
        console.warn("Turnstile failed to render", err);
      }
    };
    if (window.turnstile) render();
    else {
      let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
      if (!s) {
        s = document.createElement("script");
        s.src = SRC; s.async = true; s.defer = true;
        document.body.appendChild(s);
      }
      s.addEventListener("load", render);
      return () => s?.removeEventListener("load", render);
    }
  }, []);

  return <div ref={ref} className="mt-2" />;
}
