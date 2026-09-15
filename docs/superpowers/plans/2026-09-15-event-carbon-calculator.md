# Event Carbon Calculator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun web app publik yang menghitung jejak karbon perjalanan satu tamu event, lalu menyimpannya ke Google Sheets lewat gateway Apps Script yang sudah jadi.

**Architecture:** Next.js App Router di Vercel memegang seluruh logika — validasi, pemilihan faktor, hitungan, dan orkestrasi. Apps Script hanya pintu data: membaca tab `EF` dan `Airport Data`, memanggil Google Maps, dan menambah baris ke tab `Submissions` dan `Details`. Browser tidak pernah memanggil Apps Script langsung; semua lewat route handler Next.js.

**Tech Stack:** Next.js App Router, React, TypeScript strict, Tailwind CSS v4 (CSS-first), shadcn/ui style `new-york`, react-hook-form + zod, Vitest, Playwright, Cloudflare Turnstile.

**Spec:** `docs/superpowers/specs/2026-09-14-event-carbon-calculator-web-app-design.md`

## Global Constraints

- Versi mengikuti `C:\Project\web_carbonethics` saat implementasi: Next.js `^16.1.6`, React `19.2.0` (pin persis), TypeScript `^5` dengan `strict: true`, Tailwind `^4`, Vitest `^4`.
- Tailwind v4 **CSS-first**: tidak ada `tailwind.config.js`. Token ditulis di `@theme inline` dalam `globals.css`.
- Font **Public Sans** bobot 300/400/500/600/700, via `next/font/google`.
- Navy brand `#0A3E6D`. `--primary` shadcn bawaan adalah `oklch(0.205 0 0)` (hampir hitam), **bukan** navy.
- `--breakpoint-lg: 64.0625rem` (1025px). Setiap pengecekan lebar di JS memakai **1025**, bukan 1024.
- UI berbahasa **Inggris**. Nilai `guest_category` yang disimpan tetap `Undangan / VIP`, `Peserta`, `Panitia Organisasi`.
- **Semua perjalanan pulang-pergi: `× 2`. Hotel TIDAK dikali 2.**
- **Haul band: `≤ 3700 km` short-haul, `> 3700 km` long-haul, dinilai dari jarak sekali jalan per segmen**, sebelum dikali 2.
- Jarak pesawat = haversine `R = 6371`, **tanpa** uplift 8%.
- Emisi disimpan dalam `tCO2e`, ditampilkan dalam `kg`.
- Angka yang disimpan **selalu hasil hitungan ulang di server**. Total dari browser diabaikan.
- Tombol **tidak full width** dan menempel di bawah (`position: sticky`). Error tampil **di field masing-masing**.
- Tidak ada opsi "bandara tidak terdaftar". Aktivitas `LRT / MRT / KRL` **tidak ditampilkan** di form.
- **Tata letak mobile-first, satu kolom di tengah, lebar maksimal 480px.** Panel "Catatan desain" dan "Alur" di mockup hanya anotasi dan **tidak dibangun**.
- Indikator progres "Step N of M" tampil di semua layar kecuali Intro dan Result.
- Bila jarak darat gagal dihitung, tamu mengisi km manual; barisnya `distance_source = manual` dan `needs_review = TRUE`.
- Penulisan ke Apps Script dicoba maksimal 3 kali (aman karena idempoten per `submission_id`).
- Env var: `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`, `REVALIDATE_SECRET`, `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- **Direktori kerja proyek Next.js adalah `web/`** (dibuat Task 1, git repo sudah ada di root sebelum Task 1 — jangan `git init` lagi). Semua path pada Task 2-13 (`app/`, `src/`, `tests/`, `e2e/`) relatif terhadap `web/`. Task 14 beroperasi dari **root repo**, bukan `web/`, karena menyentuh `docs/` dan `README.md` tingkat repo.

**Sudah ada, jangan dibangun ulang:**
- Gateway Apps Script `1KLttMxbZICWIKO10CBU-VXfP_OC7HHCOJvi4VzKvjt6EurvmfSUPpUA-`, kode di `apps-script/`, sudah di-deploy dan terverifikasi. Action: `ping`, `health`, `config`, `rateCard`, `airports`, `geocode`, `route`, `append`.
- Spreadsheet `1hq_qGBs4N5S9VbKpGscMwiL0fRxup4HGZ6WcFdw4oKE`, tab `EF` (20 baris), `Airport Data` (4.038 baris), `Submissions` (12 kolom), `Details` (42 kolom).
- Mockup alur: `docs/mockups/calculator-flow.html`.

---

## File Structure

```
app/
  layout.tsx                    font, token, metadata
  page.tsx                      halaman wizard (server component tipis)
  api/airports/route.ts         pencarian bandara di server
  api/geocode/route.ts          cari kandidat lokasi
  api/distance/route.ts         jarak rute jalan
  api/submit/route.ts           verifikasi, hitung ulang, simpan
  api/revalidate/route.ts       dipanggil trigger onEdit
src/lib/
  gateway.ts                    satu-satunya pintu ke Apps Script
  ratecard.ts                   parsing rate card -> daftar pilihan form
  calc.ts                       fungsi hitung murni, tanpa I/O
  airports.ts                   tipe + pencarian bandara
  distance.ts                   adapter jarak (Apps Script Maps hari ini)
  rows.ts                       bentuk baris Submissions dan Details
  funfacts.ts                   padanan "Did you know"
  turnstile.ts                  verifikasi token di server
src/features/calculator/
  state.ts                      state wizard + skema zod per langkah
  screens/*.tsx                 satu berkas per layar
  components/*.tsx              ArrowButton, ChipGroup, PlaceField, dll
src/components/ui/              primitive shadcn yang dipakai
tests/                          unit (Vitest)
e2e/                            Playwright
```

Alasan pemisahan: `calc.ts` dan `ratecard.ts` tidak menyentuh jaringan sama sekali sehingga bisa dites tanpa mock. `gateway.ts` satu-satunya berkas yang tahu bentuk respons Apps Script, jadi kalau gateway berubah cuma satu berkas yang ikut berubah.

---

### Task 1: Scaffold aplikasi dan token brand

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.js`, `postcss.config.mjs`, `vitest.config.mts`
- Create: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`
- Create: `tests/smoke.test.ts`, `tests/setup.ts`, `tests/stubs/server-only.ts`

**Interfaces:**
- Consumes: —
- Produces: proyek yang bisa `npm run dev`, `npm run typecheck`, `npm test`

- [ ] **Step 1: Buat proyek**

```bash
cd C:/Project/carbon_calculator
npx create-next-app@latest web --ts --app --no-tailwind --no-src-dir --import-alias "@/*" --eslint --disable-git
cd web
npm pkg set name="event-carbon-calculator"
npm i -D tailwindcss @tailwindcss/postcss vitest @vitejs/plugin-react jsdom @testing-library/react
npm i react-hook-form zod @hookform/resolvers clsx tailwind-merge class-variance-authority lucide-react
```

- [ ] **Step 2: PostCSS dan Tailwind v4**

`postcss.config.mjs`:
```js
export default { plugins: { "@tailwindcss/postcss": {} } };
```

- [ ] **Step 3: Token brand**

`app/globals.css` — salin blok `:root` dan `@theme inline` dari `C:\Project\web_carbonethics\src\app\globals.css`, minimal berisi:
```css
@import "tailwindcss";

:root{
  --navy:#0A3E6D; --ink:#2A2728; --label:#564E50; --muted:#949494;
  --line:#E0E0E0; --white:#FDFDFD;
  --frost-25:#f3fbfd; --frost-50:#e9f6fe; --frost-200:#EAF6FD; --frost-300:#D9F1F8;
  --frost-400:#BCDEED; --frost-700:#6E8FA6;
  --sand-100:#FDF8E5; --sand-400:#E6D29E; --sand-500:#CDB582; --sand-800:#806D48;
  --turquoise-500:#5EB7A9; --coral-100:#FDEAEC; --coral-500:#BC787A; --coral-700:#825050;
  --radius:0.625rem;
  --font-sans: var(--font-public-sans), system-ui, -apple-system, sans-serif;
}
@theme inline{
  --breakpoint-lg: 64.0625rem;
  --color-navy:var(--navy); --color-ink:var(--ink); --color-label:var(--label);
  --color-muted:var(--muted); --color-line:var(--line);
  --color-frost-25:var(--frost-25); --color-frost-50:var(--frost-50);
  --color-frost-200:var(--frost-200); --color-frost-300:var(--frost-300);
  --color-frost-400:var(--frost-400); --color-frost-700:var(--frost-700);
  --color-sand-100:var(--sand-100); --color-sand-400:var(--sand-400);
  --color-sand-500:var(--sand-500); --color-sand-800:var(--sand-800);
  --color-turquoise-500:var(--turquoise-500);
  --color-coral-100:var(--coral-100); --color-coral-500:var(--coral-500);
  --color-coral-700:var(--coral-700);
  --font-sans:var(--font-sans);
}
```

- [ ] **Step 4: Layout dengan Public Sans**

`app/layout.tsx`:
```tsx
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
```

- [ ] **Step 5: Konfigurasi Vitest**

`vitest.config.mts`:
```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom", globals: true, setupFiles: ["tests/setup.ts"] },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // `server-only` sengaja melempar error di luar React Server. Di tes, ganti modul kosong.
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
});
```

`tests/stubs/server-only.ts`:
```ts
export {};
```

`tests/setup.ts`:
```ts
import { vi } from "vitest";

// `next/cache` butuh runtime Next.js. Di tes, cache dijadikan pass-through.
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  revalidateTag: () => {},
}));
```

`package.json` scripts:
```json
{ "scripts": { "dev": "next dev", "build": "next build", "start": "next start",
  "typecheck": "tsc --noEmit", "test": "vitest run", "test:watch": "vitest" } }
```

- [ ] **Step 6: Tes asap**

`tests/smoke.test.ts`:
```ts
import { describe, expect, it } from "vitest";

describe("scaffold", () => {
  it("menjalankan Vitest", () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 7: Jalankan**

Run: `npm run typecheck && npm test`
Expected: typecheck bersih, 1 tes lolos.

- [ ] **Step 8: Commit**

```bash
git add .
git commit -m "chore: scaffold Next.js app with CarbonEthics brand tokens"
```

---

### Task 2: Gateway Apps Script

**Files:**
- Create: `src/lib/gateway.ts`
- Test: `tests/gateway.test.ts`
- Create: `.env.example`

**Interfaces:**
- Consumes: env `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`
- Produces:
  - `callGateway<T>(action: string, payload?: Record<string, unknown>): Promise<T>`
  - `GatewayError` (class, punya `.action`)
  - tipe `RateCardRow { row:number; activity:string; unit:string; factorCategory:string; ef:number; geography:string; source:string; datasetYear:string }`

- [ ] **Step 1: Tes gagal untuk respons `ok:false`**

`tests/gateway.test.ts`:
```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { callGateway, GatewayError } from "@/src/lib/gateway";

beforeEach(() => {
  process.env.APPS_SCRIPT_URL = "https://example.test/exec";
  process.env.APPS_SCRIPT_SECRET = "rahasia";
  vi.restoreAllMocks();
});

describe("callGateway", () => {
  it("melempar GatewayError ketika ok=false, walau HTTP 200", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify({ ok: false, error: "secret tidak cocok" }), { status: 200 })));
    await expect(callGateway("rateCard")).rejects.toBeInstanceOf(GatewayError);
  });

  it("mengirim secret di body dan mengembalikan data", async () => {
    const spy = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true, data: { rowCount: 0, rows: [] } }), { status: 200 }));
    vi.stubGlobal("fetch", spy);
    const data = await callGateway<{ rowCount: number }>("rateCard");
    expect(data.rowCount).toBe(0);
    const body = JSON.parse(spy.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ action: "rateCard", secret: "rahasia" });
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/gateway.test.ts`
Expected: FAIL, modul `@/src/lib/gateway` tidak ada.

- [ ] **Step 3: Implementasi**

`src/lib/gateway.ts`:
```ts
import "server-only";

export class GatewayError extends Error {
  constructor(public action: string, message: string) {
    super(`[gateway:${action}] ${message}`);
    this.name = "GatewayError";
  }
}

export interface RateCardRow {
  row: number; activity: string; unit: string; factorCategory: string;
  ef: number; geography: string; source: string; datasetYear: string;
}

const TIMEOUT_MS = 30_000;

export async function callGateway<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!url || !secret) throw new GatewayError(action, "APPS_SCRIPT_URL / APPS_SCRIPT_SECRET belum diisi");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // Content-Type text/plain disengaja: Apps Script tidak menangani preflight.
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, secret, ...payload }),
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let parsed: unknown;
    try { parsed = JSON.parse(text); }
    catch { throw new GatewayError(action, `respons bukan JSON: ${text.slice(0, 200)}`); }

    const body = parsed as { ok?: boolean; data?: T; error?: string };
    // Apps Script SELALU balas 200. Status HTTP tidak bisa dipakai.
    if (!body.ok) throw new GatewayError(action, body.error ?? "ok=false tanpa pesan");
    return body.data as T;
  } finally {
    clearTimeout(timer);
  }
}
```

- [ ] **Step 4: Jalankan, pastikan lolos**

Run: `npx vitest run tests/gateway.test.ts`
Expected: 2 tes PASS.

- [ ] **Step 5: `.env.example`**

```
APPS_SCRIPT_URL=
APPS_SCRIPT_SECRET=
REVALIDATE_SECRET=
TURNSTILE_SECRET_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/gateway.ts tests/gateway.test.ts .env.example
git commit -m "feat: add Apps Script gateway client"
```

---

### Task 3: Fungsi hitung murni

**Files:**
- Create: `src/lib/calc.ts`
- Test: `tests/calc.test.ts`

**Interfaces:**
- Consumes: —
- Produces:
  - `HAUL_KM = 3700`, `LEGS = 2`
  - `haversineKm(a: LatLng, b: LatLng): number`
  - `haulOf(oneWayKm: number): "short" | "long"`
  - `travelQuantity(oneWayKm: number): number`
  - `hotelQuantity(rooms: number, nights: number): number`
  - `emissionTco2e(quantity: number, efTco2ePerUnit: number): number`
  - `type LatLng = { lat: number; lng: number }`

- [ ] **Step 1: Tes gagal, diikat ke angka sheet ESG**

`tests/calc.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { emissionTco2e, haulOf, haversineKm, hotelQuantity, travelQuantity } from "@/src/lib/calc";

const AAP = { lat: -0.374478, lng: 117.250128 };
const CGK = { lat: -6.125567, lng: 106.655897 };
const SIN = { lat: 1.364420, lng: 103.991531 };
const AMS = { lat: 52.308601, lng: 4.763890 };

describe("haversineKm", () => {
  it("sama dengan sheet inventory ESG untuk AAP -> CGK", () => {
    expect(haversineKm(AAP, CGK)).toBeCloseTo(1338.30, 1);
  });
  it("simetris", () => {
    expect(haversineKm(CGK, SIN)).toBeCloseTo(haversineKm(SIN, CGK), 6);
  });
});

describe("haulOf", () => {
  it("3700 km tepat masih short-haul", () => expect(haulOf(3700)).toBe("short"));
  it("di atas 3700 km long-haul", () => expect(haulOf(3700.1)).toBe("long"));
});

describe("kuantitas", () => {
  it("perjalanan dikali 2", () => expect(travelQuantity(35.3)).toBeCloseTo(70.6, 6));
  it("hotel TIDAK dikali 2", () => expect(hotelQuantity(1, 2)).toBe(2));
});

describe("emisi", () => {
  it("mobil bensin 35,3 km sekali jalan = 11,4 kg", () => {
    const t = emissionTco2e(travelQuantity(35.3), 1.62e-4);
    expect(t * 1000).toBeCloseTo(11.4, 1);
  });
  it("transit CGK-SIN-AMS economy = 2,6826 tCO2e", () => {
    const s1 = haversineKm(CGK, SIN);
    const s2 = haversineKm(SIN, AMS);
    const ef = (km: number) => (haulOf(km) === "short" ? 1.26e-4 : 1.17e-4);
    const total = emissionTco2e(travelQuantity(s1), ef(s1)) + emissionTco2e(travelQuantity(s2), ef(s2));
    expect(total).toBeCloseTo(2.6826, 3);
  });
  it("hotel bintang 4, 1 kamar 2 malam = 110,8 kg", () => {
    expect(emissionTco2e(hotelQuantity(1, 2), 5.54e-2) * 1000).toBeCloseTo(110.8, 1);
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/calc.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 3: Implementasi**

`src/lib/calc.ts`:
```ts
export type LatLng = { lat: number; lng: number };

/** Ambang haul band. Nilai ini keputusan ESG, bukan definisi geografis DEFRA. */
export const HAUL_KM = 3700;
/** Semua perjalanan dianggap pulang-pergi. */
export const LEGS = 2;
const R_KM = 6371;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle, R = 6371. TANPA uplift 8%: faktor DESNZ sudah memuatnya. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat) - rad(a.lat);
  const dLng = rad(b.lng) - rad(a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R_KM * 2 * Math.asin(Math.sqrt(h));
}

/** Dinilai dari jarak SEKALI JALAN per segmen, sebelum dikali 2. */
export function haulOf(oneWayKm: number): "short" | "long" {
  return oneWayKm <= HAUL_KM ? "short" : "long";
}

export function travelQuantity(oneWayKm: number): number {
  return oneWayKm * LEGS;
}

/** Malam menginap bukan perjalanan, jadi tidak dikali 2. */
export function hotelQuantity(rooms: number, nights: number): number {
  return rooms * nights;
}

export function emissionTco2e(quantity: number, efTco2ePerUnit: number): number {
  return quantity * efTco2ePerUnit;
}
```

- [ ] **Step 4: Jalankan, pastikan lolos**

Run: `npx vitest run tests/calc.test.ts`
Expected: 9 tes PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/calc.ts tests/calc.test.ts
git commit -m "feat: add pure calculation functions with ESG-verified fixtures"
```

---

### Task 4: Parsing rate card jadi pilihan form

**Files:**
- Create: `src/lib/ratecard.ts`
- Test: `tests/ratecard.test.ts`
- Create: `tests/fixtures/ratecard.ts`

**Interfaces:**
- Consumes: `RateCardRow` dari Task 2, `haulOf` dari Task 3
- Produces:
  - `buildRateCard(rows: RateCardRow[]): RateCard`
  - `RateCard = { groundModes: GroundMode[]; flight: FlightFactors; hotel: HotelOption[]; byKey: Map<string, RateCardRow> }`
  - `GroundMode = { id: string; label: string; unit: string; choices: { id: string; label: string; row: RateCardRow }[] }`
  - `FlightFactors = { short: Record<CabinClass, RateCardRow>; long: Record<CabinClass, RateCardRow> }`
  - `HotelOption = { star: 2|3|4|5; row: RateCardRow }`
  - `type CabinClass = "Economy" | "Business"`
  - `efKey(row: RateCardRow): string`

- [ ] **Step 1: Fixture 20 baris asli**

`tests/fixtures/ratecard.ts`:
```ts
import type { RateCardRow } from "@/src/lib/gateway";

const r = (row: number, activity: string, unit: string, factorCategory: string, ef: number): RateCardRow =>
  ({ row, activity, unit, factorCategory, ef, geography: "United Kingdom", source: "DESNZ", datasetYear: "2026" });

export const RATE_CARD_ROWS: RateCardRow[] = [
  r(2, "Car", "km", "Petrol", 1.62e-4),
  r(3, "Car", "km", "Diesel", 1.73e-4),
  r(4, "Car", "km", "Electricity", 2.95e-5),
  r(5, "Car", "km", "Unknown", 1.66e-4),
  r(6, "Motorcycle", "km", "Petrol", 7.91e-5),
  r(7, "Motorcycle", "km", "Electricity", 5.65e-6),
  r(8, "Motorcycle", "km", "Unknown", 7.91e-5),
  r(9, "Bus", "passenger.km", "Diesel", 1.45e-4),
  r(10, "Bus", "passenger.km", "Electricity", 1.76e-5),
  r(11, "Bus", "passenger.km", "Unknown", 1.45e-4),
  r(12, "Mini Bus (Angkot/Jaklingko)", "passenger.km", "NO CHOICE", 1.23e-4),
  r(13, "LRT / MRT / KRL", "passenger.km", "NO CHOICE", 2.04e-5),
  r(14, "Flight, Short haul (max 3700 km)", "passenger.km", "Economy class", 1.26e-4),
  r(15, "Flight, Short haul (max 3700 km)", "passenger.km", "Business class", 1.89e-4),
  r(16, "Flight, Long haul (>3700 km)", "passenger.km", "Economy class", 1.17e-4),
  r(17, "Flight, Long haul (>3700 km)", "passenger.km", "Business class", 3.39e-4),
  r(18, "Hotel", "room-night", "2-star", 2.85e-2),
  r(19, "Hotel", "room-night", "3-star", 4.31e-2),
  r(20, "Hotel", "room-night", "4-star", 5.54e-2),
  r(21, "Hotel", "room-night", "5-star", 7.04e-2),
];
```

- [ ] **Step 2: Tes gagal**

`tests/ratecard.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { buildRateCard, efKey } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);

describe("buildRateCard", () => {
  it("menyembunyikan LRT / MRT / KRL", () => {
    expect(rc.groundModes.map((m) => m.label)).toEqual([
      "Car", "Motorcycle", "Bus", "Mini Bus (Angkot/Jaklingko)",
    ]);
  });

  it("Car punya empat pilihan bahan bakar", () => {
    const car = rc.groundModes.find((m) => m.label === "Car")!;
    expect(car.choices.map((c) => c.label)).toEqual(["Petrol", "Diesel", "Electricity", "Unknown"]);
  });

  it("Mini Bus NO CHOICE jadi satu pilihan, sehingga form tidak bertanya", () => {
    const mini = rc.groundModes.find((m) => m.label.startsWith("Mini Bus"))!;
    expect(mini.choices).toHaveLength(1);
    expect(mini.choices[0].row.ef).toBe(1.23e-4);
  });

  it("empat baris pesawat dipetakan ke haul dan kelas kabin", () => {
    expect(rc.flight.short.Economy.ef).toBe(1.26e-4);
    expect(rc.flight.short.Business.ef).toBe(1.89e-4);
    expect(rc.flight.long.Economy.ef).toBe(1.17e-4);
    expect(rc.flight.long.Business.ef).toBe(3.39e-4);
  });

  it("hotel terurut 2 sampai 5 bintang", () => {
    expect(rc.hotel.map((h) => h.star)).toEqual([2, 3, 4, 5]);
  });

  it("efKey unik untuk tiap baris", () => {
    const keys = new Set(RATE_CARD_ROWS.map(efKey));
    expect(keys.size).toBe(RATE_CARD_ROWS.length);
  });

  it("menolak rate card tanpa baris pesawat", () => {
    const tanpaPesawat = RATE_CARD_ROWS.filter((x) => !x.activity.startsWith("Flight"));
    expect(() => buildRateCard(tanpaPesawat)).toThrow(/pesawat/i);
  });
});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run tests/ratecard.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 4: Implementasi**

`src/lib/ratecard.ts`:
```ts
import type { RateCardRow } from "@/src/lib/gateway";

export type CabinClass = "Economy" | "Business";

export interface GroundChoice { id: string; label: string; row: RateCardRow }
export interface GroundMode { id: string; label: string; unit: string; choices: GroundChoice[] }
export interface HotelOption { star: 2 | 3 | 4 | 5; row: RateCardRow }
export interface FlightFactors {
  short: Record<CabinClass, RateCardRow>;
  long: Record<CabinClass, RateCardRow>;
}
export interface RateCard {
  groundModes: GroundMode[];
  flight: FlightFactors;
  hotel: HotelOption[];
  byKey: Map<string, RateCardRow>;
}

/** Aktivitas yang ada di rate card tapi belum ditampilkan di form. */
const HIDDEN_ACTIVITIES = new Set(["LRT / MRT / KRL"]);

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function efKey(row: RateCardRow): string {
  return [row.activity, row.unit, row.factorCategory].join("|");
}

export function buildRateCard(rows: RateCardRow[]): RateCard {
  const byKey = new Map(rows.map((r) => [efKey(r), r]));
  const ground = new Map<string, GroundMode>();
  const hotel: HotelOption[] = [];
  const flight: Partial<Record<"short" | "long", Partial<Record<CabinClass, RateCardRow>>>> = {};

  for (const row of rows) {
    if (HIDDEN_ACTIVITIES.has(row.activity)) continue;

    if (row.activity.startsWith("Flight")) {
      const band = /short haul/i.test(row.activity) ? "short" : "long";
      const cabin: CabinClass = /business/i.test(row.factorCategory) ? "Business" : "Economy";
      (flight[band] ??= {})[cabin] = row;
      continue;
    }

    if (row.activity === "Hotel") {
      const star = Number(row.factorCategory.replace(/\D/g, ""));
      if (star >= 2 && star <= 5) hotel.push({ star: star as 2 | 3 | 4 | 5, row });
      continue;
    }

    const mode = ground.get(row.activity) ?? {
      id: slug(row.activity), label: row.activity, unit: row.unit, choices: [],
    };
    mode.choices.push({ id: slug(row.factorCategory), label: row.factorCategory, row });
    ground.set(row.activity, mode);
  }

  if (!flight.short?.Economy || !flight.short?.Business || !flight.long?.Economy || !flight.long?.Business) {
    throw new Error("rate card tidak lengkap: butuh 4 baris pesawat (short/long x Economy/Business)");
  }
  if (hotel.length === 0) throw new Error("rate card tidak lengkap: tidak ada baris hotel");

  hotel.sort((a, b) => a.star - b.star);

  return {
    groundModes: [...ground.values()],
    flight: flight as FlightFactors,
    hotel,
    byKey,
  };
}
```

- [ ] **Step 5: Jalankan, pastikan lolos**

Run: `npx vitest run tests/ratecard.test.ts`
Expected: 7 tes PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/ratecard.ts tests/ratecard.test.ts tests/fixtures/ratecard.ts
git commit -m "feat: parse rate card into form options"
```

---

### Task 5: Cache rate card dan endpoint revalidate

**Files:**
- Create: `src/lib/ratecard-cache.ts`
- Create: `app/api/revalidate/route.ts`
- Modify: `../apps-script/Code.js` (tambah `installOnEditTrigger()` dan `onEditPing()`)
- Test: `tests/ratecard-cache.test.ts`

**Interfaces:**
- Consumes: `callGateway`, `buildRateCard`
- Produces: `getRateCard(): Promise<RateCard>`, `RATE_CARD_TAG = "rate-card"`

- [ ] **Step 1: Tes gagal untuk snapshot cadangan**

`tests/ratecard-cache.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

vi.mock("@/src/lib/gateway", () => ({
  callGateway: vi.fn(async () => { throw new Error("Apps Script mati"); }),
  GatewayError: class extends Error {},
}));

describe("getRateCard", () => {
  it("jatuh ke snapshot build ketika gateway gagal", async () => {
    vi.doMock("@/src/lib/ratecard-snapshot", () => ({ SNAPSHOT_ROWS: RATE_CARD_ROWS }));
    const { getRateCard } = await import("@/src/lib/ratecard-cache");
    const rc = await getRateCard();
    expect(rc.groundModes).toHaveLength(4);
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/ratecard-cache.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi cache**

`src/lib/ratecard-snapshot.ts` — salin isi `tests/fixtures/ratecard.ts` sebagai `SNAPSHOT_ROWS`, ditandai dengan komentar tanggal pengambilan.

`src/lib/ratecard-cache.ts`:
```ts
import { unstable_cache } from "next/cache";
import { callGateway, type RateCardRow } from "@/src/lib/gateway";
import { buildRateCard, type RateCard } from "@/src/lib/ratecard";
import { SNAPSHOT_ROWS } from "@/src/lib/ratecard-snapshot";

export const RATE_CARD_TAG = "rate-card";

const fetchRows = unstable_cache(
  async (): Promise<RateCardRow[]> => {
    const data = await callGateway<{ rowCount: number; rows: RateCardRow[] }>("rateCard");
    if (!data.rows?.length) throw new Error("rate card kosong");
    return data.rows;
  },
  ["rate-card-rows"],
  { tags: [RATE_CARD_TAG], revalidate: 3600 },
);

export async function getRateCard(): Promise<RateCard> {
  try {
    return buildRateCard(await fetchRows());
  } catch (err) {
    // Lantai: snapshot yang dibekukan saat build. Form tetap jalan walau sheet tak terjangkau.
    console.error("[rate-card] memakai snapshot build:", err);
    return buildRateCard(SNAPSHOT_ROWS);
  }
}
```

Catatan implementasi: pastikan API cache Next.js yang dipakai sesuai versi yang terpasang. Kalau `unstable_cache` sudah diganti di versi itu, pakai penggantinya dan sesuaikan `revalidateTag` di langkah berikutnya.

- [ ] **Step 4: Endpoint revalidate**

`app/api/revalidate/route.ts`:
```ts
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getRateCard } from "@/src/lib/ratecard-cache";
import { RATE_CARD_TAG } from "@/src/lib/ratecard-cache";

export async function POST(req: Request) {
  const { secret } = (await req.json().catch(() => ({}))) as { secret?: string };
  if (!process.env.REVALIDATE_SECRET || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ ok: false, error: "secret tidak cocok" }, { status: 401 });
  }
  revalidateTag(RATE_CARD_TAG);
  try {
    const rc = await getRateCard();
    return NextResponse.json({ ok: true, groundModes: rc.groundModes.length, hotel: rc.hotel.length });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 422 });
  }
}
```

- [ ] **Step 5: Trigger di Apps Script**

Tambahkan ke `../apps-script/Code.js` (relatif dari `web/`):
```js
/** Jalankan sekali dari editor setelah REVALIDATE_URL dan REVALIDATE_SECRET diisi. */
function installOnEditTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'onEditPing') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onEditPing')
    .forSpreadsheet(prop_('EF_SHEET_ID'))
    .onEdit()
    .create();
  Logger.log('Trigger onEditPing terpasang.');
}

/** Memberi tahu Vercel bahwa rate card berubah. */
function onEditPing(e) {
  var url = PROPS.getProperty('REVALIDATE_URL');
  var secret = PROPS.getProperty('REVALIDATE_SECRET');
  if (!url || !secret) return;
  if (e && e.range && e.range.getSheet().getName() !== PROPS.getProperty('EF_TAB')) return;
  try {
    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ secret: secret }),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) {
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
        'Rate card ditolak kalkulator',
        'Respons: ' + res.getResponseCode() + '\\n\\n' + res.getContentText());
    }
  } catch (err) {
    Logger.log('onEditPing gagal: %s', err);
  }
}
```

Tambahkan `REVALIDATE_URL` dan `REVALIDATE_SECRET` ke `CONFIG_DEFAULTS` dengan nilai awal string kosong.

- [ ] **Step 6: Jalankan tes dan push Apps Script**

Run: `npx vitest run tests/ratecard-cache.test.ts`
Expected: PASS.

```bash
cd ../apps-script && npx @google/clasp push --force && cd ../web
```

- [ ] **Step 7: Commit**

```bash
git add src/lib/ratecard-cache.ts src/lib/ratecard-snapshot.ts app/api/revalidate ../apps-script/Code.js tests/ratecard-cache.test.ts
git commit -m "feat: cache rate card with build snapshot fallback and onEdit revalidation"
```

---

### Task 6: Bandara dan pencariannya

**Files:**
- Create: `src/lib/airports.ts`
- Create: `app/api/airports/route.ts`
- Test: `tests/airports.test.ts`

**Interfaces:**
- Consumes: `callGateway`
- Produces:
  - `Airport = { iata: string; name: string; city: string; country: string; lat: number; lng: number; type: string }`
  - `parseAirports(headers: string[], rows: unknown[][]): Airport[]`
  - `searchAirports(list: Airport[], q: string, limit?: number): Airport[]`
  - `getAirports(): Promise<Airport[]>`

- [ ] **Step 1: Tes gagal**

`tests/airports.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { parseAirports, searchAirports } from "@/src/lib/airports";

const headers = ["IATA", "Airport", "City / Municipality", "Country", "Latitude", "Longitude", "Airport Type", "Data Updated"];
const rows = [
  ["CGK", "Soekarno-Hatta International Airport", "Jakarta", "Indonesia", -6.125567, 106.655897, "large_airport", "2026-01-01"],
  ["HLP", "Halim Perdanakusuma International Airport", "Jakarta", "Indonesia", -6.26661, 106.891014, "medium_airport", "2026-01-01"],
  ["YIA", "Yogyakarta International Airport", "Yogyakarta", "Indonesia", -7.9007, 110.0573, "large_airport", "2026-01-01"],
  ["", "Tanpa kode", "Entah", "Indonesia", 0, 0, "small_airport", ""],
];

describe("parseAirports", () => {
  it("membaca lewat nama header, bukan posisi", () => {
    const list = parseAirports(headers, rows);
    expect(list).toHaveLength(3);
    expect(list[0].iata).toBe("CGK");
    expect(list[0].lat).toBeCloseTo(-6.125567, 6);
  });
});

describe("searchAirports", () => {
  const list = parseAirports(headers, rows);
  it("cocok dengan kode IATA persis lebih dulu", () => {
    expect(searchAirports(list, "hlp")[0].iata).toBe("HLP");
  });
  it("cocok dengan nama kota", () => {
    expect(searchAirports(list, "yogya").map((a) => a.iata)).toEqual(["YIA"]);
  });
  it("large_airport diutamakan saat kota sama", () => {
    expect(searchAirports(list, "jakarta")[0].iata).toBe("CGK");
  });
  it("membatasi jumlah hasil", () => {
    expect(searchAirports(list, "a", 2).length).toBeLessThanOrEqual(2);
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/airports.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`src/lib/airports.ts`:
```ts
import { unstable_cache } from "next/cache";
import { callGateway } from "@/src/lib/gateway";

export interface Airport {
  iata: string; name: string; city: string; country: string;
  lat: number; lng: number; type: string;
}

const RANK: Record<string, number> = { large_airport: 0, medium_airport: 1, small_airport: 2 };

export function parseAirports(headers: string[], rows: unknown[][]): Airport[] {
  const i = (nama: string) => headers.findIndex((h) => h.trim().toLowerCase() === nama.toLowerCase());
  const iIata = i("IATA"), iName = i("Airport"), iCity = i("City / Municipality");
  const iCountry = i("Country"), iLat = i("Latitude"), iLng = i("Longitude"), iType = i("Airport Type");
  if (iIata < 0 || iLat < 0 || iLng < 0) throw new Error("tab Airport Data kehilangan kolom wajib");

  const out: Airport[] = [];
  for (const r of rows) {
    const iata = String(r[iIata] ?? "").trim().toUpperCase();
    const lat = Number(r[iLat]), lng = Number(r[iLng]);
    if (!iata || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    out.push({
      iata,
      name: String(r[iName] ?? "").trim(),
      city: String(r[iCity] ?? "").trim(),
      country: String(r[iCountry] ?? "").trim(),
      lat, lng,
      type: String(r[iType] ?? "").trim(),
    });
  }
  return out;
}

export function searchAirports(list: Airport[], q: string, limit = 8): Airport[] {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  const skor = (a: Airport): number | null => {
    if (a.iata.toLowerCase() === s) return 0;
    if (a.city.toLowerCase().startsWith(s)) return 1;
    if (a.name.toLowerCase().includes(s)) return 2;
    if (a.city.toLowerCase().includes(s)) return 3;
    return null;
  };
  return list
    .map((a) => ({ a, s: skor(a) }))
    .filter((x): x is { a: Airport; s: number } => x.s !== null)
    .sort((x, y) => x.s - y.s || (RANK[x.a.type] ?? 9) - (RANK[y.a.type] ?? 9) || x.a.iata.localeCompare(y.a.iata))
    .slice(0, limit)
    .map((x) => x.a);
}

export const getAirports = unstable_cache(
  async (): Promise<Airport[]> => {
    const d = await callGateway<{ headers: string[]; rows: unknown[][] }>("airports");
    return parseAirports(d.headers, d.rows);
  },
  ["airports"],
  { tags: ["airports"], revalidate: 86_400 },
);
```

- [ ] **Step 4: Route pencarian**

`app/api/airports/route.ts`:
```ts
import { NextResponse } from "next/server";
import { getAirports, searchAirports } from "@/src/lib/airports";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) return NextResponse.json({ results: [] });
  try {
    const results = searchAirports(await getAirports(), q);
    return NextResponse.json({ results });
  } catch (err) {
    console.error("[airports]", err);
    return NextResponse.json({ results: [], error: "airport lookup failed" }, { status: 503 });
  }
}
```

- [ ] **Step 5: Jalankan, pastikan lolos**

Run: `npx vitest run tests/airports.test.ts`
Expected: 5 tes PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/airports.ts app/api/airports tests/airports.test.ts
git commit -m "feat: add airport parsing and server-side search"
```

---

### Task 7: Jarak darat, adapter, dan rate limit

**Files:**
- Create: `src/lib/distance.ts`
- Create: `src/lib/ratelimit.ts`
- Create: `app/api/geocode/route.ts`, `app/api/distance/route.ts`
- Modify: `app/api/airports/route.ts` (pasang rate limit)
- Test: `tests/distance.test.ts`, `tests/ratelimit.test.ts`

**Interfaces:**
- Consumes: `callGateway` (Task 2), `LatLng` (Task 3)
- Produces:
  - `GeocodeCandidate = { label: string; lat: number; lng: number; placeId: string | null }`
  - `geocode(query: string): Promise<GeocodeCandidate[]>`
  - `getDistanceKm(from: LatLng, to: LatLng): Promise<number>`
  - `allow(key: string, limit?: number, windowMs?: number, now?: number): boolean`
  - `clientIp(req: Request): string`

- [ ] **Step 1: Tes gagal untuk rate limit**

`tests/ratelimit.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { allow } from "@/src/lib/ratelimit";

describe("allow", () => {
  it("mengizinkan sampai batas lalu menolak", () => {
    const k = `t-${Math.random()}`;
    expect(allow(k, 3, 60_000, 1000)).toBe(true);
    expect(allow(k, 3, 60_000, 1001)).toBe(true);
    expect(allow(k, 3, 60_000, 1002)).toBe(true);
    expect(allow(k, 3, 60_000, 1003)).toBe(false);
  });
  it("jendela lama tidak dihitung lagi", () => {
    const k = `t-${Math.random()}`;
    for (let i = 0; i < 3; i++) allow(k, 3, 60_000, 0);
    expect(allow(k, 3, 60_000, 60_001)).toBe(true);
  });
});
```

- [ ] **Step 2: Tes gagal untuk jarak**

`tests/distance.test.ts`:
```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const { callGateway } = vi.hoisted(() => ({ callGateway: vi.fn() }));
vi.mock("@/src/lib/gateway", () => ({ callGateway, GatewayError: class extends Error {} }));

import { geocode, getDistanceKm } from "@/src/lib/distance";

beforeEach(() => callGateway.mockReset());

describe("distance", () => {
  it("mengubah meter jadi km satu desimal", async () => {
    callGateway.mockResolvedValueOnce({ found: true, meters: 12_345, km: 12.3 });
    expect(await getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).toBe(12.3);
  });

  it("melempar ketika rute tidak ditemukan", async () => {
    callGateway.mockResolvedValueOnce({ found: false, meters: null, km: null });
    await expect(getDistanceKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 })).rejects.toThrow(/rute/i);
  });

  it("geocode mengembalikan maksimal 3 kandidat", async () => {
    callGateway.mockResolvedValueOnce({
      status: "OK",
      candidates: [1, 2, 3, 4].map((n) => ({ label: `L${n}`, lat: n, lng: n, placeId: null })),
    });
    expect(await geocode("sme tower")).toHaveLength(3);
  });
});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run tests/ratelimit.test.ts tests/distance.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 4: Implementasi rate limit**

`src/lib/ratelimit.ts`:
```ts
/**
 * Pembatas per IP, best-effort. Di serverless tiap instance punya memori sendiri,
 * jadi batas ini tidak global. Tujuannya meredam pemanggilan beruntun dari satu klien,
 * bukan menjadi pertahanan tunggal. Kuota Maps juga dilindungi cache di Apps Script.
 */
const hits = new Map<string, number[]>();

export function allow(key: string, limit = 30, windowMs = 60_000, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
}
```

- [ ] **Step 5: Implementasi adapter jarak**

`src/lib/distance.ts`:
```ts
import { callGateway } from "@/src/lib/gateway";
import type { LatLng } from "@/src/lib/calc";

export interface GeocodeCandidate { label: string; lat: number; lng: number; placeId: string | null }

/**
 * Adapter jarak. Hari ini memanggil layanan Maps bawaan Apps Script.
 * Kalau nanti pindah ke Google Maps Platform, hanya berkas ini yang berubah.
 */
export async function geocode(query: string): Promise<GeocodeCandidate[]> {
  const d = await callGateway<{ status: string; candidates: GeocodeCandidate[] }>("geocode", { query });
  return (d.candidates ?? []).slice(0, 3);
}

export async function getDistanceKm(from: LatLng, to: LatLng): Promise<number> {
  const d = await callGateway<{ found: boolean; meters: number | null; km: number | null }>("route", {
    from: { lat: from.lat, lng: from.lng },
    to: { lat: to.lat, lng: to.lng },
  });
  if (!d.found || d.meters == null) throw new Error("rute tidak ditemukan");
  return Math.round(d.meters / 100) / 10;
}
```

- [ ] **Step 6: Route geocode**

`app/api/geocode/route.ts`:
```ts
import { NextResponse } from "next/server";
import { geocode } from "@/src/lib/distance";
import { allow, clientIp } from "@/src/lib/ratelimit";

export async function POST(req: Request) {
  if (!allow(`geocode:${clientIp(req)}`)) {
    return NextResponse.json({ candidates: [], error: "Too many requests" }, { status: 429 });
  }
  const { query } = (await req.json().catch(() => ({}))) as { query?: string };
  if (!query || query.trim().length < 3) {
    return NextResponse.json({ candidates: [], error: "Type at least 3 characters" }, { status: 400 });
  }
  try {
    return NextResponse.json({ candidates: await geocode(query) });
  } catch (err) {
    console.error("[geocode]", err);
    return NextResponse.json({ candidates: [], error: "Lookup unavailable" }, { status: 503 });
  }
}
```

- [ ] **Step 7: Route distance**

`app/api/distance/route.ts`:
```ts
import { NextResponse } from "next/server";
import { getDistanceKm } from "@/src/lib/distance";
import { allow, clientIp } from "@/src/lib/ratelimit";

interface Body { from?: { lat?: number; lng?: number }; to?: { lat?: number; lng?: number } }

const valid = (p?: { lat?: number; lng?: number }): p is { lat: number; lng: number } =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

export async function POST(req: Request) {
  if (!allow(`distance:${clientIp(req)}`)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as Body;
  if (!valid(body.from) || !valid(body.to)) {
    return NextResponse.json({ error: "Invalid points" }, { status: 400 });
  }
  try {
    return NextResponse.json({ km: await getDistanceKm(body.from, body.to) });
  } catch (err) {
    // 503 memberi tahu browser untuk menawarkan isian km manual.
    console.error("[distance]", err);
    return NextResponse.json({ error: "Distance unavailable" }, { status: 503 });
  }
}
```

- [ ] **Step 8: Pasang rate limit di route bandara**

Di `app/api/airports/route.ts`, tambahkan di baris pertama fungsi `GET`:
```ts
import { allow, clientIp } from "@/src/lib/ratelimit";
// ...
  if (!allow(`airports:${clientIp(req)}`, 60)) {
    return NextResponse.json({ results: [], error: "Too many requests" }, { status: 429 });
  }
```

- [ ] **Step 9: Jalankan, pastikan lolos**

Run: `npx vitest run tests/ratelimit.test.ts tests/distance.test.ts`
Expected: 5 tes PASS.

- [ ] **Step 10: Commit**

```bash
git add src/lib/distance.ts src/lib/ratelimit.ts app/api/geocode app/api/distance app/api/airports tests/distance.test.ts tests/ratelimit.test.ts
git commit -m "feat: add distance adapter and per-IP rate limiting"
```

---

### Task 8: Skema submission dan pembentuk baris sheet

**Files:**
- Create: `src/lib/schema.ts`
- Create: `src/lib/rows.ts`
- Test: `tests/rows.test.ts`

**Interfaces:**
- Consumes: `RateCard`, `efKey` (Task 4), fungsi `calc` (Task 3), `Airport` (Task 6)
- Produces:
  - `submissionSchema` (zod), `type Submission`
  - `computeSubmission(input: Submission, rc: RateCard, airports: Airport[]): Computed`
  - `Computed = { items: ComputedItem[]; groundKg: number; flightKg: number; hotelKg: number; totalKg: number; totalTco2e: number }`
  - `rateCardVersion(rc: RateCard): string`
  - `buildDetailRows(id: string, at: string, input: Submission, c: Computed, appVersion: string, rcVersion: string): unknown[][]`
  - `buildSubmissionRow(id: string, at: string, input: Submission, c: Computed, appVersion: string): unknown[]`

- [ ] **Step 1: Tes gagal**

`tests/rows.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { buildDetailRows, buildSubmissionRow, computeSubmission, rateCardVersion } from "@/src/lib/rows";
import { buildRateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";
import type { Airport } from "@/src/lib/airports";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);
const V = rateCardVersion(rc);
const AT = "2026-09-20T09:00:00+07:00";
const airports: Airport[] = [
  { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" },
  { iata: "SIN", name: "Changi", city: "Singapore", country: "Singapore", lat: 1.36442, lng: 103.991531, type: "large_airport" },
  { iata: "AMS", name: "Schiphol", city: "Amsterdam", country: "Netherlands", lat: 52.308601, lng: 4.76389, type: "large_airport" },
];

const input: Submission = {
  event: "jakarta-summit",
  name: "Test Guest",
  email: "guest@example.com",
  guestCategory: "Peserta",
  ground: [{
    mode: "car", choice: "petrol",
    originTyped: "Sme Tower", originLabel: "Sme Tower, Kuningan", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "Pejaten", destinationLabel: "Pejaten, Jakarta", destinationLatLng: { lat: -6.28, lng: 106.83 },
    oneWayKm: 35.3, distanceSource: "maps",
  }],
  flights: [{ from: "CGK", via: "SIN", to: "AMS", cabinClass: "Economy" }],
  hotels: [{ city: "Jakarta", star: 4, rooms: 1, nights: 2 }],
};

describe("computeSubmission", () => {
  const c = computeSubmission(input, rc, airports);

  it("darat dikali 2", () => expect(c.groundKg).toBeCloseTo(11.4, 1));
  it("pesawat memakai haul per segmen", () => expect(c.flightKg).toBeCloseTo(2682.6, 0));
  it("hotel tidak dikali 2", () => expect(c.hotelKg).toBeCloseTo(110.8, 1));
  it("total konsisten", () => expect(c.totalKg).toBeCloseTo(c.groundKg + c.flightKg + c.hotelKg, 6));
  it("menyimpan tCO2e", () => expect(c.totalTco2e).toBeCloseTo(c.totalKg / 1000, 9));

  it("transit jadi dua baris detail dengan band berbeda", () => {
    const rows = buildDetailRows("id-1", AT, input, c, "1.0.0", V).filter((r) => r[6] === "flight");
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r[20])).toEqual(["short", "long"]);
  });

  it("Submissions 12 kolom, Details 42 kolom", () => {
    expect(buildSubmissionRow("id-1", AT, input, c, "1.0.0")).toHaveLength(12);
    for (const r of buildDetailRows("id-1", AT, input, c, "1.0.0", V)) expect(r).toHaveLength(42);
  });

  it("jarak manual ditandai perlu ditinjau", () => {
    const manual: Submission = { ...input, ground: [{ ...input.ground[0], distanceSource: "manual" }] };
    const rows = buildDetailRows("id-2", AT, manual, computeSubmission(manual, rc, airports), "1.0.0", V);
    expect(rows[0][27]).toBe("manual");
    expect(rows[0][39]).toBe(true);
  });

  it("pilihan Unknown tercatat bersama baris rate card yang dipakai", () => {
    const unk: Submission = { ...input, ground: [{ ...input.ground[0], choice: "unknown" }] };
    const rows = buildDetailRows("id-3", AT, unk, computeSubmission(unk, rc, airports), "1.0.0", V);
    expect(rows[0][10]).toBe("Unknown");
    expect(String(rows[0][32])).toBe("5: Car|km|Unknown");
  });

  it("rateCardVersion stabil untuk isi yang sama", () => {
    expect(rateCardVersion(buildRateCard(RATE_CARD_ROWS))).toBe(V);
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/rows.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 3: Skema zod**

`src/lib/schema.ts`:
```ts
import { z } from "zod";

export const latLngSchema = z.object({ lat: z.number(), lng: z.number() });

export const groundTripSchema = z.object({
  mode: z.string().min(1),
  choice: z.string().min(1),
  originTyped: z.string().default(""),
  originLabel: z.string().min(1),
  originLatLng: latLngSchema,
  destinationTyped: z.string().default(""),
  destinationLabel: z.string().min(1),
  destinationLatLng: latLngSchema,
  oneWayKm: z.number().positive().max(5000),
  distanceSource: z.enum(["maps", "manual"]).default("maps"),
});

export const flightSchema = z
  .object({
    from: z.string().length(3),
    via: z.string().length(3).optional(),
    to: z.string().length(3),
    cabinClass: z.enum(["Economy", "Business"]),
  })
  .refine((f) => f.from !== f.to, { message: "Departure and arrival must differ", path: ["to"] });

export const hotelSchema = z.object({
  city: z.string().min(1),
  star: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  rooms: z.number().int().min(1).max(50),
  nights: z.number().int().min(1).max(60),
});

export const GUEST_CATEGORIES = ["Undangan / VIP", "Peserta", "Panitia Organisasi"] as const;
export type GuestCategory = (typeof GUEST_CATEGORIES)[number];

export const submissionSchema = z
  .object({
    event: z.string().max(60).default(""),
    name: z.string().trim().min(1),
    email: z.string().trim().email(),
    guestCategory: z.enum(GUEST_CATEGORIES),
    ground: z.array(groundTripSchema).default([]),
    flights: z.array(flightSchema).default([]),
    hotels: z.array(hotelSchema).default([]),
  })
  .refine((s) => s.ground.length + s.flights.length + s.hotels.length > 0, {
    message: "Select at least one",
  });

export type Submission = z.infer<typeof submissionSchema>;
```

- [ ] **Step 4: Implementasi `rows.ts`**

`src/lib/rows.ts`:
```ts
import type { Airport } from "@/src/lib/airports";
import { emissionTco2e, haulOf, haversineKm, hotelQuantity, LEGS, travelQuantity } from "@/src/lib/calc";
import type { RateCardRow } from "@/src/lib/gateway";
import { efKey, type RateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";

export type Scope = "ground" | "flight" | "accommodation";

export interface ComputedItem {
  scope: Scope;
  itemNo: number;
  segmentNo: number | "";
  row: RateCardRow;
  oneWayKm: number | "";
  haulBand: "short" | "long" | "";
  quantity: number;
  tco2e: number;
  needsReview: boolean;
  reviewReason: string;
}

export interface Computed {
  items: ComputedItem[];
  groundKg: number;
  flightKg: number;
  hotelKg: number;
  totalKg: number;
  totalTco2e: number;
}

export function computeSubmission(input: Submission, rc: RateCard, airports: Airport[]): Computed {
  const items: ComputedItem[] = [];
  const ap = new Map(airports.map((a) => [a.iata, a]));

  input.ground.forEach((g, i) => {
    const mode = rc.groundModes.find((m) => m.id === g.mode);
    const choice = mode?.choices.find((c) => c.id === g.choice);
    if (!mode || !choice) throw new Error(`pilihan darat tidak dikenal: ${g.mode}/${g.choice}`);
    const quantity = travelQuantity(g.oneWayKm);
    const manual = g.distanceSource === "manual";
    items.push({
      scope: "ground", itemNo: i + 1, segmentNo: "", row: choice.row,
      oneWayKm: g.oneWayKm, haulBand: "", quantity,
      tco2e: emissionTco2e(quantity, choice.row.ef),
      needsReview: manual, reviewReason: manual ? "distance entered manually" : "",
    });
  });

  input.flights.forEach((f, i) => {
    const legs = f.via ? [[f.from, f.via], [f.via, f.to]] : [[f.from, f.to]];
    legs.forEach(([a, b], s) => {
      const A = ap.get(a);
      const B = ap.get(b);
      if (!A || !B) throw new Error(`bandara tidak dikenal: ${A ? b : a}`);
      // Band dari jarak SEKALI JALAN per segmen, sebelum dikali 2.
      const km = haversineKm({ lat: A.lat, lng: A.lng }, { lat: B.lat, lng: B.lng });
      const band = haulOf(km);
      const row = rc.flight[band][f.cabinClass];
      const quantity = travelQuantity(km);
      items.push({
        scope: "flight", itemNo: i + 1, segmentNo: s + 1, row,
        oneWayKm: km, haulBand: band, quantity,
        tco2e: emissionTco2e(quantity, row.ef),
        needsReview: false, reviewReason: "",
      });
    });
  });

  input.hotels.forEach((h, i) => {
    const opt = rc.hotel.find((o) => o.star === h.star);
    if (!opt) throw new Error(`bintang hotel tidak dikenal: ${h.star}`);
    const quantity = hotelQuantity(h.rooms, h.nights);
    items.push({
      scope: "accommodation", itemNo: i + 1, segmentNo: "", row: opt.row,
      oneWayKm: "", haulBand: "", quantity,
      tco2e: emissionTco2e(quantity, opt.row.ef),
      needsReview: false, reviewReason: "",
    });
  });

  const kg = (s: Scope) => items.filter((x) => x.scope === s).reduce((t, x) => t + x.tco2e, 0) * 1000;
  const groundKg = kg("ground");
  const flightKg = kg("flight");
  const hotelKg = kg("accommodation");
  const totalKg = groundKg + flightKg + hotelKg;
  return { items, groundKg, flightKg, hotelKg, totalKg, totalTco2e: totalKg / 1000 };
}

/** Sidik jari isi rate card (FNV-1a 32 bit). Isi identik -> versi identik. */
export function rateCardVersion(rc: RateCard): string {
  const text = JSON.stringify([...rc.byKey.values()].map((r) => [r.activity, r.unit, r.factorCategory, r.ef]));
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const latlng = (p?: { lat: number; lng: number }) => (p ? `${p.lat},${p.lng}` : "");

/** Urutan kolom WAJIB sama dengan DETAIL_HEADERS di apps-script/Code.js (42 kolom). */
export function buildDetailRows(
  id: string, at: string, input: Submission, c: Computed, appVersion: string, rcVersion: string,
): unknown[][] {
  const base = [id, at, input.event, input.name, input.email, input.guestCategory];
  return c.items.map((it) => {
    const g = it.scope === "ground" ? input.ground[it.itemNo - 1] : undefined;
    const f = it.scope === "flight" ? input.flights[it.itemNo - 1] : undefined;
    const h = it.scope === "accommodation" ? input.hotels[it.itemNo - 1] : undefined;
    const seg = !f ? ["", ""] : !f.via ? [f.from, f.to] : it.segmentNo === 1 ? [f.from, f.via] : [f.via, f.to];
    return [
      ...base,                                                          // 0-5
      it.scope, it.itemNo, it.segmentNo,                                // 6-8
      g?.mode ?? "",                                                    // 9  mode
      g && it.row.factorCategory !== "NO CHOICE" ? it.row.factorCategory : "", // 10 fuel
      g?.originTyped ?? "", g?.originLabel ?? "", latlng(g?.originLatLng),     // 11-13
      g?.destinationTyped ?? "", g?.destinationLabel ?? "", latlng(g?.destinationLatLng), // 14-16
      seg[0], f?.via ?? "", seg[1], it.haulBand, f?.cabinClass ?? "",   // 17-21
      h?.city ?? "", h?.star ?? "", h?.rooms ?? "", h?.nights ?? "",    // 22-25
      it.oneWayKm,                                                      // 26 one_way_km
      g ? g.distanceSource : f ? "haversine" : "",                     // 27 distance_source
      it.scope === "accommodation" ? "" : LEGS,                         // 28 legs
      it.quantity, it.row.unit,                                         // 29-30
      efKey(it.row), `${it.row.row}: ${efKey(it.row)}`, it.row.ef,      // 31-33
      it.row.source, it.row.geography, it.row.datasetYear,              // 34-36
      rcVersion, it.tco2e,                                              // 37-38
      it.needsReview, it.reviewReason, appVersion,                      // 39-41
    ];
  });
}

/** Urutan kolom WAJIB sama dengan SUBMISSION_HEADERS di apps-script/Code.js (12 kolom). */
export function buildSubmissionRow(
  id: string, at: string, input: Submission, c: Computed, appVersion: string,
): unknown[] {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return [
    id, at, input.event, input.name, input.email, input.guestCategory,
    r1(c.groundKg), r1(c.flightKg), r1(c.hotelKg), r1(c.totalKg), c.totalTco2e, appVersion,
  ];
}
```

- [ ] **Step 5: Jalankan, pastikan lolos**

Run: `npx vitest run tests/rows.test.ts`
Expected: 10 tes PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/schema.ts src/lib/rows.ts tests/rows.test.ts
git commit -m "feat: add submission schema, computation, and sheet row builders"
```

---

### Task 9: Turnstile dan endpoint submit

**Files:**
- Create: `src/lib/turnstile.ts`
- Create: `app/api/submit/route.ts`
- Test: `tests/turnstile.test.ts`, `tests/submit.test.ts`

**Interfaces:**
- Consumes: `callGateway`, `getRateCard`, `getAirports`, `submissionSchema`, `computeSubmission`, `rateCardVersion`, `buildDetailRows`, `buildSubmissionRow`
- Produces:
  - `verifyTurnstile(token: string, ip?: string): Promise<boolean>`
  - `POST /api/submit` menerima `{ submissionId, turnstileToken, honeypot, payload }`
  - respons sukses `{ ok: true, submissionId, duplicate, result: { groundKg, flightKg, hotelKg, totalKg } }`
  - respons gagal `{ ok: false, error }`

- [ ] **Step 1: Tes gagal untuk Turnstile**

`tests/turnstile.test.ts`:
```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { verifyTurnstile } from "@/src/lib/turnstile";

beforeEach(() => {
  process.env.TURNSTILE_SECRET_KEY = "kunci";
  vi.unstubAllGlobals();
});

describe("verifyTurnstile", () => {
  it("true ketika Cloudflare bilang success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true }))));
    expect(await verifyTurnstile("token")).toBe(true);
  });
  it("false ketika Cloudflare menolak", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false }))));
    expect(await verifyTurnstile("token")).toBe(false);
  });
  it("false tanpa memanggil jaringan ketika token kosong", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(await verifyTurnstile("")).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Tes gagal untuk endpoint**

`tests/submit.test.ts`:
```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const { callGateway, verifyTurnstile } = vi.hoisted(() => ({
  callGateway: vi.fn(),
  verifyTurnstile: vi.fn(),
}));

vi.mock("@/src/lib/gateway", () => ({ callGateway, GatewayError: class extends Error {} }));
vi.mock("@/src/lib/turnstile", () => ({ verifyTurnstile }));
vi.mock("@/src/lib/airports", () => ({ getAirports: async () => [] }));
vi.mock("@/src/lib/ratecard-cache", async () => {
  const { buildRateCard } = await import("@/src/lib/ratecard");
  const { RATE_CARD_ROWS } = await import("./fixtures/ratecard");
  return { getRateCard: async () => buildRateCard(RATE_CARD_ROWS) };
});

import { POST } from "@/app/api/submit/route";

const payload = {
  event: "",
  name: "Guest",
  email: "guest@example.com",
  guestCategory: "Peserta",
  ground: [{
    mode: "car", choice: "petrol",
    originTyped: "a", originLabel: "A", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "b", destinationLabel: "B", destinationLatLng: { lat: -6.3, lng: 106.8 },
    oneWayKm: 10, distanceSource: "maps",
  }],
  flights: [],
  hotels: [],
};

const req = (body: unknown) =>
  new Request("http://localhost/api/submit", { method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
  callGateway.mockReset();
  verifyTurnstile.mockReset();
});

describe("POST /api/submit", () => {
  it("token Turnstile salah -> 400, gateway tidak dipanggil", async () => {
    verifyTurnstile.mockResolvedValue(false);
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "x", payload }));
    expect(res.status).toBe(400);
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("honeypot terisi -> diabaikan tanpa menyimpan", async () => {
    const res = await POST(req({ honeypot: "bot", payload }));
    expect(await res.json()).toMatchObject({ ok: true, ignored: true });
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("payload tidak valid -> 422", async () => {
    verifyTurnstile.mockResolvedValue(true);
    const res = await POST(req({ turnstileToken: "ok", payload: { ...payload, email: "bukan-email" } }));
    expect(res.status).toBe(422);
  });

  it("jalur normal memanggil append sekali dengan rows dan summary", async () => {
    verifyTurnstile.mockResolvedValue(true);
    callGateway.mockResolvedValue({ written: 1, duplicate: false });
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(200);
    expect(callGateway).toHaveBeenCalledTimes(1);
    const [action, body] = callGateway.mock.calls[0];
    expect(action).toBe("append");
    expect(body.rows).toHaveLength(1);
    expect(body.summary).toHaveLength(12);
  });

  it("gateway terus gagal -> dicoba 3 kali lalu 502 Not saved yet", async () => {
    verifyTurnstile.mockResolvedValue(true);
    callGateway.mockRejectedValue(new Error("down"));
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ ok: false, error: "Not saved yet" });
    expect(callGateway).toHaveBeenCalledTimes(3);
  });

  it("total kiriman browser diabaikan, hasil dihitung ulang di server", async () => {
    verifyTurnstile.mockResolvedValue(true);
    callGateway.mockResolvedValue({ written: 1, duplicate: false });
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload: { ...payload, totalKg: 0 } }));
    const json = await res.json();
    expect(json.result.totalKg).toBeCloseTo(10 * 2 * 1.62e-4 * 1000, 6);
  });
});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run tests/turnstile.test.ts tests/submit.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 4: Implementasi Turnstile**

`src/lib/turnstile.ts`:
```ts
import "server-only";

const ENDPOINT = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstile(token: string, ip?: string): Promise<boolean> {
  if (!token) return false;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return false;
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await fetch(ENDPOINT, { method: "POST", body: form });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
```

- [ ] **Step 5: Implementasi endpoint**

`app/api/submit/route.ts`:
```ts
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAirports } from "@/src/lib/airports";
import { callGateway } from "@/src/lib/gateway";
import { clientIp } from "@/src/lib/ratelimit";
import { getRateCard } from "@/src/lib/ratecard-cache";
import { buildDetailRows, buildSubmissionRow, computeSubmission, rateCardVersion } from "@/src/lib/rows";
import { submissionSchema } from "@/src/lib/schema";
import { verifyTurnstile } from "@/src/lib/turnstile";

const APP_VERSION = process.env.npm_package_version ?? "1.0.0";
const ATTEMPTS = 3; // 1 percobaan + 2 retry. Aman karena append idempoten per submissionId.

function jakartaNow(): string {
  return new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "T") + "+07:00";
}

export async function POST(req: Request) {
  const raw = (await req.json().catch(() => null)) as
    | { submissionId?: string; turnstileToken?: string; honeypot?: string; payload?: unknown }
    | null;
  if (!raw) return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });

  // Honeypot terisi berarti bot. Balas seolah berhasil, tanpa menyimpan apa pun.
  if (raw.honeypot) return NextResponse.json({ ok: true, ignored: true });

  if (!(await verifyTurnstile(raw.turnstileToken ?? "", clientIp(req)))) {
    return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
  }

  const parsed = submissionSchema.safeParse(raw.payload);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid input", issues: parsed.error.issues }, { status: 422 });
  }

  const [rc, airports] = await Promise.all([getRateCard(), getAirports()]);
  // Hitung ulang di server. Angka apa pun yang dikirim browser diabaikan.
  const computed = computeSubmission(parsed.data, rc, airports);

  const id = raw.submissionId && /^[\w-]{8,64}$/.test(raw.submissionId) ? raw.submissionId : randomUUID();
  const at = jakartaNow();
  const body = {
    submissionId: id,
    rows: buildDetailRows(id, at, parsed.data, computed, APP_VERSION, rateCardVersion(rc)),
    summary: buildSubmissionRow(id, at, parsed.data, computed, APP_VERSION),
  };

  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await callGateway<{ written: number; duplicate: boolean }>("append", body);
      return NextResponse.json({
        ok: true,
        submissionId: id,
        duplicate: res.duplicate,
        result: {
          groundKg: computed.groundKg,
          flightKg: computed.flightKg,
          hotelKg: computed.hotelKg,
          totalKg: computed.totalKg,
        },
      });
    } catch (err) {
      lastError = err;
    }
  }
  console.error("[submit] gagal setelah", ATTEMPTS, "percobaan:", lastError);
  return NextResponse.json({ ok: false, error: "Not saved yet" }, { status: 502 });
}
```

- [ ] **Step 6: Jalankan, pastikan lolos**

Run: `npx vitest run tests/turnstile.test.ts tests/submit.test.ts`
Expected: 9 tes PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/turnstile.ts app/api/submit tests/turnstile.test.ts tests/submit.test.ts
git commit -m "feat: add submit endpoint with server-side recomputation and retries"
```

---

### Task 10: Kerangka wizard, komponen bersama, dan tiga layar pertama

**Files:**
- Create: `src/features/calculator/state.ts`
- Create: `src/features/calculator/Wizard.tsx`
- Create: `src/features/calculator/components/{ArrowButton,Field,ChipGroup,StickyNav,Progress}.tsx`
- Create: `src/features/calculator/screens/{Intro,About,Modes}.tsx`
- Modify: `app/page.tsx`
- Test: `tests/wizard-state.test.ts`

**Interfaces:**
- Consumes: `RateCard` (props dari server component), `GUEST_CATEGORIES` (Task 8)
- Produces:
  - `type Step`, `type Modes`, `type Draft`
  - `stepsFor(m: Modes): Step[]`
  - `wizardReducer(state: WizardState, action: WizardAction): WizardState`
  - `initialState(event: string): WizardState`
  - `loadDraft(): Draft | null`, `saveDraft(d: Draft): void`, `clearDraft(): void`
  - komponen `ArrowButton`, `Field`, `ChipGroup`, `StickyNav`, `Progress`

- [ ] **Step 1: Tes gagal**

`tests/wizard-state.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { initialState, stepsFor, wizardReducer } from "@/src/features/calculator/state";

describe("stepsFor", () => {
  it("hanya menampilkan bagian yang dipilih", () => {
    expect(stepsFor({ ground: true, flight: false, hotel: true }))
      .toEqual(["intro", "about", "modes", "ground", "hotel", "review", "result"]);
  });
});

describe("wizardReducer", () => {
  it("submissionId dibuat sekali, saat state awal", () => {
    const s = initialState("");
    const s2 = wizardReducer(s, { type: "next" });
    expect(s.draft.submissionId).toMatch(/^[\w-]{8,}$/);
    expect(s2.draft.submissionId).toBe(s.draft.submissionId);
  });

  it("next dan back mengikuti bagian yang dipilih", () => {
    let s = initialState("");
    s = wizardReducer(s, { type: "setModes", modes: { ground: false, flight: true, hotel: false } });
    s = { ...s, step: "modes" };
    s = wizardReducer(s, { type: "next" });
    expect(s.step).toBe("flight");
    s = wizardReducer(s, { type: "back" });
    expect(s.step).toBe("modes");
  });

  it("goto dari review kembali ke review setelah next", () => {
    let s = { ...initialState(""), step: "review" as const };
    s = wizardReducer(s, { type: "setModes", modes: { ground: true, flight: false, hotel: false } });
    s = wizardReducer(s, { type: "goto", step: "ground" });
    s = wizardReducer(s, { type: "next" });
    expect(s.step).toBe("review");
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/wizard-state.test.ts`
Expected: FAIL.

- [ ] **Step 3: State**

`src/features/calculator/state.ts`:
```ts
import type { Submission } from "@/src/lib/schema";

export type Step = "intro" | "about" | "modes" | "ground" | "flight" | "hotel" | "review" | "result";
export interface Modes { ground: boolean; flight: boolean; hotel: boolean }

export interface Draft {
  submissionId: string;
  modes: Modes;
  data: Submission;
}

export interface Result { groundKg: number; flightKg: number; hotelKg: number; totalKg: number }

export interface WizardState {
  step: Step;
  returnToReview: boolean;
  draft: Draft;
  result: Result | null;
}

export type WizardAction =
  | { type: "next" }
  | { type: "back" }
  | { type: "goto"; step: Step }
  | { type: "setModes"; modes: Modes }
  | { type: "setData"; data: Partial<Submission> }
  | { type: "done"; result: Result }
  | { type: "restore"; draft: Draft };

export function stepsFor(m: Modes): Step[] {
  const s: Step[] = ["intro", "about", "modes"];
  if (m.ground) s.push("ground");
  if (m.flight) s.push("flight");
  if (m.hotel) s.push("hotel");
  return [...s, "review", "result"];
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function initialState(event: string): WizardState {
  return {
    step: "intro",
    returnToReview: false,
    result: null,
    draft: {
      submissionId: newId(),
      modes: { ground: false, flight: false, hotel: false },
      data: { event, name: "", email: "", guestCategory: "Peserta", ground: [], flights: [], hotels: [] },
    },
  };
}

export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  const steps = stepsFor(state.draft.modes);
  const i = steps.indexOf(state.step);
  switch (action.type) {
    case "next":
      if (state.returnToReview && state.step !== "modes") return { ...state, step: "review", returnToReview: false };
      return { ...state, step: steps[Math.min(i + 1, steps.length - 1)] };
    case "back":
      return { ...state, step: steps[Math.max(i - 1, 0)] };
    case "goto":
      return { ...state, step: action.step, returnToReview: state.step === "review" };
    case "setModes":
      return {
        ...state,
        draft: {
          ...state.draft,
          modes: action.modes,
          data: {
            ...state.draft.data,
            ground: action.modes.ground ? state.draft.data.ground : [],
            flights: action.modes.flight ? state.draft.data.flights : [],
            hotels: action.modes.hotel ? state.draft.data.hotels : [],
          },
        },
      };
    case "setData":
      return { ...state, draft: { ...state.draft, data: { ...state.draft.data, ...action.data } } };
    case "done":
      return { ...state, step: "result", result: action.result };
    case "restore":
      return { ...state, draft: action.draft };
  }
}

const KEY = "ecc-draft-v1";

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export function saveDraft(d: Draft): void {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage diblokir: abaikan */ }
}

export function clearDraft(): void {
  try { localStorage.removeItem(KEY); } catch { /* abaikan */ }
}
```

- [ ] **Step 4: Komponen bersama**

`src/features/calculator/components/ArrowButton.tsx`:
```tsx
import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "navy" | "outline" };

/** Pola dari web_carbonethics. Lebar mengikuti isi, TIDAK full width. */
export function ArrowButton({ variant = "navy", className = "", children, ...rest }: Props) {
  const solid = variant === "navy";
  return (
    <button
      {...rest}
      className={`group inline-flex min-w-[150px] items-center justify-between gap-3 rounded-[17px] border border-navy py-3 pl-5 pr-3.5 text-base font-semibold transition-[background-position,color] duration-300 bg-no-repeat bg-[length:250%_100%] bg-[position:92%_0] hover:bg-[position:8%_0] disabled:cursor-progress disabled:opacity-75 ${
        solid
          ? "text-white [background-image:linear-gradient(to_left,var(--navy)_50%,transparent_50%)] hover:text-navy"
          : "text-navy [background-image:linear-gradient(to_left,white_50%,transparent_50%)] hover:bg-navy hover:text-white"
      } ${className}`}
    >
      <span>{children}</span>
      <span aria-hidden className={`grid h-7 w-7 place-items-center rounded-full transition-colors ${solid ? "bg-white group-hover:bg-navy" : "bg-navy group-hover:bg-white"}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          className={solid ? "stroke-navy group-hover:stroke-white" : "stroke-white group-hover:stroke-navy"}>
          <path d="M5 12h14M12 5l7 7-7 7" />
        </svg>
      </span>
    </button>
  );
}
```

`src/features/calculator/components/Field.tsx`:
```tsx
import { useId, type ReactNode } from "react";

interface Props {
  label: string;
  hint?: string;
  error?: string;
  children: (a11y: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}

/** Pesan error SELALU di bawah kontrolnya sendiri. */
export function Field({ label, hint, error, children }: Props) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className="mb-4">
      <label htmlFor={id} className={`mb-1.5 block text-sm font-semibold ${error ? "text-coral-700" : "text-label"}`}>
        {label}
      </label>
      {hint && <p className="-mt-0.5 mb-2 text-[13px] leading-snug text-muted">{hint}</p>}
      {children({ id, ...(error ? { "aria-invalid": true as const, "aria-describedby": errId } : {}) })}
      {error && (
        <p id={errId} className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-coral-700">
          <span aria-hidden className="mt-px grid h-4 w-4 flex-none place-items-center rounded-full bg-coral-700 text-[11px] text-white">!</span>
          {error}
        </p>
      )}
    </div>
  );
}
```

`src/features/calculator/components/ChipGroup.tsx`:
```tsx
interface Props {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
}

export function ChipGroup({ legend, name, options, value, onChange, error }: Props) {
  return (
    <fieldset className="mb-4 min-w-0 border-0 p-0">
      <legend className={`mb-1.5 text-sm font-semibold ${error ? "text-coral-700" : "text-label"}`}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input type="radio" name={name} value={o.value} checked={value === o.value}
              onChange={() => onChange(o.value)} className="peer absolute opacity-0" aria-label={o.label} />
            <span className="inline-flex min-h-[42px] cursor-pointer items-center rounded-full border border-line bg-white px-4 text-[15px] transition peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-navy/40">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
    </fieldset>
  );
}
```

`src/features/calculator/components/StickyNav.tsx`:
```tsx
import type { ReactNode } from "react";

export function StickyNav({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  return (
    <div className={`sticky bottom-0 mt-auto flex items-center gap-2 bg-gradient-to-t from-[var(--white)] from-70% to-transparent pb-5 pt-4 ${onBack ? "justify-between" : "justify-end"}`}>
      {onBack && (
        <button type="button" onClick={onBack} className="px-2 py-3 font-semibold text-label underline underline-offset-4">
          Back
        </button>
      )}
      {children}
    </div>
  );
}
```

`src/features/calculator/components/Progress.tsx`:
```tsx
import type { Step } from "../state";

const LABEL: Record<Step, string> = {
  intro: "Intro", about: "About you", modes: "How did you travel?", ground: "Ground trips",
  flight: "Flights", hotel: "Hotel stays", review: "Review", result: "Result",
};

export function Progress({ steps, step }: { steps: Step[]; step: Step }) {
  if (step === "intro" || step === "result") return null;
  const idx = steps.indexOf(step);
  const total = steps.length - 2; // intro dan result tidak dihitung
  return (
    <div className="px-5 pt-4">
      <div className="h-1 overflow-hidden rounded-full bg-frost-200" aria-hidden>
        <i className="block h-full bg-navy transition-[width]" style={{ width: `${Math.round((idx / total) * 100)}%` }} />
      </div>
      <p className="mt-2 flex justify-between text-xs text-muted">
        <span>Step {idx} of {total}</span>
        <span>{LABEL[step]}</span>
      </p>
    </div>
  );
}
```

- [ ] **Step 5: Tiga layar pertama**

`src/features/calculator/screens/Intro.tsx`:
```tsx
import { ArrowButton } from "../components/ArrowButton";
import { StickyNav } from "../components/StickyNav";

export function Intro({ event, onStart }: { event: string; onStart: () => void }) {
  return (
    <>
      {event && (
        <span className="mb-2.5 self-start rounded-full border border-frost-300 bg-frost-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-navy">
          Event: {event}
        </span>
      )}
      <h1 className="mb-2.5 text-[26px] font-semibold leading-tight tracking-tight text-navy">
        What’s the carbon footprint of your trip to this event?
      </h1>
      <p className="mb-4 text-[15px] leading-relaxed text-label">
        Tell us how you travelled and where you stayed, and we’ll estimate the emissions. It takes about 3 minutes.
      </p>
      <p className="mb-3.5 rounded-xl bg-frost-50 px-3.5 py-3 text-sm leading-normal text-label">
        <b className="text-navy">We assume round trip travel.</b> Just tell us where you came from, and we’ll count the journey there and back.
      </p>
      <p className="text-[13px] leading-normal text-muted">
        We use your name and email only to match your answers to your event registration.
      </p>
      <StickyNav><ArrowButton type="button" onClick={onStart}>Start</ArrowButton></StickyNav>
    </>
  );
}
```

`src/features/calculator/screens/About.tsx`:
```tsx
import { useState } from "react";
import { GUEST_CATEGORIES, type GuestCategory } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { Field } from "../components/Field";
import { StickyNav } from "../components/StickyNav";

const LABEL: Record<GuestCategory, string> = {
  "Undangan / VIP": "Invited guest / VIP",
  Peserta: "Participant",
  "Panitia Organisasi": "Organizing committee",
};

interface Props {
  value: { name: string; email: string; guestCategory: GuestCategory };
  onChange: (v: Partial<Props["value"]>) => void;
  onNext: () => void;
  onBack: () => void;
}

export function About({ value, onChange, onNext, onBack }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  function next() {
    const e: Record<string, string> = {};
    if (!value.name.trim()) e.name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(value.email)) e.email = "Enter a valid email address";
    setErrors(e);
    if (Object.keys(e).length === 0) onNext();
  }

  const input = "h-[46px] w-full rounded-xl border border-line bg-white px-3.5 text-base outline-none focus:border-navy focus:ring-2 focus:ring-navy/30 aria-[invalid=true]:border-coral-500";

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy">About you</h1>
      <Field label="Full name" error={errors.name}>
        {(a) => <input {...a} className={input} autoComplete="name" value={value.name} onChange={(e) => onChange({ name: e.target.value })} />}
      </Field>
      <Field label="Email address" hint="So we can match your answers to your registration." error={errors.email}>
        {(a) => <input {...a} type="email" inputMode="email" className={input} autoComplete="email" value={value.email} onChange={(e) => onChange({ email: e.target.value })} />}
      </Field>
      <fieldset className="mb-4 border-0 p-0">
        <legend className="mb-1.5 text-sm font-semibold text-label">Guest category</legend>
        {GUEST_CATEGORIES.map((c) => (
          <label key={c} className="mb-2.5 flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white px-4 py-3.5 has-[:checked]:border-navy has-[:checked]:bg-frost-25">
            <span className="font-semibold">{LABEL[c]}</span>
            <input type="radio" name="guestCategory" value={c} checked={value.guestCategory === c} onChange={() => onChange({ guestCategory: c })} />
          </label>
        ))}
      </fieldset>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
```

`src/features/calculator/screens/Modes.tsx`:
```tsx
import { useState } from "react";
import type { Modes as ModesT } from "../state";
import { ArrowButton } from "../components/ArrowButton";
import { StickyNav } from "../components/StickyNav";

const OPTIONS: { key: keyof ModesT; title: string; desc: string }[] = [
  { key: "ground", title: "Ground transport", desc: "Car, motorcycle, bus, minibus" },
  { key: "flight", title: "Flight", desc: "Including flights with a stop" },
  { key: "hotel", title: "Hotel stay", desc: "Nights you stayed for the event" },
];

export function Modes({ value, onChange, onNext, onBack }: {
  value: ModesT; onChange: (m: ModesT) => void; onNext: () => void; onBack: () => void;
}) {
  const [error, setError] = useState("");
  function next() {
    if (!value.ground && !value.flight && !value.hotel) return setError("Select at least one");
    setError("");
    onNext();
  }
  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy">How did you travel to this event?</h1>
      <p className="mb-4 text-[15px] text-label">Select all that apply. We’ll only ask about what you choose.</p>
      <fieldset className="border-0 p-0">
        <legend className="sr-only">Ways you travelled</legend>
        {OPTIONS.map((o) => (
          <label key={o.key} className="mb-2.5 flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-white px-4 py-3.5 has-[:checked]:border-navy has-[:checked]:bg-frost-25">
            <span><b className="block">{o.title}</b><small className="text-muted">{o.desc}</small></span>
            <input type="checkbox" aria-label={o.title} checked={value[o.key]}
              onChange={(e) => onChange({ ...value, [o.key]: e.target.checked })} />
          </label>
        ))}
        {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
      </fieldset>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
```

- [ ] **Step 6: Wizard dan halaman — tata letak mobile-first di tengah**

`src/features/calculator/Wizard.tsx`:
```tsx
"use client";

import { useEffect, useReducer } from "react";
import type { RateCard } from "@/src/lib/ratecard";
import { Progress } from "./components/Progress";
import { About } from "./screens/About";
import { Intro } from "./screens/Intro";
import { Modes } from "./screens/Modes";
import { initialState, loadDraft, saveDraft, stepsFor, wizardReducer } from "./state";

export function Wizard({ rateCard, event }: { rateCard: RateCard; event: string }) {
  const [state, dispatch] = useReducer(wizardReducer, event, initialState);
  const { draft, step } = state;
  const next = () => dispatch({ type: "next" });
  const back = () => dispatch({ type: "back" });

  useEffect(() => {
    const saved = loadDraft();
    if (saved) dispatch({ type: "restore", draft: { ...saved, data: { ...saved.data, event } } });
  }, [event]);

  useEffect(() => {
    if (step !== "result") saveDraft(draft);
  }, [draft, step]);

  useEffect(() => {
    document.querySelector("h1")?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  return (
    // Satu kolom, di tengah, lebar maksimal 480px. Tidak ada panel samping.
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 py-4 sm:py-8">
      <div className="flex min-h-[560px] flex-1 flex-col overflow-hidden rounded-3xl border border-frost-300 bg-[var(--white)] shadow-[0_2px_4px_rgba(15,57,89,.12)]">
        <Progress steps={stepsFor(draft.modes)} step={step} />
        <section className="flex flex-1 flex-col px-5 pt-5">
          {step === "intro" && <Intro event={event} onStart={next} />}
          {step === "about" && (
            <About value={draft.data} onChange={(v) => dispatch({ type: "setData", data: v })} onNext={next} onBack={back} />
          )}
          {step === "modes" && (
            <Modes value={draft.modes} onChange={(m) => dispatch({ type: "setModes", modes: m })} onNext={next} onBack={back} />
          )}
          {/* ground, flight, hotel: Task 11. review, result: Task 12. */}
        </section>
      </div>
    </main>
  );
}
```

`app/page.tsx`:
```tsx
import { Wizard } from "@/src/features/calculator/Wizard";
import { getRateCard } from "@/src/lib/ratecard-cache";

export default async function Page({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const { event } = await searchParams;
  const rateCard = await getRateCard();
  return <Wizard rateCard={rateCard} event={(event ?? "").slice(0, 60)} />;
}
```

- [ ] **Step 7: Jalankan**

Run: `npx vitest run tests/wizard-state.test.ts && npm run typecheck`
Expected: 4 tes PASS dan typecheck bersih.

- [ ] **Step 8: Commit**

```bash
git add src/features/calculator app/page.tsx tests/wizard-state.test.ts
git commit -m "feat: add wizard shell, shared components, and first three screens"
```

---

### Task 11: Layar Ground, Flight, dan Hotel

**Files:**
- Create: `src/features/calculator/components/{PlaceField,AirportSelect}.tsx`
- Create: `src/features/calculator/screens/{Ground,Flight,Hotel}.tsx`
- Modify: `src/features/calculator/Wizard.tsx`
- Test: `tests/screens.test.tsx`

**Interfaces:**
- Consumes: `RateCard`, `ChipGroup`, `Field`, `StickyNav`, `ArrowButton`, `/api/geocode`, `/api/distance`, `/api/airports`
- Produces:
  - `<Ground rateCard value onChange onNext onBack />` dengan `value: Submission["ground"]`
  - `<Flight value onChange onNext onBack />` dengan `value: Submission["flights"]`
  - `<Hotel rateCard value onChange onNext onBack />` dengan `value: Submission["hotels"]`

- [ ] **Step 1: Tes gagal**

`tests/screens.test.tsx`:
```tsx
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Ground } from "@/src/features/calculator/screens/Ground";
import { Hotel } from "@/src/features/calculator/screens/Hotel";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

function renderGround() {
  let value: unknown[] = [];
  const onChange = vi.fn((v: unknown[]) => { value = v; });
  const utils = render(<Ground rateCard={rc} value={[]} onChange={onChange} onNext={noop} onBack={noop} />);
  return { ...utils, onChange, get value() { return value; } };
}

describe("Ground", () => {
  it("menampilkan empat moda tanpa LRT/MRT/KRL", () => {
    renderGround();
    expect(screen.getByLabelText("Car")).toBeDefined();
    expect(screen.getByLabelText("Mini Bus (Angkot/Jaklingko)")).toBeDefined();
    expect(screen.queryByLabelText(/LRT/)).toBeNull();
  });

  it("memilih Mini Bus tidak memunculkan pertanyaan bahan bakar", () => {
    renderGround();
    fireEvent.click(screen.getByLabelText("Mini Bus (Angkot/Jaklingko)"));
    expect(screen.queryByText("Fuel")).toBeNull();
  });

  it("memilih Car memunculkan empat pilihan bahan bakar", () => {
    renderGround();
    fireEvent.click(screen.getByLabelText("Car"));
    expect(screen.getByText("Fuel")).toBeDefined();
    for (const f of ["Petrol", "Diesel", "Electricity", "Unknown"]) expect(screen.getByLabelText(f)).toBeDefined();
  });

  it("tidak pernah menanyakan jumlah atau one way/return", () => {
    renderGround();
    fireEvent.click(screen.getByLabelText("Car"));
    expect(screen.queryByText(/how many/i)).toBeNull();
    expect(screen.queryByText(/one way/i)).toBeNull();
  });
});

describe("Hotel", () => {
  it("tidak ada field nama hotel", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.queryByLabelText(/hotel name/i)).toBeNull();
    expect(screen.getByLabelText("City")).toBeDefined();
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/screens.test.tsx`
Expected: FAIL.

- [ ] **Step 3: `PlaceField` — cari lalu pilih, dengan cadangan km manual**

`src/features/calculator/components/PlaceField.tsx`:
```tsx
"use client";

import { useState } from "react";

export interface Place { typed: string; label: string; lat: number; lng: number }

interface Props {
  label: string;
  value: Place | null;
  onChange: (p: Place | null) => void;
  error?: string;
}

export function PlaceField({ label, value, onChange, error }: Props) {
  const [q, setQ] = useState(value?.typed ?? "");
  const [cands, setCands] = useState<{ label: string; lat: number; lng: number }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function search() {
    if (q.trim().length < 3) return setMsg("Type at least 3 characters");
    setLoading(true); setMsg(""); setCands(null);
    try {
      const res = await fetch("/api/geocode", { method: "POST", body: JSON.stringify({ query: q }) });
      const data = (await res.json()) as { candidates: { label: string; lat: number; lng: number }[]; error?: string };
      if (!res.ok) setMsg(data.error ?? "Lookup unavailable");
      else if (data.candidates.length === 0) setMsg("Not found, try a more specific address");
      else setCands(data.candidates);
    } catch {
      setMsg("Lookup unavailable");
    } finally {
      setLoading(false);
    }
  }

  if (value) {
    return (
      <div className="mb-4">
        <span className="mb-1.5 block text-sm font-semibold text-label">{label}</span>
        <div className="flex items-center justify-between gap-2.5 rounded-xl bg-frost-50 px-3 py-2 text-sm">
          <span>{value.label}</span>
          <button type="button" className="font-semibold text-navy underline" onClick={() => { onChange(null); setCands(null); }}>
            Change
          </button>
        </div>
      </div>
    );
  }

  const shown = error || msg;
  return (
    <div className="mb-4">
      <label className={`mb-1.5 block text-sm font-semibold ${shown ? "text-coral-700" : "text-label"}`}>{label}</label>
      <div className="flex gap-2">
        <input aria-label={label} value={q} placeholder="Address, building or area" autoComplete="off"
          aria-invalid={shown ? true : undefined}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void search(); } }}
          className="h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500" />
        <button type="button" onClick={search} disabled={loading}
          className="h-[46px] whitespace-nowrap rounded-full border border-navy px-4 font-semibold text-navy disabled:opacity-60">
          {loading ? "Searching…" : "Search"}
        </button>
      </div>
      {cands && (
        <fieldset className="mt-2 overflow-hidden rounded-xl border border-frost-300 p-0">
          <legend className="sr-only">Choose the matching place</legend>
          <p className="bg-frost-25 px-3.5 py-2.5 text-[13px] font-semibold text-label">Which one did you mean?</p>
          {cands.map((c) => (
            <label key={c.label} className="flex cursor-pointer gap-2.5 border-t border-frost-200 px-3.5 py-3 text-sm">
              <input type="radio" name={`${label}-cand`} onChange={() => onChange({ typed: q, label: c.label, lat: c.lat, lng: c.lng })} />
              <span>{c.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      {shown && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{shown}</p>}
    </div>
  );
}
```

- [ ] **Step 4: Layar Ground**

`src/features/calculator/screens/Ground.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import type { RateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { ChipGroup } from "../components/ChipGroup";
import { PlaceField, type Place } from "../components/PlaceField";
import { StickyNav } from "../components/StickyNav";

type Trip = Submission["ground"][number];

interface Local {
  mode: string; choice: string;
  from: Place | null; to: Place | null;
  km: number | null; manualKm: string; distanceFailed: boolean;
}

const empty = (): Local => ({ mode: "", choice: "", from: null, to: null, km: null, manualKm: "", distanceFailed: false });

function toTrip(l: Local): Trip | null {
  const km = l.distanceFailed ? Number(l.manualKm) : l.km;
  if (!l.mode || !l.choice || !l.from || !l.to || !km || km <= 0) return null;
  return {
    mode: l.mode, choice: l.choice,
    originTyped: l.from.typed, originLabel: l.from.label, originLatLng: { lat: l.from.lat, lng: l.from.lng },
    destinationTyped: l.to.typed, destinationLabel: l.to.label, destinationLatLng: { lat: l.to.lat, lng: l.to.lng },
    oneWayKm: km, distanceSource: l.distanceFailed ? "manual" : "maps",
  };
}

interface Props {
  rateCard: RateCard;
  value: Trip[];
  onChange: (v: Trip[]) => void;
  onNext: () => void;
  onBack: () => void;
}

export function Ground({ rateCard, value, onChange, onNext, onBack }: Props) {
  const [trips, setTrips] = useState<Local[]>(() => (value.length ? value.map(() => empty()) : [empty()]));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const update = (i: number, patch: Partial<Local>) =>
    setTrips((t) => t.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  // Hitung jarak begitu From dan To terpilih. Kalau gagal, tawarkan isian km manual.
  useEffect(() => {
    trips.forEach((t, i) => {
      if (!t.from || !t.to || t.km !== null || t.distanceFailed) return;
      fetch("/api/distance", { method: "POST", body: JSON.stringify({ from: t.from, to: t.to }) })
        .then(async (res) => {
          const data = (await res.json()) as { km?: number };
          if (res.ok && data.km) update(i, { km: data.km });
          else update(i, { distanceFailed: true });
        })
        .catch(() => update(i, { distanceFailed: true }));
    });
  }, [trips]);

  function selectMode(i: number, modeId: string) {
    const mode = rateCard.groundModes.find((m) => m.id === modeId)!;
    // Moda berfaktor tunggal: pilihan diset otomatis, pertanyaan bahan bakar tidak muncul.
    update(i, { mode: modeId, choice: mode.choices.length === 1 ? mode.choices[0].id : "" });
  }

  function next() {
    const e: Record<string, string> = {};
    trips.forEach((t, i) => {
      if (!t.mode) e[`${i}.mode`] = "Choose how you travelled";
      else if (!t.choice) e[`${i}.choice`] = "Choose the fuel";
      if (!t.from) e[`${i}.from`] = "Search and choose where you started";
      if (!t.to) e[`${i}.to`] = "Search and choose where you went";
      if (t.distanceFailed && !(Number(t.manualKm) > 0)) e[`${i}.km`] = "Enter an estimated distance";
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    onChange(trips.map(toTrip).filter((x): x is Trip => x !== null));
    onNext();
  }

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy">Ground trips</h1>
      <p className="mb-4 text-[15px] text-label">Add each trip you made by road.</p>
      {trips.map((t, i) => {
        const mode = rateCard.groundModes.find((m) => m.id === t.mode);
        return (
          <div key={i} className="mb-3.5 rounded-2xl border border-frost-300 bg-white p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-frost-700">Trip {i + 1}</h2>
              {trips.length > 1 && (
                <button type="button" className="text-sm font-semibold text-navy underline" onClick={() => setTrips((x) => x.filter((_, j) => j !== i))}>
                  Remove
                </button>
              )}
            </div>
            <ChipGroup legend="How did you travel?" name={`mode-${i}`} value={t.mode} error={errors[`${i}.mode`]}
              options={rateCard.groundModes.map((m) => ({ value: m.id, label: m.label }))}
              onChange={(v) => selectMode(i, v)} />
            {mode && mode.choices.length > 1 && (
              <ChipGroup legend="Fuel" name={`choice-${i}`} value={t.choice} error={errors[`${i}.choice`]}
                options={mode.choices.map((c) => ({ value: c.id, label: c.label }))}
                onChange={(v) => update(i, { choice: v })} />
            )}
            <PlaceField label="From" value={t.from} error={errors[`${i}.from`]} onChange={(p) => update(i, { from: p, km: null, distanceFailed: false })} />
            <PlaceField label="To" value={t.to} error={errors[`${i}.to`]} onChange={(p) => update(i, { to: p, km: null, distanceFailed: false })} />
            {t.km !== null && <p className="-mt-1.5 mb-3.5 text-[13px] text-frost-700">≈ {t.km} km each way</p>}
            {t.distanceFailed && (
              <div className="mb-4">
                <label htmlFor={`km-${i}`} className="mb-1.5 block text-sm font-semibold text-label">Estimated distance (km, one way)</label>
                <p className="mb-2 text-[13px] text-muted">We couldn’t calculate it automatically. Our team will review this trip.</p>
                <input id={`km-${i}`} type="number" inputMode="decimal" min="0.1" value={t.manualKm}
                  onChange={(e) => update(i, { manualKm: e.target.value })}
                  aria-invalid={errors[`${i}.km`] ? true : undefined}
                  className="h-[46px] w-32 rounded-xl border border-line px-3.5 aria-[invalid=true]:border-coral-500" />
                {errors[`${i}.km`] && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{errors[`${i}.km`]}</p>}
              </div>
            )}
          </div>
        );
      })}
      <button type="button" onClick={() => setTrips((t) => [...t, empty()])}
        className="mb-1 min-h-12 w-full rounded-2xl border-[1.5px] border-dashed border-frost-400 bg-frost-25 font-semibold text-navy">
        + Add another trip
      </button>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
```

- [ ] **Step 5: `AirportSelect` dan layar Flight**

`src/features/calculator/components/AirportSelect.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import type { Airport } from "@/src/lib/airports";

const CGK: Airport = { iata: "CGK", name: "Soekarno-Hatta International Airport", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" };

interface Props { label: string; value: string; onChange: (iata: string) => void; pinCgk?: boolean; error?: string }

export function AirportSelect({ label, value, onChange, pinCgk, error }: Props) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Airport[]>(pinCgk ? [CGK] : []);

  useEffect(() => {
    if (q.trim().length < 2) { setResults(pinCgk ? [CGK] : []); return; }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/airports?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as { results: Airport[] };
      const list = data.results ?? [];
      // Pada field To, CGK selalu di urutan pertama bila ikut cocok.
      setResults(pinCgk ? [...list.filter((a) => a.iata === "CGK"), ...list.filter((a) => a.iata !== "CGK")] : list);
    }, 250);
    return () => clearTimeout(t);
  }, [q, pinCgk]);

  return (
    <div className="mb-4">
      <label className={`mb-1.5 block text-sm font-semibold ${error ? "text-coral-700" : "text-label"}`}>{label}</label>
      {value ? (
        <div className="flex items-center justify-between rounded-xl bg-frost-50 px-3 py-2 text-sm">
          <span>{value}</span>
          <button type="button" className="font-semibold text-navy underline" onClick={() => onChange("")}>Change</button>
        </div>
      ) : (
        <>
          <input aria-label={label} value={q} onChange={(e) => setQ(e.target.value)} placeholder="City or airport code"
            aria-invalid={error ? true : undefined}
            className="h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500" />
          {results.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-xl border border-frost-300">
              {results.map((a) => (
                <li key={a.iata}>
                  <button type="button" onClick={() => onChange(a.iata)} className="w-full border-t border-frost-200 px-3.5 py-3 text-left text-sm first:border-t-0">
                    <b>{a.city} ({a.iata})</b> <span className="text-muted">· {a.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {error && <p className="mt-1.5 text-[13px] font-semibold text-coral-700">{error}</p>}
    </div>
  );
}
```

`src/features/calculator/screens/Flight.tsx`:
```tsx
"use client";

import { useState } from "react";
import type { Submission } from "@/src/lib/schema";
import { AirportSelect } from "../components/AirportSelect";
import { ArrowButton } from "../components/ArrowButton";
import { ChipGroup } from "../components/ChipGroup";
import { StickyNav } from "../components/StickyNav";

type F = Submission["flights"][number];
interface Local { from: string; to: string; stop: "direct" | "stop"; via: string; cabinClass: "" | "Economy" | "Business" }
const empty = (): Local => ({ from: "", to: "", stop: "direct", via: "", cabinClass: "" });

interface Props { value: F[]; onChange: (v: F[]) => void; onNext: () => void; onBack: () => void }

export function Flight({ value, onChange, onNext, onBack }: Props) {
  const [items, setItems] = useState<Local[]>(() =>
    value.length ? value.map((f) => ({ from: f.from, to: f.to, stop: f.via ? "stop" : "direct", via: f.via ?? "", cabinClass: f.cabinClass })) : [empty()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const update = (i: number, p: Partial<Local>) => setItems((x) => x.map((it, j) => (j === i ? { ...it, ...p } : it)));

  function next() {
    const e: Record<string, string> = {};
    items.forEach((f, i) => {
      if (!f.from) e[`${i}.from`] = "Choose the departure airport";
      if (!f.to) e[`${i}.to`] = "Choose the arrival airport";
      else if (f.from === f.to) e[`${i}.to`] = "Departure and arrival must differ";
      if (f.stop === "stop" && !f.via) e[`${i}.via`] = "Choose the connecting airport";
      if (!f.cabinClass) e[`${i}.cabin`] = "Choose your cabin class";
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    onChange(items.map((f) => ({
      from: f.from, to: f.to, via: f.stop === "stop" ? f.via : undefined, cabinClass: f.cabinClass as "Economy" | "Business",
    })));
    onNext();
  }

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy">Flights</h1>
      <p className="mb-4 text-[15px] text-label">Add each flight. If you had a stop, we count each part separately.</p>
      {items.map((f, i) => (
        <div key={i} className="mb-3.5 rounded-2xl border border-frost-300 bg-white p-4">
          <h2 className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-frost-700">Flight {i + 1}</h2>
          <AirportSelect label="From" value={f.from} error={errors[`${i}.from`]} onChange={(v) => update(i, { from: v })} />
          <AirportSelect label="To" value={f.to} error={errors[`${i}.to`]} pinCgk onChange={(v) => update(i, { to: v })} />
          <ChipGroup legend="Journey" name={`stop-${i}`} value={f.stop}
            options={[{ value: "direct", label: "Direct" }, { value: "stop", label: "With a stop" }]}
            onChange={(v) => update(i, { stop: v as Local["stop"], via: v === "direct" ? "" : f.via })} />
          {f.stop === "stop" && (
            <AirportSelect label="Connecting airport" value={f.via} error={errors[`${i}.via`]} onChange={(v) => update(i, { via: v })} />
          )}
          <ChipGroup legend="Cabin class" name={`cabin-${i}`} value={f.cabinClass} error={errors[`${i}.cabin`]}
            options={[{ value: "Economy", label: "Economy" }, { value: "Business", label: "Business" }]}
            onChange={(v) => update(i, { cabinClass: v as Local["cabinClass"] })} />
        </div>
      ))}
      <button type="button" onClick={() => setItems((x) => [...x, empty()])}
        className="mb-1 min-h-12 w-full rounded-2xl border-[1.5px] border-dashed border-frost-400 bg-frost-25 font-semibold text-navy">
        + Add another flight
      </button>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
```

Catatan: total km per penerbangan dihitung dan ditampilkan di layar Review dan Result dari respons server, jadi layar ini sengaja tidak memuat koordinat bandara.

- [ ] **Step 6: Layar Hotel**

`src/features/calculator/screens/Hotel.tsx`:
```tsx
"use client";

import { useState } from "react";
import type { RateCard } from "@/src/lib/ratecard";
import type { Submission } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { ChipGroup } from "../components/ChipGroup";
import { Field } from "../components/Field";
import { StickyNav } from "../components/StickyNav";

type H = Submission["hotels"][number];
interface Local { city: string; star: string; rooms: string; nights: string }
const empty = (): Local => ({ city: "", star: "", rooms: "1", nights: "1" });

interface Props { rateCard: RateCard; value: H[]; onChange: (v: H[]) => void; onNext: () => void; onBack: () => void }

export function Hotel({ rateCard, value, onChange, onNext, onBack }: Props) {
  const [items, setItems] = useState<Local[]>(() =>
    value.length ? value.map((h) => ({ city: h.city, star: String(h.star), rooms: String(h.rooms), nights: String(h.nights) })) : [empty()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const update = (i: number, p: Partial<Local>) => setItems((x) => x.map((it, j) => (j === i ? { ...it, ...p } : it)));
  const input = "h-[46px] w-full rounded-xl border border-line px-3.5 text-base aria-[invalid=true]:border-coral-500";

  function next() {
    const e: Record<string, string> = {};
    items.forEach((h, i) => {
      if (!h.city.trim()) e[`${i}.city`] = "Enter the city";
      if (!h.star) e[`${i}.star`] = "Choose a star rating";
      if (!(Number(h.rooms) >= 1)) e[`${i}.rooms`] = "At least 1";
      if (!(Number(h.nights) >= 1)) e[`${i}.nights`] = "At least 1";
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    onChange(items.map((h) => ({
      city: h.city.trim(), star: Number(h.star) as 2 | 3 | 4 | 5, rooms: Number(h.rooms), nights: Number(h.nights),
    })));
    onNext();
  }

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy">Hotel stays</h1>
      <p className="mb-4 text-[15px] text-label">Add each hotel where you stayed for this event.</p>
      {items.map((h, i) => (
        <div key={i} className="mb-3.5 rounded-2xl border border-frost-300 bg-white p-4">
          <h2 className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-frost-700">Stay {i + 1}</h2>
          <Field label="City" error={errors[`${i}.city`]}>
            {(a) => <input {...a} className={input} value={h.city} onChange={(e) => update(i, { city: e.target.value })} />}
          </Field>
          <ChipGroup legend="Star rating" name={`star-${i}`} value={h.star} error={errors[`${i}.star`]}
            options={rateCard.hotel.map((o) => ({ value: String(o.star), label: `${o.star} ★` }))}
            onChange={(v) => update(i, { star: v })} />
          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Rooms" error={errors[`${i}.rooms`]}>
                {(a) => <input {...a} type="number" min="1" inputMode="numeric" className={input} value={h.rooms} onChange={(e) => update(i, { rooms: e.target.value })} />}
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Nights" error={errors[`${i}.nights`]}>
                {(a) => <input {...a} type="number" min="1" inputMode="numeric" className={input} value={h.nights} onChange={(e) => update(i, { nights: e.target.value })} />}
              </Field>
            </div>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => setItems((x) => [...x, empty()])}
        className="mb-1 min-h-12 w-full rounded-2xl border-[1.5px] border-dashed border-frost-400 bg-frost-25 font-semibold text-navy">
        + Add another stay
      </button>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
```

- [ ] **Step 7: Sambungkan ke Wizard**

Di `src/features/calculator/Wizard.tsx`, cari baris komentar berbunyi persis `{/* ground, flight, hotel: Task 11. review, result: Task 12. */}` dan ganti dengan:
```tsx
{step === "ground" && (
  <Ground rateCard={rateCard} value={draft.data.ground}
    onChange={(v) => dispatch({ type: "setData", data: { ground: v } })} onNext={next} onBack={back} />
)}
{step === "flight" && (
  <Flight value={draft.data.flights}
    onChange={(v) => dispatch({ type: "setData", data: { flights: v } })} onNext={next} onBack={back} />
)}
{step === "hotel" && (
  <Hotel rateCard={rateCard} value={draft.data.hotels}
    onChange={(v) => dispatch({ type: "setData", data: { hotels: v } })} onNext={next} onBack={back} />
)}
{/* review, result: Task 12. */}
```
dan tambahkan import `Ground`, `Flight`, `Hotel` dari `./screens/*`.

- [ ] **Step 8: Jalankan**

Run: `npx vitest run tests/screens.test.tsx && npm run typecheck`
Expected: 5 tes PASS dan typecheck bersih.

- [ ] **Step 9: Commit**

```bash
git add src/features/calculator tests/screens.test.tsx
git commit -m "feat: add ground, flight, and hotel screens"
```

---

### Task 12: Review, submit, dan layar hasil

**Files:**
- Create: `src/lib/funfacts.ts`
- Create: `src/features/calculator/components/TurnstileWidget.tsx`
- Create: `src/features/calculator/screens/{Review,Result}.tsx`
- Modify: `src/features/calculator/Wizard.tsx`
- Test: `tests/funfacts.test.ts`, `tests/review.test.tsx`

**Interfaces:**
- Consumes: `/api/submit`, `Draft`, `Result`, `clearDraft`
- Produces:
  - `equivalences(totalKg: number): Equivalences`
  - `funFactSentences(e: Equivalences, pick?: number): { mangrove: string; random: string }`
  - `<Review draft onEdit onBack onDone />`, `<Result result />`

- [ ] **Step 1: Tes gagal untuk padanan**

`tests/funfacts.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { equivalences, funFactSentences } from "@/src/lib/funfacts";

describe("equivalences", () => {
  const e = equivalences(250);
  it("mangrove dibulatkan ke atas", () => expect(e.mangroveTrees).toBe(3));
  it("AC memakai 0,8 kW, bukan 0,08", () => expect(e.acNights).toBe(49));
  it("lampu LED 10 watt", () => expect(e.ledDays).toBe(1303));
  it("laptop 50 watt", () => expect(e.laptopDays).toBe(782));
  it("pengisian ponsel", () => expect(e.phoneCharges).toBe(20162));
});

describe("funFactSentences", () => {
  it("mangrove selalu ada, dan pilihan acak ditentukan indeks", () => {
    const s = funFactSentences(equivalences(250), 3);
    expect(s.mangrove).toContain("3 mangrove trees");
    expect(s.random).toContain("49 nights");
  });
});
```

- [ ] **Step 2: Tes gagal untuk perilaku gagal simpan**

`tests/review.test.tsx`:
```tsx
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Review } from "@/src/features/calculator/screens/Review";
import { initialState } from "@/src/features/calculator/state";

vi.mock("@/src/features/calculator/components/TurnstileWidget", () => ({
  TurnstileWidget: ({ onVerify }: { onVerify: (t: string) => void }) => {
    onVerify("token-uji");
    return null;
  },
}));

afterEach(() => vi.unstubAllGlobals());

describe("Review", () => {
  it("gagal simpan: tampilkan Not saved yet dan JANGAN pindah ke hasil", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: false, error: "Not saved yet" }), { status: 502 })));
    const onDone = vi.fn();
    const draft = initialState("").draft;
    render(<Review draft={draft} onEdit={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(screen.getByText(/not saved yet/i)).toBeDefined());
    expect(onDone).not.toHaveBeenCalled();
  });

  it("berhasil: meneruskan hasil dari server", async () => {
    const result = { groundKg: 1, flightKg: 2, hotelKg: 3, totalKg: 6 };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, result }), { status: 200 })));
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(result));
  });
});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run tests/funfacts.test.ts tests/review.test.tsx`
Expected: FAIL.

- [ ] **Step 4: Implementasi padanan**

`src/lib/funfacts.ts`:
```ts
/** Grid Jamali, kg CO2e per kWh. Sumber: tab Did You Know. */
const GRID = 0.8;
/** Serapan satu pohon mangrove selama 20 tahun, kg CO2e. */
const MANGROVE_KG = 110;
/** Satu kali pengisian penuh ponsel, kg CO2e. */
const PHONE_KG = 0.0124;

export interface Equivalences {
  mangroveTrees: number;
  phoneCharges: number;
  ledDays: number;
  laptopDays: number;
  acNights: number;
}

export function equivalences(totalKg: number): Equivalences {
  const up = (n: number) => Math.ceil(n);
  return {
    mangroveTrees: up(totalKg / MANGROVE_KG),
    phoneCharges: up(totalKg / PHONE_KG),
    ledDays: up(totalKg / (0.01 * 24 * GRID)),   // LED 10 W menyala 24 jam
    laptopDays: up(totalKg / (0.05 * 8 * GRID)), // laptop 50 W, 8 jam per hari kerja
    // Sheet menulis 0,08 kW. Itu keliru: AC rumah tangga sekitar 0,8 kW.
    acNights: up(totalKg / (0.8 * 8 * GRID)),
  };
}

const fmt = (n: number) => n.toLocaleString("en-US");

/** `pick` 0..3 memilih kalimat kedua. Tanpa `pick`, dipilih acak. */
export function funFactSentences(e: Equivalences, pick?: number): { mangrove: string; random: string } {
  const others = [
    `Battery check! Your footprint is comparable to fully charging a smartphone approximately ${fmt(e.phoneCharges)} times.`,
    `That's illuminating! Your footprint could keep a 10-watt LED light glowing continuously for approximately ${fmt(e.ledDays)} days.`,
    `In everyday terms, your footprint is similar to using a laptop for approximately ${fmt(e.laptopDays)} working days.`,
    `Here's a cool comparison: your footprint is similar to running an air conditioner for approximately ${fmt(e.acNights)} nights.`,
  ];
  const i = pick ?? Math.floor(Math.random() * others.length);
  return {
    mangrove: `It would take approximately ${fmt(e.mangroveTrees)} mangrove trees growing for 20 years to potentially sequester an amount comparable to your footprint.`,
    random: others[i],
  };
}
```

- [ ] **Step 5: Widget Turnstile**

`src/features/calculator/components/TurnstileWidget.tsx`:
```tsx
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
```

- [ ] **Step 6: Layar Review**

`src/features/calculator/screens/Review.tsx`:
```tsx
"use client";

import { useState } from "react";
import type { Draft, Result, Step } from "../state";
import { ArrowButton } from "../components/ArrowButton";
import { StickyNav } from "../components/StickyNav";
import { TurnstileWidget } from "../components/TurnstileWidget";

interface Props {
  draft: Draft;
  onEdit: (step: Step) => void;
  onBack: () => void;
  onDone: (r: Result) => void;
}

export function Review({ draft, onEdit, onBack, onDone }: Props) {
  const [token, setToken] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const d = draft.data;

  async function submit() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        body: JSON.stringify({ submissionId: draft.submissionId, turnstileToken: token, honeypot, payload: d }),
      });
      const json = (await res.json()) as { ok: boolean; result?: Result; error?: string };
      // Layar hasil HANYA muncul kalau server benar-benar mengonfirmasi tersimpan.
      if (res.ok && json.ok && json.result) onDone(json.result);
      else setError(json.error ?? "Not saved yet");
    } catch {
      setError("Not saved yet");
    } finally {
      setSaving(false);
    }
  }

  const Section = ({ step, title, lines }: { step: Step; title: string; lines: string[] }) => (
    <div className="border-t border-frost-200 py-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <button type="button" className="text-sm font-semibold text-navy underline" onClick={() => onEdit(step)}>Change</button>
      </div>
      <ul className="mt-1.5 list-disc pl-4 text-sm leading-relaxed text-label">
        {lines.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
    </div>
  );

  return (
    <>
      {error && (
        <div role="alert" className="mb-4 rounded-lg border-l-4 border-coral-700 bg-coral-100 px-3.5 py-3 text-sm text-coral-700">
          <b>{error}</b><br />We couldn’t save your answers. Nothing was lost. Please try again.
        </div>
      )}
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy">Check your answers</h1>
      <Section step="about" title="About you" lines={[d.name, d.email, d.guestCategory]} />
      {draft.modes.ground && <Section step="ground" title="Ground trips" lines={d.ground.map((g) => `${g.originLabel} → ${g.destinationLabel}, ${g.oneWayKm} km each way`)} />}
      {draft.modes.flight && <Section step="flight" title="Flights" lines={d.flights.map((f) => `${[f.from, f.via, f.to].filter(Boolean).join(" → ")} · ${f.cabinClass}`)} />}
      {draft.modes.hotel && <Section step="hotel" title="Hotel stays" lines={d.hotels.map((h) => `${h.city} · ${h.star}★ · ${h.rooms} room(s) × ${h.nights} night(s)`)} />}
      {/* Honeypot: tidak terlihat, tidak bisa difokus. Bot yang mengisi akan diabaikan server. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
        <label htmlFor="form_context">Additional context</label>
        <input id="form_context" name="form_context" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>
      <TurnstileWidget onVerify={setToken} />
      <StickyNav onBack={onBack}>
        <ArrowButton type="button" onClick={submit} disabled={saving}>{saving ? "Saving…" : "Submit"}</ArrowButton>
      </StickyNav>
    </>
  );
}
```

- [ ] **Step 7: Layar Result**

`src/features/calculator/screens/Result.tsx`:
```tsx
"use client";

import { useMemo } from "react";
import { equivalences, funFactSentences } from "@/src/lib/funfacts";
import type { Result as R } from "../state";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

export function Result({ result, showFlight }: { result: R; showFlight: boolean }) {
  const facts = useMemo(() => funFactSentences(equivalences(result.totalKg)), [result.totalKg]);
  const parts = [
    { key: "ground", label: "Ground", kg: result.groundKg, color: "bg-turquoise-500" },
    { key: "flight", label: "Flights", kg: result.flightKg, color: "bg-navy" },
    { key: "hotel", label: "Hotel", kg: result.hotelKg, color: "bg-sand-500" },
  ].filter((p) => p.kg > 0);
  const max = Math.max(...parts.map((p) => p.kg), 1);

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy">Your travel footprint</h1>
      <div className="mb-4 rounded-2xl bg-navy p-5 text-white">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] opacity-80">Estimated emissions · round trip</p>
        <p className="mt-2 text-[44px] font-semibold leading-none tracking-tight">
          {fmt(result.totalKg)} <span className="text-lg font-medium tracking-normal">kg CO₂e</span>
        </p>
        <p className="mt-2 text-sm opacity-80">{(result.totalKg / 1000).toLocaleString("en-US", { maximumFractionDigits: 2 })} tonnes CO₂e</p>
      </div>
      <div className="mb-4 grid gap-2.5">
        {parts.map((p) => (
          <div key={p.key} className="grid grid-cols-[64px_1fr_auto] items-center gap-2.5 text-sm">
            <span>{p.label}</span>
            <div className="h-2.5 overflow-hidden rounded-full bg-frost-200">
              <i className={`block h-full rounded-full ${p.color}`} style={{ width: `${Math.max((p.kg / max) * 100, 2)}%` }} />
            </div>
            <b>{fmt(p.kg)} kg</b>
          </div>
        ))}
      </div>
      <div className="mb-3.5 rounded-2xl border border-sand-400 bg-sand-100 p-4 text-sand-800">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em]">Did you know?</p>
        <p className="mb-2 text-sm leading-relaxed">{facts.mangrove}</p>
        <p className="text-sm leading-relaxed">{facts.random}</p>
      </div>
      <div className="mb-3.5 rounded-2xl border border-frost-300 bg-frost-25 p-4">
        <h2 className="mb-1.5 text-lg font-semibold text-navy">Want to do something about it?</h2>
        <p className="mb-3.5 text-sm leading-relaxed text-label">CarbonEthics helps organisations measure, reduce and offset the emissions of their events.</p>
        <a href="https://carbonethics.co" target="_blank" rel="noopener"
          className="inline-flex items-center gap-3 rounded-[17px] border border-navy px-5 py-3 font-semibold text-navy">
          Learn more →
        </a>
      </div>
      <ul className="mb-4 list-disc pl-4 text-[12.5px] leading-relaxed text-muted">
        {showFlight && <li>Flight emissions include non-CO₂ effects (radiative forcing).</li>}
        <li>Factors: UK Government (DESNZ) 2026, NZ Ministry for the Environment 2026, Greenview 2026.</li>
      </ul>
    </>
  );
}
```

- [ ] **Step 8: Sambungkan ke Wizard**

Di `src/features/calculator/Wizard.tsx`, ganti komentar `{/* review, result: Task 12. */}` dengan:
```tsx
{step === "review" && (
  <Review draft={draft} onBack={back}
    onEdit={(s) => dispatch({ type: "goto", step: s })}
    onDone={(r) => { clearDraft(); dispatch({ type: "done", result: r }); }} />
)}
{step === "result" && state.result && <Result result={state.result} showFlight={draft.modes.flight} />}
```
dan tambahkan import `Review`, `Result`, serta `clearDraft` dari `./state`.

- [ ] **Step 9: Jalankan**

Run: `npx vitest run tests/funfacts.test.ts tests/review.test.tsx && npm run typecheck`
Expected: 8 tes PASS dan typecheck bersih.

- [ ] **Step 10: Commit**

```bash
git add src/lib/funfacts.ts src/features/calculator tests/funfacts.test.ts tests/review.test.tsx
git commit -m "feat: add review, submit, and result screens"
```

---

### Task 13: Uji alur di peramban

**Files:**
- Create: `playwright.config.ts`
- Create: `e2e/mocks.ts`, `e2e/happy-path.spec.ts`, `e2e/save-failure.spec.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: seluruh aplikasi
- Produces: `npm run e2e`

- [ ] **Step 1: Pasang Playwright**

```bash
npm i -D @playwright/test
npx playwright install chromium
npm pkg set scripts.e2e="playwright test"
```

- [ ] **Step 2: Konfigurasi, viewport ponsel**

`playwright.config.ts`:
```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { ...devices["Pixel 7"], baseURL: "http://127.0.0.1:3000" },
  webServer: { command: "npm run dev", url: "http://127.0.0.1:3000", reuseExistingServer: true, timeout: 120_000 },
});
```

- [ ] **Step 3: Mock API bersama**

`e2e/mocks.ts`:
```ts
import type { Page } from "@playwright/test";

export async function mockApis(page: Page, submitOk = true) {
  await page.route("**/api/geocode", (r) =>
    r.fulfill({ json: { candidates: [{ label: "Sme Tower, Kuningan, Jakarta Selatan", lat: -6.2, lng: 106.8, placeId: null }] } }));
  await page.route("**/api/distance", (r) => r.fulfill({ json: { km: 12.4 } }));
  await page.route("**/api/submit", (r) =>
    submitOk
      ? r.fulfill({ json: { ok: true, submissionId: "e2e-12345", result: { groundKg: 4, flightKg: 0, hotelKg: 110.8, totalKg: 114.8 } } })
      : r.fulfill({ status: 502, json: { ok: false, error: "Not saved yet" } }));
}

export async function fillUntilReview(page: Page) {
  await page.goto("/?event=jakarta-summit");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByLabel("Full name").fill("Test Guest");
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Ground transport").check();
  await page.getByLabel("Hotel stay").check();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Car").check();
  await page.getByLabel("Petrol").check();
  for (const field of ["From", "To"]) {
    await page.getByLabel(field, { exact: true }).fill("Sme Tower");
    await page.getByRole("button", { name: "Search" }).first().click();
    await page.getByRole("radio", { name: /Sme Tower, Kuningan/ }).check();
  }
  await page.getByText("12.4 km each way").waitFor();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("City").fill("Jakarta");
  await page.getByLabel("4 ★").check();
  await page.getByLabel("Nights").fill("2");
  await page.getByRole("button", { name: "Continue" }).click();
}
```

- [ ] **Step 4: Jalur normal**

`e2e/happy-path.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { fillUntilReview, mockApis } from "./mocks";

test("tamu menyelesaikan form dan melihat hasil", async ({ page }) => {
  await mockApis(page);

  await page.goto("/?event=jakarta-summit");
  await expect(page.getByText("Event: jakarta-summit")).toBeVisible();
  await expect(page.getByText("We assume round trip travel.")).toBeVisible();

  // Error tampil di bawah field, bukan sebagai ringkasan di atas.
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your full name")).toBeVisible();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();

  // Tombol tidak full width.
  const btn = await page.getByRole("button", { name: "Continue" }).boundingBox();
  const main = await page.locator("main").boundingBox();
  expect(btn!.width).toBeLessThan(main!.width * 0.8);

  await fillUntilReview(page);
  await expect(page.getByRole("heading", { name: "Check your answers" })).toBeVisible();
  await page.getByRole("button", { name: "Submit" }).click();

  await expect(page.getByRole("heading", { name: "Your travel footprint" })).toBeVisible();
  await expect(page.getByText("kg CO₂e").first()).toBeVisible();
  await expect(page.getByText("Did you know?")).toBeVisible();
  await expect(page.getByRole("link", { name: /learn more/i })).toHaveAttribute("href", "https://carbonethics.co");
  await expect(page.getByText(/how we calculated this/i)).toHaveCount(0);
  await expect(page.getByText(/how many/i)).toHaveCount(0);
});
```

- [ ] **Step 5: Jalur gagal simpan**

`e2e/save-failure.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { fillUntilReview, mockApis } from "./mocks";

test("gagal simpan tidak pernah menampilkan layar hasil", async ({ page }) => {
  await mockApis(page, false);
  await fillUntilReview(page);

  await page.getByRole("button", { name: "Submit" }).click();

  await expect(page.getByRole("alert")).toContainText("Not saved yet");
  await expect(page.getByRole("heading", { name: "Check your answers" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your travel footprint" })).toHaveCount(0);
  // Isian tetap utuh.
  await expect(page.getByText("guest@example.com")).toBeVisible();
});
```

Catatan: kedua spec butuh `NEXT_PUBLIC_TURNSTILE_SITE_KEY` diisi kunci uji Cloudflare `1x00000000000000000000AA` (selalu lolos) di `.env.local` saat e2e.

- [ ] **Step 6: Jalankan**

Run: `npm run e2e`
Expected: 2 spec PASS.

- [ ] **Step 7: Commit**

```bash
git add playwright.config.ts e2e package.json
git commit -m "test: add mobile end-to-end flows for success and save failure"
```

---

### Task 14: Deploy dan penguncian akhir

**Files:**
- Create: `README.md`
- Modify: `docs/superpowers/specs/2026-09-14-event-carbon-calculator-web-app-design.md` (bagian status)

**Interfaces:**
- Consumes: seluruh aplikasi
- Produces: aplikasi hidup di `calculator.carbonethics.co`

- [ ] **Step 1: README**

Isi: cara menjalankan (`npm run dev`, `npm test`, `npm run e2e`), daftar env var, cara memperbarui rate card, cara `clasp push` dan redeploy Apps Script, serta catatan bahwa URL `/exec` terkunci ke versi deployment.

- [ ] **Step 2: Env di Vercel**

Isi `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`, `REVALIDATE_SECRET`, `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` untuk Production dan Preview. Preview menunjuk salinan spreadsheet, bukan yang produksi.

- [ ] **Step 3: Domain**

Arahkan `calculator.carbonethics.co` ke Vercel, tunggu sertifikat terbit.

- [ ] **Step 4: Isi Script Properties sisa**

Di Apps Script: `REVALIDATE_URL` = `https://calculator.carbonethics.co/api/revalidate`, `REVALIDATE_SECRET` sama dengan di Vercel. Lalu jalankan `installOnEditTrigger()`.

- [ ] **Step 5: Uji asap produksi**

```bash
curl -s "https://calculator.carbonethics.co/api/airports?q=cgk"
```
Expected: JSON berisi CGK.

Lalu isi satu submission sungguhan dan pastikan muncul satu baris di `Submissions` dan beberapa baris di `Details` dengan `submission_id` yang sama.

- [ ] **Step 6: Commit**

```bash
git add README.md docs/superpowers/specs
git commit -m "docs: add README and mark spec as shipped"
```

---

## Catatan untuk pelaksana

- **Jangan** menambah pertanyaan jumlah kendaraan, jumlah penumpang, atau one way/return. Ketiganya dihapus atas permintaan tim ESG.
- **Jangan** mengalikan hotel dengan 2.
- **Jangan** menilai haul band dari jarak pulang-pergi.
- **Jangan** menambahkan opsi "airport not listed".
- **Jangan** menampilkan kata "great-circle" ke tamu.
- Kalau sebuah baris rate card hilang di tengah pengerjaan, form akan kehilangan pilihannya. Itu perilaku yang benar, bukan bug.
