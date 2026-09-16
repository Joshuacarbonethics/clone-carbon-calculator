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
  // Ref "callback terbaru": widget Turnstile hanya di-render sekali (effect di bawah, deps []),
  // tapi callback-nya bisa terpanggil jauh setelah itu — jadi ia membaca cb.current, bukan
  // onVerify yang tertangkap saat mount. Penugasannya di effect, bukan saat render: menulis ref
  // selagi render dilarang (react-hooks/refs) dan tidak aman di render konkuren. Effect ini
  // dideklarasikan LEBIH DULU sehingga sudah berjalan sebelum effect render widget di bawah.
  const cb = useRef(onVerify);
  useEffect(() => { cb.current = onVerify; });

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
