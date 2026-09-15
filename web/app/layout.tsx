import type { Metadata } from "next";
import { Public_Sans } from "next/font/google";
import "./globals.css";

const publicSans = Public_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-public-sans",
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Event Carbon Calculator | CarbonEthics",
  description: "Estimate the carbon footprint of your trip to this event.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={publicSans.variable} data-color-scheme="light">
      <body className="font-sans antialiased bg-frost-25 text-ink">{children}</body>
    </html>
  );
}
