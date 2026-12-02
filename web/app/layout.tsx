import type { Metadata } from "next";
import localFont from "next/font/local";
import { EMBED_LANDSCAPE_QUERY, LANDSCAPE_THRESHOLD_QUERY } from "@/src/features/calculator/embed";
import "./globals.css";

const publicSans = localFont({
  src: "./fonts/PublicSans-Variable.woff2",
  display: "swap",
  variable: "--font-public-sans",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Event Carbon Calculator | CarbonEthics",
  description: "Estimate the carbon footprint of your trip to this event.",
};

// Sinkron dengan Wizard.tsx & embed.ts: jalankan sebelum first paint agar desktop/iframe
// tidak sempat berkedip ke layout vertikal selama SSR + hydration awal.
const LAYOUT_INIT_SCRIPT = `(function(){try{var p=new URLSearchParams(location.search),v=(p.get("view")||"").trim().toLowerCase(),m;if(v==="mobile"||v==="portrait")m="mobile";else if(v==="landscape"||v==="desktop"||v==="wide")m="landscape";else{var emb=p.get("embed")==="1"||p.get("embed")==="true"||location.pathname==="/embed";if(!emb){try{emb=window.self!==window.top}catch(e){emb=true}}var q=emb?${JSON.stringify(EMBED_LANDSCAPE_QUERY)}:${JSON.stringify(LANDSCAPE_THRESHOLD_QUERY)};m=window.matchMedia(q).matches?"landscape":"mobile"}document.documentElement.dataset.layout=m}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={publicSans.variable} data-color-scheme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LAYOUT_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased bg-white text-ink micro-widget:bg-transparent">{children}</body>
    </html>
  );
}
