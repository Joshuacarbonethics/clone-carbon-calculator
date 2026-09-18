# Porting `main` → `feat/onboarding-ui-redesign`

Daftar kerja supaya branch redesign tidak ketinggalan apa pun dari `main`.
Dibuat 2026-09-18, saat `main` ada di `931018c`.

## Posisi saat ini

| | |
|---|---|
| Titik pisah (merge-base) | `b6f0db1` |
| Commit `main` yang belum ada di redesign | **13** |
| Commit milik redesign sendiri | 23 |

Karena pisahnya jauh, **jangan `git merge main` buta-buta**. Sebagian pekerjaan di
`main` justru ASALNYA dari redesign (live preview, phone/organization), jadi merge
polos akan menghasilkan konflik di tempat yang sebenarnya tidak perlu diubah.
Urutan yang disarankan: kerjakan per kelompok di bawah, dari A ke E.

13 commit yang dimaksud:

```
931018c fix: survive a shared venue network and a blocked Cloudflare during events
a1db9dc feat: gate the ORS/OSRM distance chain behind ENABLE_DISTANCE_FALLBACK
4c0b1a8 feat: add country-code selector to the phone number field
fb73f34 feat: show all footprint comparison facts in a carousel on the result screen
46650e0 feat: live running total, browsable airport dropdown, auto distance fallback
c444bdb feat: respond to submit immediately, write to Apps Script in background
c0e5428 feat: add OpenRouteService/OSRM fallback before Apps Script for distances
c353ed7 feat: hardcode airport table, serve a default list for short queries
e301a62 feat: hardcode rate card table, drop its Apps Script gateway call
4e4550a fix: clear stale distance validation message once ground trip distance resolves
0b6ba2a feat: replace guest category with required phone number and organization fields
dbc22b3 feat: add live place suggestions and map picker to ground trip search
da45be8 feat: support phone and organization submission fields
```

---

## A. Lapisan data & server — salin apa adanya

Tidak menyentuh UI sama sekali, jadi paling aman dikerjakan duluan dan paling kecil
risikonya konflik.

- [ ] **`src/lib/ratecard-cache.ts` + `ratecard-snapshot.ts`** — rate card tidak lagi
      diambil dari Apps Script; `getRateCard()` mengembalikan snapshot yang di-bundle.
      Redesign **sudah punya file `ratecard-snapshot.ts`**, tapi pastikan isinya dan
      `getRateCard()`-nya ikut versi `main` (provenance Car/Petrol vs Diesel-Electricity
      sudah dikoreksi di sana).
- [ ] **`src/lib/airports.ts` + `src/lib/airports-snapshot.json`** — data bandara
      di-bundle (4038 baris). File JSON-nya **belum ada di redesign**, jadi ini benar-benar
      file baru. Termasuk fungsi `defaultAirports()` (large airport, Indonesia duluan).
- [ ] **`src/lib/distance.ts`** — rantai penyedia jarak ORS → OSRM → Apps Script, plus
      `providerChain()` yang dikunci env `ENABLE_DISTANCE_FALLBACK`, plus cache 30 hari
      dengan pembulatan koordinat 4 desimal.
- [ ] **`src/lib/turnstile.ts`** — `verifyTurnstile()` sekarang mengembalikan
      `"pass" | "fail" | "unreachable"`, bukan boolean. **Semua pemanggilnya wajib ikut
      diubah** (lihat kelompok B) — kalau tidak, `!verdict` akan meloloskan token yang
      ditolak Cloudflare.
- [ ] **`src/lib/schema.ts`** — `distanceSource` menerima `"haversine"`.
- [ ] **`src/lib/rows.ts`** — `needsReview`/`reviewReason` membedakan `manual` vs
      `haversine`.
- [ ] **`src/lib/funfacts.ts`** — tambahan `allFunFactSentences()` (kelima kalimat
      sekaligus, urutan tetap). `funFactSentences()` lama tetap ada.

## B. Route API

- [ ] **`app/api/submit/route.ts`**
  - Balas ke tamu SEGERA, penulisan `stage` dijadwalkan lewat `after()` dari `next/server`.
  - `ATTEMPTS = 5` (dulu 3).
  - Kill-switch `TURNSTILE_REQUIRED` (hanya string `"false"` yang mematikan).
  - Verdict tri-state: gagal-tertutup untuk semua yang bukan `"pass"`, tapi `"unreachable"`
    di-`console.warn` supaya operator bisa membedakan penyebabnya.
- [ ] **`app/api/distance/route.ts`** — komentar fallback + rate limit.
- [ ] **`app/api/geocode/route.ts`** — key rate limit terpisah untuk reverse/google/forward.
- [ ] **`app/api/airports/route.ts`** — query pendek balas `defaultAirports()`, bukan array kosong.
- [ ] **`app/api/verify-turnstile/route.ts`** — tri-state: `"fail"` → 400, `"unreachable"` → 200
      tanpa tiket (keputusan fail-open diserahkan ke `/api/submit` saja, satu titik).
- [ ] **`export const maxDuration` di tiga route** (`submit` 120, `distance` 60, `geocode` 45).
      **Jangan dilewat** — ini bukan sekadar tuning. Pekerjaan `after()` ikut dihitung ke jatah
      umur function, dan jamnya tidak berhenti walau tamu sudah dibalas. Dengan default Vercel
      (10 detik saat Fluid compute mati), penulisan ke Apps Script yang butuh 6-25 detik akan
      dipotong di tengah: tamu melihat layar berhasil, barisnya tidak pernah mendarat.
      Plan Hobby mengizinkan sampai 300 detik **asal Fluid compute aktif** di project-nya.
- [ ] **Rate limit semua route** dinaikkan untuk satu IP bersama (WiFi venue / NAT):

  | Route | Lama | Baru |
  |---|---|---|
  | geocode (ketik) | 30 | 150 |
  | geocode google ("Search more") | 10 | 40 |
  | geocode reverse (klik peta) | 30 | 150 |
  | distance | 30 | 150 |
  | airports | 60 | 200 |
  | submit | 20 | 60 |
  | verify-turnstile | 20 | 60 |

## C. Perilaku UI — ambil logikanya, JANGAN markup-nya

Redesign punya tampilannya sendiri. Yang perlu dipindahkan cuma perilakunya.

- [ ] **Input km manual dihapus total.** Begitu `/api/distance` gagal, klien langsung
      menghitung haversine sendiri, ditandai `distanceSource: "haversine"`, dan hanya
      menampilkan label pendek `(estimated)` ke tamu. Tamu tidak pernah diminta mengisi
      jarak — asumsinya dia memang tidak tahu.
- [ ] **`AirportSelect`** — dropdown muncul saat field difokus (belum perlu mengetik),
      scrollable, tertutup saat klik di luar. Komponennya **sudah ada di redesign**, jadi
      yang dipindahkan cuma perilaku fokus/blur + pemakaian `defaultAirports()`.
- [ ] **Layar Result: carousel fakta.** Kelima perbandingan (mangrove, charge HP, lampu LED,
      laptop, AC) ditampilkan lewat carousel, bukan mangrove + 1 acak.
- [ ] **Field nomor telepon** pakai `react-international-phone` (`defaultCountry="id"`).
      Keluarannya E.164 bersih (`+62812345678`) dan tetap lolos `phoneNumberSchema` yang ada —
      tidak ada perubahan schema/Apps Script. Jangan lupa `npm i react-international-phone`
      dan import CSS-nya.
- [ ] **`TurnstileWidget`** — prop baru `onUnavailable`, dipanggil kalau setelah 8 detik
      widget belum ter-render (skrip Cloudflare diblok).
- [ ] **Layar Review** — pakai `onUnavailable` untuk MEMPERJELAS pesan error kalau submit
      benar-benar gagal ("security check couldn't load, coba jaringan lain"). **Jangan**
      ditampilkan lebih awal sebagai peringatan berdiri sendiri: kalau `TURNSTILE_REQUIRED=false`
      sedang aktif, submit tetap berhasil walau widget tidak pernah muncul, dan peringatan itu
      akan menyuruh tamu ganti jaringan tanpa alasan.

## D. SUDAH ADA di redesign — jangan di-port ulang

Ini justru mengalir dari redesign ke `main`, bukan sebaliknya. Kalau dipaksa merge, di
sinilah konflik palsu akan muncul.

- `src/lib/preview.ts` — live preview total. **Sudah ada.**
- `phoneNumber` + `organization` di schema dan layar About. **Sudah ada** (commit
  `da45be8`/`0b6ba2a` di `main` itu hasil port DARI sini).
- Komponen `AirportSelect` versi dasarnya. **Sudah ada** (lihat C untuk perilaku barunya).
- `LiveTotal.tsx` **tidak ada** di redesign karena di sana total live sudah tampil lewat
  komponennya sendiri — pakai yang sudah ada di redesign, jangan bawa file dari `main`.

## E. Environment variable

Redesign punya env sendiri yang **tidak ada di `main`** (`PHOTON_BASE_URL`,
`NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION`) — pertahankan, jangan
ditimpa `.env.example` milik `main`. Yang perlu **ditambahkan**:

- [ ] `ORS_API_KEY` — API key OpenRouteService (gratis).
- [ ] `ENABLE_DISTANCE_FALLBACK=true` — menyalakan rantai ORS → OSRM → Apps Script.
      Kosong = Apps Script saja (perilaku lama).
- [ ] `TURNSTILE_REQUIRED` — **biarkan kosong**. Diisi `"false"` HANYA sebagai tindakan
      darurat saat event kalau Turnstile terbukti diblokir jaringan venue.

> **Penting untuk Vercel:** mengubah nilai env var **tidak** berlaku untuk deployment yang
> sedang jalan — wajib **Redeploy** dulu (~1-3 menit). Jadi kill-switch itu bukan saklar
> instan. Rencanakan tes dari WiFi venue sebelum tamu datang.

## F. Verifikasi setelah porting

- [ ] `npx vitest run` — hijau. Kalau ada kegagalan yang **berpindah-pindah file tiap run**,
      itu timeout, bukan regresi: pastikan `testTimeout: 20_000` ikut ter-port di
      `vitest.config.mts` (layar About merender `react-international-phone` ~6 detik di jsdom
      saat CPU diperebutkan).
- [ ] `npx tsc --noEmit` — bersih.
- [ ] `npx eslint .` — 0 error.
- [ ] `npm run build` — sukses. Kalau gagal dengan *"Failed to fetch Public Sans from Google
      Fonts"*, itu jaringan lokal, bukan kode (`next/font` mengunduh saat build).
- [ ] Uji manual satu kiriman penuh (ground + flight + hotel) sampai barisnya **benar-benar
      mendarat di sheet** — bukan cuma sampai layar hasil. Submit sekarang optimistic, jadi
      layar sukses muncul SEBELUM penulisan sungguhan selesai.

## G. Jebakan yang sudah pernah memakan waktu

- **Cache dev yang bandel.** Jawaban `/api/distance` di-cache 30 hari dan cache-nya bertahan
  lintas restart dev server (`.next/cache`, termasuk cache Turbopack). Kalau sedang menguji
  perubahan provider dan angkanya tidak berubah, hapus seluruh folder `.next`, bukan cuma
  `fetch-cache`.
- **React Compiler vs `useMemo`.** Beberapa `useMemo` bikin kompilasi dilewati
  ("Existing memoization could not be preserved"). Di `main` diganti `const` biasa karena
  hitungannya murah.
- **Rate limit di dev lokal menyesatkan.** Tanpa header `x-forwarded-for`, `clientIp()` jatuh
  ke `"anon"`, jadi semua tab berbagi satu bucket. Di produksi (Vercel) tiap tamu punya IP
  sendiri. Jangan simpulkan kapasitas dari hasil tes lokal.
- **Geocode "Search more" wajib tetap lewat Apps Script/Google.** Sudah diuji: Nominatim dan
  ORS Geocode (Pelias) sama-sama gagal menemukan alamat informal Indonesia yang Google temukan
  (mis. "BRI KCP Klender"), dan ORS malah mengembalikan cabang di kota lain dengan percaya
  diri. Jangan diganti ke penyedia OSM.
