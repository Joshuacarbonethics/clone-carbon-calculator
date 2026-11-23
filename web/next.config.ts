import type { NextConfig } from "next";

function buildFrameAncestors(): string | null {
  const raw = process.env.EMBED_ALLOWED_ORIGINS?.trim();
  if (!raw) return null;
  if (raw === "*") return "*";
  const origins = raw.split(/[\s,]+/).filter(Boolean);
  return origins.length > 0 ? `'self' ${origins.join(" ")}` : null;
}

const nextConfig: NextConfig = {
  async headers() {
    const frameAncestors = buildFrameAncestors();
    // Jika EMBED_ALLOWED_ORIGINS kosong, tidak perlu mengirim header frame-ancestors
    // agar embed tetap diizinkan dari mana saja (termasuk file:// saat test HTML lokal).
    if (!frameAncestors) return [];
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${frameAncestors}`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;

