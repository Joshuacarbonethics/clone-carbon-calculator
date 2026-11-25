import type { Metadata } from "next";
import localFont from "next/font/local";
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={publicSans.variable} data-color-scheme="light">
      <body className="font-sans antialiased bg-white text-ink">{children}</body>
    </html>
  );
}
