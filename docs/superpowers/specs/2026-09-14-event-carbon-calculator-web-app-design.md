# Event Carbon Calculator — Web App Design Spec

| | |
|---|---|
| Tanggal | 2026-09-14 |
| Status | **DRAFT** — seluruh bagian sudah selaras dengan masukan tim ESG 2026-09-15. Menunggu review user, lalu rencana implementasi. |
| Konteks | `FLOW.md` (model mental), `INPUT_SCHEMA.md` (field), `OPEN_ISSUES.md` (temuan) |

---

## 1. Tujuan & ruang lingkup

Web app publik di `calculator.carbonethics.co`. Panitia membagikan link ke tamu event
(opsional dengan `?event=<slug>`). Tamu mengisi **satu submission** yang bisa berisi
perjalanan darat, penerbangan, dan menginap; melihat hasil emisi; isiannya tersimpan ke
spreadsheet untuk tim ESG.

### Masuk scope

- Darat: mobil, motor, bus, mini bus (angkot / Jaklingko)
- Pesawat, termasuk penerbangan transit (dipecah per segmen)
- Akomodasi hotel
- UI bahasa Inggris, publik tanpa login, bisa diindeks mesin pencari

### Di luar scope (keputusan eksplisit)

| Item | Catatan |
|---|---|
| Kereta jarak jauh | Tetap di luar scope walau data transaksi asli memuat perjalanan kereta antarkota |
| Manajemen event (tab Events, route `/e/<kode>`) | Ditunda. Hanya kolom `event` dari parameter URL |
| Deduplikasi kendaraan rombongan | Dibiarkan demi kesederhanaan (lihat §11) |
| Deduplikasi kamar berbagi | Diasumsikan sama dengan rombongan |
| LRT / MRT / KRL | Ditunda. Barisnya ada di rate card, belum ditampilkan di form |
| Fitur ubah isian setelah submit | Ditunda |
| Venue sebagai pilihan pertama di "To" | Ditunda, jadi data event tetap tidak dibutuhkan |
| Opsi "bandara tidak terdaftar" | Dihapus atas permintaan ESG |
| Pertanyaan jumlah kendaraan / penumpang, dan one way vs return | Dihapus. Satu submission = satu orang, selalu pulang-pergi |
| Autocomplete alamat | MVP memakai pola "cari lalu pilih" (§3.5) |
| Bilingual, dark mode, halaman admin | — |
| Kalkulator lama `carbonethics.co/carbon-calculator` | Tidak berhubungan |

---

## 2. Log keputusan

| # | Keputusan | Alasan utama |
|---|---|---|
| D1 | Satu web app; form dibangun sendiri; distribusi lewat link polos | Iframe mengorbankan indexing dan UX mobile |
| D2 | Repo dan hosting terpisah dari `web_carbonethics`; deploy di Vercel | Kalkulator tidak boleh bisa menjatuhkan situs utama |
| D3 | Brand mengikuti `web_carbonethics` (token dan komponen disalin, bukan di-import) | Repo terpisah, tidak ada package bersama |
| D4 | Rate card di Google Sheets = source of truth live, diedit langsung tim ESG | ESG pemilik data |
| D5 | **Arsitektur B:** Apps Script hanya pintu data; validasi, hitungan, dan orkestrasi di Vercel | Latensi, testabilitas, error yang terbaca |
| D6 | Vercel memanggil Apps Script **server-to-server**, tidak pernah dari browser | Menghindari `no-cors` yang menelan error (bug nyata di `web_carbonethics/src/features/shared/components/PlantingMoreModal.tsx`) |
| D7 | Jarak darat via Apps Script Maps (akun Workspace), dibungkus adapter `getDistance()` | Tanpa billing GCP; bisa ditukar ke Google Maps Platform |
| D8 | Pilihan di form dibangkitkan dari rate card | Form tidak mungkin menawarkan pilihan tanpa faktor |
| D9 | Isian disimpan ke spreadsheet Submissions (file terpisah), 1 baris per perjalanan | Sama dengan bentuk sheet transaksi yang ada |
| D10 | Setiap baris menyimpan snapshot faktor yang dipakai | Hasil lama tetap bisa diaudit walau rate card berubah |
| D11 | Simpan `tCO2e`, tampilkan kg | Kontrak kolom `Emission (tCO2e)`; kg lebih mudah dibaca |
| D12 | Bandara dibaca **read-only** dari tab `Airport Data`, satu spreadsheet dengan rate card; di-cache, pencarian di server | Satu file berarti kalkulator tidak butuh akses ke spreadsheet inventory yang berisi data karyawan |
| D13 | Jarak pesawat = great-circle **tanpa** tambahan 8% | DESNZ 2026 Methodology Paper §8.38: uplift 8% sudah di dalam faktor |
| D14 | Semua perjalanan dihitung pulang-pergi (× 2). **Hotel tidak** | Malam menginap bukan perjalanan |
| D15 | Tidak ada pertanyaan jumlah kendaraan maupun penumpang | Tiap tamu mengisi sendiri, jadi selalu 1 |
| D16 | Haul band ≤ 3.700 km short-haul, dinilai dari jarak **sekali jalan per segmen** | Menilai dari jarak pulang-pergi membuat penerbangan 1.850–3.700 km salah band |
| D17 | Kelas kabin Economy / Business; `Unknown` hanya untuk bahan bakar darat | Tamu pasti ingat kelas kabinnya; bintang hotel dipilih sendiri |
| D18 | Gateway Apps Script dibaca konfigurasinya dari Script Properties | Pindah spreadsheet tidak perlu ubah kode maupun deploy ulang |

---

## 3. Arsitektur

### 3.1 Stack

| Lapisan | Pilihan |
|---|---|
| Frontend + server | Next.js App Router, React, TypeScript strict — versi mengikuti `web_carbonethics` saat implementasi |
| Styling | Tailwind CSS v4 (CSS-first), shadcn/ui style `new-york`, font Public Sans |
| Form | react-hook-form + zod |
| Hosting | Vercel (production + preview) |
| Data gateway | Google Apps Script web app, di-deploy dari akun **Google Workspace** CarbonEthics |
| Kode Apps Script | Disimpan di repo yang sama, di-deploy dengan `clasp` |
| Anti-bot | Cloudflare Turnstile + honeypot, diverifikasi di server |
| Test | Vitest (unit), Playwright (alur mobile) |

### 3.2 Diagram

```
 Tamu (HP)
   │
   ▼
 ┌──────────── Vercel · Next.js ─────────────────────────────┐
 │  /                  wizard + preview hitungan              │
 │  /api/geocode       cari kandidat lokasi                   │
 │  /api/distance      jarak rute jalan                       │
 │  /api/submit        1. verifikasi Turnstile + honeypot     │
 │                     2. validasi zod                        │
 │                     3. HITUNG ULANG dengan rate card       │
 │                     4. kirim ke Apps Script, BACA status   │
 │  /api/revalidate    dipanggil trigger onEdit spreadsheet   │
 │                                                            │
 │  cache rate card (+ snapshot beku saat build sebagai lantai)
 └───────────────┬────────────────────────────────────────────┘
                 │ server-to-server
                 ▼
 ┌──────────── Apps Script ───────────────────────────────────┐
 │  action=rateCard   GET   baca sheet Emission Factor → JSON │
 │  action=geocode    POST  Maps.newGeocoder()                │
 │  action=route      POST  Maps.newDirectionFinder()         │
 │  action=append     POST  tulis baris submission            │
 └───────────────┬────────────────────────────────────────────┘
                 ▼
   Spreadsheet ESG                  Spreadsheet Submissions
   (Emission Factor)                (append-only, file terpisah)
```

### 3.3 Aturan wajib

1. **Hitung ulang di server.** Angka yang disimpan selalu hasil hitungan server. Total dari browser diabaikan.
2. **Snapshot faktor per baris** (§5).
3. **Rate card di-cache dan divalidasi.** Salinan baru hanya dipakai kalau lolos validator struktur (§3.4). Kalau gagal, salinan valid terakhir tetap dipakai.
4. **Anti-bot di server.** Token Turnstile diverifikasi ke endpoint `siteverify` Cloudflare sebelum `append`. `web_carbonethics` tidak punya verifikasi ini (didelegasikan ke Laravel), jadi ditulis baru.

### 3.4 Rate card: cache, revalidasi, validasi

- Server membaca rate card lewat `action=rateCard` dan menyimpannya di cache Next.js ber-tag.
- **Installable** `onEdit` trigger di spreadsheet ESG memanggil `/api/revalidate` dengan secret. Simple trigger tidak bisa dipakai karena `UrlFetchApp` butuh otorisasi.
- `/api/revalidate` mengambil rate card baru, menjalankan validator, lalu:
  - lolos → cache diganti, respons 200
  - gagal → cache lama dipertahankan, respons 422 berisi daftar pelanggaran. Trigger membaca respons ini dan **mengirim email ke pengedit** berisi baris dan kolom yang bermasalah.
- `rate_card_version` = hash isi rate card (konten identik → versi identik).
- Snapshot rate card valid dibekukan saat build sebagai lantai bila cache kosong dan Apps Script tidak bisa dijangkau.
- API cache dan revalidasi Next.js diverifikasi terhadap dokumentasi versi yang dipakai saat implementasi.

**Validator** (dites dengan fixture 16 baris rate card per 2026-09-14):

| Cek | Aturan |
|---|---|
| Kontrak kolom | Hanya **empat kolom wajib**, dikenali lewat posisi relatif terhadap kolom `Unit`: `Activity` (u-1), `Unit` (u), `Factor Category` (u+1), `Emission Factor` (u+2). `Geography`, `Source`, `Dataset Year` opsional. Kolom lain di tab itu boleh berubah tanpa merusak kalkulator |
| Key unik | `(Activity, Type, Class / Size, Unit, Factor Category)` unik |
| Unit | salah satu dari `km`, `passenger.km`, `room-night` |
| Invariant 1 | `EF_t ≈ CO2_t + CH4_t + N2O_t` (epsilon relatif); **dilewati bila ketiga komponen kosong** (baris hotel) |
| Invariant 2 | `EF_kg ≈ CO2_kg + CH4_kg + N2O_kg`; aturan kosong sama |
| Invariant 3 | `EF_kg ≈ EF_t × 1000` |
| Metadata | `Source`, `Source Dataset`, `Source Dataset Category`, `Dataset Year`, `Geography` tidak kosong. `Source Dataset Category` yang kosong adalah gejala pergeseran kolom yang ada sekarang (baris Diesel, Unknown, BEV) |

### 3.5 Jarak darat

- Semua pemanggilan lewat satu adapter di Vercel: `geocode(text)` dan `getDistance(from, to)`. Implementasi MVP memanggil Apps Script; implementasi Google Maps Platform bisa ditukar tanpa mengubah form, sheet, atau hitungan.
- Pola **cari lalu pilih**: tamu mengetik → `geocode` mengembalikan maksimal 3 kandidat (bias region Indonesia) → tamu memilih → jarak dihitung dari **koordinat kandidat**, bukan dari teks.
- Jarak diambil dari `distance.value` (meter), **bukan** `distance.text` (bug di script lama, `OPEN_ISSUES.md` §D).
- Hasil geocode dan rute di-cache di Apps Script `CacheService` (TTL maksimal 21.600 detik). Geocode venue event hampir selalu cache hit.
- Endpoint `/api/geocode` dan `/api/distance` diberi rate limit per IP. Mekanismenya dipilih di rencana implementasi.
- Kuota Apps Script akun Workspace: 10.000 query rute/hari dan 10.000 geocode/hari.
- Gagal (kuota habis atau timeout) → tamu boleh mengisi km manual; baris ditandai `perlu_dicek`.
- **Cek saat deploy pertama:** kebijakan Workspace harus mengizinkan akses web app `Anyone`. Kalau tidak, Vercel menerima halaman login, bukan data.

### 3.6 Jarak dan faktor pesawat

- Sumber: tab bandara berisi data OurAirports (public domain), unduhan 2026-08-12, atribusi ada di kolom `SOURCE`. Lokasinya (`AIRPORT_SHEET_ID`, `AIRPORT_TAB`) diatur lewat Script Properties. Per 2026-09-15 spreadsheet pindah ke `1hq_qGBs4N5S9VbKpGscMwiL0fRxup4HGZ6WcFdw4oKE`, dan **perlu dipastikan tab bandaranya ikut pindah** ke sana.
- Kolom yang dibaca: `IATA`, `Airport`, `City / Municipality`, `Country`, `Latitude`, `Longitude`, `Airport Type`. Kolom `Data Updated` dan `SOURCE` tidak dibaca. Akses per **nama header**, bukan posisi kolom.
- **Read-only.** Kalkulator tidak pernah menulis ke spreadsheet `Carbon Calculator`. Semua tulisan hanya ke spreadsheet Submissions.
- Ukuran: ±9.055 baris ber-IATA (241 di Indonesia), ±63.000 sel, payload ±0,75 MB (±252 KB gzip). Cukup satu `getValues()`, tidak perlu dibaca bertahap.
- Daftar **tidak pernah dikirim ke browser**. Pencarian berjalan di server (`/api/airports?q=`), mengembalikan maksimal 8 hasil, mengurutkan `large_airport` → `medium_airport` → `small_airport`, dan menampilkan nama bandara untuk membedakan kota dengan beberapa bandara (Jakarta: CGK, HLP; Yogyakarta: YIA, JOG). `CGK` disematkan di urutan pertama pada field **To**.
- Di-cache seperti rate card, dengan snapshot beku saat build sebagai cadangan.
- Tidak ada opsi "bandara tidak terdaftar" (dihapus atas permintaan ESG).
- Jarak = haversine great-circle, **tanpa** tambahan 8% (DESNZ 2026 §8.17, §8.38).
- Transit → satu segmen per baris, masing-masing dihitung sendiri.
- **Pemilihan baris faktor menunggu ESG** (§10). Bila ESG memilih faktor *International, to/from non-UK* (rata-rata short dan long haul, DESNZ §8.10), logika haul band tidak dibangun.
- Hasil pesawat diberi keterangan bahwa angka sudah termasuk radiative forcing (pengali 1,7 pada komponen CO2, DESNZ §8.42–8.43).

### 3.7 Integrasi Apps Script

- Script bersifat **standalone**, bukan container-bound. Konsekuensinya: spreadsheet dibuka dengan `SpreadsheetApp.openById()`, bukan `getActiveSpreadsheet()`, dan trigger `onEdit` dipasang lewat `ScriptApp.newTrigger(...).forSpreadsheet(ID).onEdit().create()`.
- Autentikasi Vercel → Apps Script memakai shared secret di **body** request, karena objek event `doGet`/`doPost` tidak menyediakan header HTTP. Secret disimpan di env Vercel dan Script Properties.
- `append` memakai `LockService`, menulis semua baris satu submission dengan satu `setValues`, dan **menolak `submission_id` yang sudah ada** (idempotensi).
- Respons selalu JSON `{ ok, data | error }`. Vercel membaca dan meneruskan status yang sebenarnya.

---

## 4. Alur UX

Disesuaikan dengan masukan tim ESG 2026-09-15. Mockup yang berjalan: `docs/mockups/calculator-flow.html`.

### 4.1 Layar

```
0 · Intro         apa ini, ±3 menit, yang perlu disiapkan, "we assume round trip travel",
                  1 kalimat privasi
1 · About you     name · email · guest category
2 · How did you travel?   ☐ Ground  ☐ Flight  ☐ Hotel   (minimal satu)
3 · Ground trips  moda → bahan bakar → from/to (cari lalu pilih)              [+ add trip]
4 · Flights       from/to airport → Direct/With a stop → cabin class          [+ add flight]
5 · Hotel stays   city · star rating · rooms · nights                         [+ add stay]
6 · Review        ringkasan + Turnstile + Submit
7 · Result        total kg CO2e · rincian per moda · Did you know · CTA
```

### 4.2 Pilihan di tiap moda

Dibangkitkan dari rate card. Pemetaan ke label form ditulis di kode (keputusan §10 no. 19),
mengikuti tabel ringkas ESG.

| Moda | Unit | Pilihan |
|---|---|---|
| Car | `km` | Petrol · Diesel · Electricity · Unknown |
| Motorcycle | `km` | Petrol · Electricity · Unknown |
| Bus | `passenger.km` | Diesel · Electricity · Unknown |
| Mini Bus (Angkot / Jaklingko) | `passenger.km` | tanpa pilihan, faktor tunggal `1.23E-04` |
| LRT / MRT / KRL | `passenger.km` | **ditunda**, barisnya ada di rate card tapi belum tampil di form |
| Flight | `passenger.km` | Economy · Business |
| Hotel | `room-night` | 2 · 3 · 4 · 5 star |

- Moda dengan satu faktor tidak memunculkan pertanyaan bahan bakar sama sekali.
- `Unknown` hanya ada di bahan bakar darat. Kelas kabin dan bintang hotel tidak punya `Unknown`.
- Bila rate card belum punya baris `Unknown`, faktornya jatuh ke baris *petrol* atau *diesel/average*
  moda itu. Pilihan tamu dan baris yang benar-benar dipakai sama-sama disimpan (§5).

### 4.3 Aturan hitung

```
Darat      emisi = jarak_sekali_jalan × 2 × EF
Pesawat    per segmen: band = haul(jarak_sekali_jalan), emisi = jarak × 2 × EF(band, kelas)
Hotel      emisi = jumlah_kamar × jumlah_malam × EF          ← TIDAK dikali 2
```

- Semua perjalanan dianggap pulang-pergi. Tidak ada pertanyaan one way / return.
- Tidak ada pertanyaan jumlah kendaraan maupun jumlah penumpang. Satu submission = satu orang.
- `haul`: **≤ 3.700 km short-haul, > 3.700 km long-haul**, dinilai dari jarak **sekali jalan per segmen**.
  Menilai band dari jarak pulang-pergi membuat penerbangan 1.850–3.700 km salah band.
- Urutan kali 2 bebas (di akhir atau per segmen, hasilnya identik), asalkan **setelah** band ditentukan.
- Tamu hanya melihat **total km**, bukan rincian per segmen. Kata "great-circle" tidak ditampilkan.

### 4.4 Layar hasil

- Total dalam **kg CO2e**, plus konversi ke ton. Rincian per kategori.
- **Did you know** dari tab di spreadsheet: baris mangrove selalu tampil, satu dari empat lainnya
  dipilih acak. Semua angka dibulatkan **ke atas**.
- **CTA** sementara mengarah ke `https://carbonethics.co`.
- Rincian rumus ("How we calculated this") **dihapus** atas permintaan ESG.

### 4.5 Aturan UI

- Tombol **tidak full width**, menempel di bawah layar (`position: sticky`).
- Pesan error tampil **di field-nya masing-masing**, bukan sebagai ringkasan di atas.
- Isian tersimpan otomatis di browser tamu, dihapus setelah submit berhasil.
- Kategori tamu tampil dalam bahasa Inggris, disimpan sebagai `Undangan / VIP`, `Peserta`,
  `Panitia Organisasi`.

### 4.6 Diputuskan tanpa riset

Riset UX tidak pernah selesai. Tiga hal ini diambil default dan bisa ditinjau setelah rilis:
indikator progres tetap ditampilkan, layar Review tetap ada, dan padanan angka hanya memakai
rumus resmi dari sheet (tidak ada padanan karangan sendiri).

---

## 5. Data: dua tab

Keduanya di spreadsheet `Carbon Calculator References`. Nama kolom memakai bahasa Inggris;
nilai `guest_category` tetap `Undangan / VIP`, `Peserta`, `Panitia Organisasi` agar cocok dengan
sheet transaksi yang sudah ada.

| Tab | Isi | Untuk |
|---|---|---|
| `Submissions` | satu baris per tamu, 12 kolom | dibaca dan dilaporkan |
| `Details` | satu baris per perjalanan, 42 kolom | jejak audit |

### 5.1 Tab `Submissions`

```
submission_id · submitted_at · event · name · email · guest_category
ground_kg · flight_kg · hotel_kg · total_kg · total_tco2e · app_version
```

Nilai faktor tidak disalin ke sini, karena satu tamu bisa memakai beberapa faktor sekaligus.

### 5.2 Tab `Details`

Satu baris per perjalanan; penerbangan transit satu baris per segmen. Kolom yang tidak relevan
untuk `scope` baris itu dikosongkan.

| Kelompok | Kolom |
|---|---|
| Identitas | `submission_id`, `submitted_at` (ISO 8601 + offset `+07:00`), `event`, `name`, `email`, `guest_category` |
| Posisi | `scope` (`ground` \| `flight` \| `accommodation`), `item_no`, `segment_no` |
| Darat | `mode`, `fuel`, `origin_typed`, `origin_selected`, `origin_latlng`, `destination_typed`, `destination_selected`, `destination_latlng` |
| Pesawat | `origin_airport`, `transit_airport`, `destination_airport`, `haul_band`, `cabin_class` |
| Akomodasi | `city`, `star_rating`, `rooms`, `nights` |
| Jarak | `one_way_km`, `distance_source` (`maps` \| `manual`), `legs` (2 untuk perjalanan, kosong untuk hotel) |
| Hitungan | `quantity`, `unit`, `ef_key`, `ef_row`, `ef_tco2e_per_unit`, `ef_source`, `ef_geography`, `ef_dataset_year`, `rate_card_version`, `emission_tco2e` |
| Kontrol | `needs_review`, `review_reason`, `app_version` |

- `ef_row` mencatat baris rate card yang benar-benar dipakai. Untuk `Unknown` yang jatuh ke baris
  petrol atau diesel, `fuel` berisi `Unknown` sementara `ef_row` menunjuk baris aslinya.
- `ef_source`, `ef_geography`, `ef_dataset_year` diisi bila tersedia di rate card, dikosongkan bila tidak.
- `quantity` sudah termasuk pengali 2 untuk perjalanan.
- Kedua tab append-only, tanpa formula.

### 5.3 Penulisan

- Kedua tab ditulis dalam satu panggilan `append` dan satu kunci. `submission_id` dicek ganda di
  kedua tab sebelum menulis.
- Bila penulisan `Submissions` gagal, baris `Details` yang baru ditambahkan dihapus kembali.
- Header dibuat lewat `resetHeaders()`, yang menolak bekerja bila tab sudah punya baris data.

---

## 6. Penanganan error

Prinsip: **tamu tidak pernah melihat status berhasil bila datanya tidak tersimpan.**

| Titik gagal | Sistem | Tamu |
|---|---|---|
| Rate card gagal dibaca | Pakai cache; bila kosong, snapshot build | Tidak terlihat |
| Struktur rate card rusak setelah edit ESG | Cache lama dipertahankan; email ke pengedit | Tidak terlihat |
| Geocode tanpa hasil | — | "Not found, try a more specific address" |
| Kuota Maps habis atau timeout | Km manual diizinkan; `perlu_dicek` | Diminta mengisi perkiraan km |
| Kombinasi faktor hilang saat submit | Baris disimpan, emisi kosong, `perlu_dicek` | Hasil tampil dengan catatan "sebagian belum bisa dihitung" |
| `append` gagal | Retry 2x di server, lalu error | "Not saved yet" + tombol coba lagi; isian utuh |
| Klik dobel atau refresh | `submission_id` dibuat saat form dibuka; Apps Script menolak duplikat | Tidak ada baris dobel |
| Turnstile gagal | Tolak | Diminta mengulang verifikasi |
| Validasi input gagal | Tolak | Pesan per field + ringkasan error |

---

## 7. Testing

| Lapisan | Cakupan | Alat |
|---|---|---|
| Fungsi hitung | Tiga aturan pengali (`km`, `passenger.km`, `room-night`) dengan angka yang dihitung tangan dari baris rate card nyata | Vitest |
| Validator rate card | Semua aturan §3.4; fixture 16 baris saat ini, termasuk kolom `Source` yang bergeser | Vitest |
| Jarak pesawat | Haversine untuk pasangan bandara yang diketahui, dicocokkan dengan Great Circle Mapper, tanpa 8% | Vitest |
| Kontrak Apps Script | Bentuk request/response lewat skema zod bersama | Vitest |
| Alur mobile | Jalur normal (darat + hotel → hasil); hanya pesawat; **Apps Script dibuat gagal → layar sukses tidak boleh muncul** | Playwright |

---

## 8. Lingkungan, repo, konfigurasi

| Lingkungan | URL | Data |
|---|---|---|
| Production | `calculator.carbonethics.co` | Spreadsheet ESG asli + Submissions produksi |
| Preview / dev | URL preview Vercel, localhost | Salinan spreadsheet + deployment Apps Script terpisah |

Sumber data (diberikan user 2026-09-15):

| Item | ID / lokasi |
|---|---|
| Spreadsheet `Carbon Calculator References` | `1hq_qGBs4N5S9VbKpGscMwiL0fRxup4HGZ6WcFdw4oKE`. Tiga tab dipakai: **`EF`** (gid `212781754`), **`Airport Data`** (gid `1012481472`), **`Submissions`** (gid `789581867`, masih kosong). Tab `List` dan `Image` tidak dibaca |
| Bentuk tab `EF` | Tabel ada di **kolom C–F mulai baris 1**, dan di bawah baris 21 tab yang sama memuat teks spesifikasi kalkulator. Karena itu pembacaan mencari baris header (`Activity`, `Unit`, `Factor Category`), mengabaikan kolom tanpa header, dan berhenti di baris kosong pertama |
| Tab `Airport Data` | **perlu dipastikan** ada di spreadsheet baru. Kalau di file lain, cukup ubah `AIRPORT_SHEET_ID` |
| Apps Script kalkulator | `1KLttMxbZICWIKO10CBU-VXfP_OC7HHCOJvi4VzKvjt6EurvmfSUPpUA-` — standalone. Kode gateway sudah di-push dari `apps-script/` pada 2026-09-15. `timeZone` `Asia/Jakarta`, web app `ANYONE_ANONYMOUS` / `USER_DEPLOYING` |
| Apps Script `1BaDaq7...` | tidak jadi dipakai, dibiarkan kosong |

**Semua ID spreadsheet disimpan di Script Properties, bukan di kode.** Pindah file cukup mengubah
properti (`EF_SHEET_ID`, `EF_TAB`, `AIRPORT_SHEET_ID`, `AIRPORT_TAB`, `SUBMISSIONS_SHEET_ID`,
`SUBMISSIONS_TAB`), tanpa deploy ulang.
| Apps Script lama | `1bInE9owZdQjQqhdRjH1YMzBpzvFdbqJfoxYsssA3XmKgUGgCkOD-WWcP` — **jangan disentuh**, berisi custom function `GOOGLEMAPS_*` yang dipakai formula. Snapshot di `docs/reference/apps-script-existing/` |
| Tab `Submissions` | di spreadsheet yang sama, gid `789581867` |
| Web app URL (deployment "First Push") | `https://script.google.com/macros/s/AKfycbwaZ2gSptJwdcM2yWrcFkm2sgz_47RkSovgX0Q6KgKD5VC9ZPUGIiTi4qpmBnR1Qex4/exec` — diuji 2026-09-15: `ping` OK, 1 redirect, ~1,3 detik. Tanpa `SHARED_SECRET` hanya `ping` yang jalan |

ID spreadsheet bukan rahasia dengan sendirinya, tetapi tetap disimpan sebagai env var supaya
lingkungan production dan preview bisa menunjuk file berbeda tanpa mengubah kode.

Env var (nama saja):

| Nama | Sisi |
|---|---|
| `APPS_SCRIPT_URL` | server |
| `APPS_SCRIPT_SECRET` | server |
| `REVALIDATE_SECRET` | server |
| `TURNSTILE_SECRET_KEY` | server |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | browser |

---

## 9. Brand

Sumber otoritatif di `C:\Project\web_carbonethics`: `src/app/globals.css` dan `VIEW_SIZE_STANDARD.txt`. **Bukan** `STYLE_GUIDE.md` (angka radius dan breakpoint basi) dan bukan `README.md` (boilerplate).

- Salin blok `:root` dan `@theme inline` dari `globals.css`.
- `--primary` adalah `oklch(0.205 0 0)` (hampir hitam). Warna navy brand = `--primary-dark` / `--color-navy-900` = `#0A3E6D`.
- Font: Public Sans 300/400/500/600/700.
- `--breakpoint-lg: 64.0625rem` (1025px) dipertahankan; semua pengecekan lebar di JS memakai 1025.
- Aturan tipografi tablet: nilai `md:` lebih besar dari `lg:`.
- Light mode saja. Logo hanya tersedia dalam PNG/WEBP.
- Komponen yang disalin: `ArrowButton` (ganti import `Link` dari `@/i18n/navigation` ke `next/link`), `CEButton`, primitive shadcn yang dipakai, `HoneypotField`, `TurnstileWidget` (tambahkan penanganan token kedaluwarsa dan reset).

---

## 10. Keputusan terbuka

Penomoran sama dengan daftar yang dibawa ke meeting. 🔴 = harus jelas sebelum rilis. 🟡 = tidak memblokir rilis.

### A. Tim ESG — Pesawat

1. 🔴 Faktor pesawat di rate card (`1.28E-01` short-haul, `1.53E-01` long-haul, With RF) disalin langsung dari tabel DESNZ 2026 tanpa diubah? Kalau ya, uplift 8% sudah di dalamnya.
2. 🔴 Selama ini jarak pesawat diambil dari mana: great-circle, great-circle + 8%, atau jarak terbang aktual?
3. 🔴 Setuju kalkulator memakai great-circle murni, tanpa tambahan 8% (DESNZ 2026 §8.38)?
4. 🔴 Tambah baris *International, to/from non-UK*? Baris *to/from UK* didefinisikan sebagai rute UK ↔ Eropa/Afrika Utara (§8.9).
5. 🔴 Penerbangan domestik Indonesia memakai faktor *Domestic* atau *International, to/from non-UK*?
6. 🟡 Bila memakai *International, to/from non-UK*: konfirmasi uplift 8% juga sudah termasuk.
7. 🟡 Tetap *With RF* (pengali 1,7 pada komponen CO2) untuk laporan event?
8. 🟡 Bila jawaban no. 2 bukan great-circle murni: apakah angka pesawat yang sudah dilaporkan perlu ditinjau?

### B. Tim ESG — Darat

9. 🟡 Faktor kendaraan listrik (BEV = UK; motor, bus, MRT/LRT/KRL listrik = NZ): disesuaikan ke grid Indonesia (grid EF KESDM), diganti faktor Indonesia, atau dipakai apa adanya dengan catatan? Dampak terbesar: Grab EV adalah moda terbanyak di data transaksi.
10. 🟡 Faktor per penumpang (bus, MRT/LRT/KRL) memuat asumsi okupansi Selandia Baru. Diterima untuk TransJakarta dan KRL?
11. 🟡 Type `MPV` dan `Large car` dipakai di sheet transaksi tetapi tidak ada di rate card. Tambah baris, atau semua mobil memakai `Average car`?
12. 🟡 Biosolar dipetakan ke faktor *Diesel* DEFRA. Perlu penyesuaian kandungan biodiesel?
13. 🟡 Taksi dan ojek online dihitung sebagai kendaraan pribadi per km (seperti "Grab EV" → *Average car* di sheet transaksi), tanpa perjalanan kosong saat menjemput. Sesuai?
14. 🟡 Jarak bus dan MRT/LRT/KRL memakai rute jalan dari Google Maps sebagai pendekatan. Diterima?

### C. Tim ESG — Hotel

15. 🟡 Bintang 2 (Guangdong) dan 5 (Malaysia): ada benchmark Jakarta/Indonesia dari Greenview?
16. 🟡 Event di luar Jakarta: faktor Jakarta dipakai untuk semua kota?
17. 🟡 Perlu baris *Resort* (misalnya untuk event di Bali)? Tanpa baris itu, form tidak menanyakan resort.

### D. Tim ESG — Rate card dan proses

18. 🔴 Perbaiki kolom `Source` yang bergeser (baris Diesel, Unknown, BEV) dan samakan penulisan `"Business travel - land"`. Validator (§3.4) menolak rate card selama pergeseran ini ada.
19. 🔴 Pemetaan baris rate card ke pilihan form (D8): kolom `Form Mode` + `Form Label` diisi ESG (baris baru tampil tanpa deploy), atau tabel pemetaan di kode (baris baru butuh deploy)?
20. 🔴 Header kolom rate card menjadi kontrak (tidak diganti tanpa kabar). Siapa penerima email bila struktur rusak?
21. 🔴 Siapa yang meninjau baris `perlu_dicek` (bandara tidak terdaftar, jarak manual, faktor hilang), dan bagaimana tindak lanjutnya? Layar hasil menjanjikan peninjauan.
22. 🟡 Bersedia mengisi kolom *Data Quality Tier* (A/B/C/D)?
23. 🟡 Laporan per event dibuat dari sheet Submissions dengan filter/pivot (tanpa dashboard). Cukup untuk rilis pertama?
24. 🟡 Batasan berikut diterima untuk laporan: kereta jarak jauh tidak tercatat; kendaraan rombongan dan kamar berbagi bisa terhitung dobel; kelas kabin tidak dibedakan.
25. 🟡 Data di sheet transaksi yang sekarang tetap di tempatnya (tidak dimigrasi ke sheet Submissions)?

### E. Pemilik produk / manajemen CarbonEthics

26. 🔴 Privasi (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi): nama dan email dipakai untuk apa, disimpan berapa lama, siapa yang boleh mengakses sheet Submissions, dan apakah cukup kalimat pemberitahuan atau wajib checkbox persetujuan sebelum submit.
27. 🔴 Akun Vercel milik siapa, dan paket apa? Paket Hobby Vercel dibatasi untuk penggunaan pribadi non-komersial.
28. 🔴 Siapa yang mengelola DNS `carbonethics.co` untuk mengarahkan `calculator.carbonethics.co` ke Vercel?
29. 🔴 Akun Cloudflare untuk membuat widget Turnstile baru (situs induk sudah memakai Turnstile).
30. 🟡 Repo git disimpan di mana (misalnya GitHub organisasi CarbonEthics)?

### F. Admin Google Workspace

31. ~~Kebijakan Workspace `Anyone`~~ — **selesai 2026-09-15**. Deployment berhasil dengan akses `Anyone`, dijalankan sebagai `rian@carbonethics.org`, dan berhasil dipanggil dari luar.
32. 🔴 Akun atau Shared Drive mana yang memiliki Apps Script, spreadsheet ESG, dan spreadsheet Submissions? Sebaiknya milik organisasi, bukan akun pribadi karyawan.

### G. Keputusan produk: apa yang disimpan dan apa yang disediakan

33. 🔴 Lokasi asal dan tujuan tamu: simpan alamat lengkap + koordinat (bisa berupa alamat rumah), cukup nama area yang dipilih, atau hanya jarak km? Menentukan kolom `asal_*`/`tujuan_*` di §5.
34. 🟡 Tamu mengisi lebih dari sekali dengan email yang sama: simpan semua submission, atau yang terbaru menggantikan yang lama?
35. 🟡 Tamu bisa mengubah isian setelah submit? (Draf spec: tidak.)
36. 🟡 Tamu yang berhenti di tengah form tidak tercatat sama sekali (draf hanya tersimpan di browser tamu). Diterima?
37. 🟡 Tamu menerima salinan hasil lewat email? (Draf spec: tidak.)
38. 🟡 Tombol bagikan hasil? (Draf spec: tidak.)
39. 🟡 Simpan IP address atau info perangkat untuk mendeteksi spam? (Draf spec: tidak disimpan; IP hanya dipakai sesaat untuk rate limit.)
40. 🟡 Waktu submit disimpan dalam WIB atau UTC?
41. 🟡 Pasang analytics (Google Analytics / Clarity seperti situs induk)? Bila ya, butuh persetujuan cookie.
42. 🟡 Kamar hotel berbagi dibiarkan dulu seperti kendaraan rombongan? (Diasumsikan ya; belum diputuskan eksplisit.)
43. ~~Cakupan bandara luar Indonesia~~ — **selesai**: memakai tab bandara ESG apa adanya, ±9.055 bandara ber-IATA sedunia.

### Tidak ditanyakan ke siapa pun saat ini

- Indikator progres, layar Review, dan padanan angka: riset UX tidak pernah selesai, jadi diambil default (§4.6). Bisa ditinjau setelah rilis.
- Mekanisme rate limit per IP: diputuskan di rencana implementasi.

---

## 11. Batasan yang diketahui

- Kendaraan rombongan dan kamar berbagi bisa terhitung lebih dari sekali.
- Perjalanan kereta jarak jauh tidak tercatat.
- Bandara di luar daftar tidak bisa diisi sama sekali, karena opsi "tidak terdaftar" dihapus.
  Tab `Airport Data` berisi 4.038 baris, hasil filter `scheduled_service`, sehingga **120 dari 241
  bandara Indonesia ber-IATA tidak ada** — termasuk Nabire, yang sebenarnya dilayani penerbangan
  berjadwal. Diputuskan 2026-09-15 untuk tidak ditambah. Tamu dari bandara itu harus memilih bandara
  terdekat yang tersedia, dan jaraknya ikut meleset.
- Karena tidak ada pertanyaan jumlah, kendaraan atau kamar yang dipakai bersama akan terhitung sebanyak orang yang mengisi.
- Rumus AC di tab Did You Know masih memakai 0,08 kW; seharusnya 0,8 kW.
- Faktor kendaraan listrik memakai geografi non-Indonesia sampai ESG memutuskan (§10, butir 9).

---

## 12. Koreksi dokumen proyek (diterapkan saat spec final)

| File | Koreksi |
|---|---|
| `INPUT_SCHEMA.md`, `FLOW.md` | Hapus "+ detour 8%" pada jarak pesawat; haul band bergantung keputusan ESG; kelas kabin tidak dikumpulkan |
| `OPEN_ISSUES.md` | Tambah: pergeseran kolom `Source`; Type `MPV`/`Large car` tanpa faktor; temuan DESNZ 2026 (definisi haul, faktor non-UK, 8%) |
| `CLAUDE.md` | Perbarui tabel status dan bagian "belum pernah dilihat langsung" (kolom A–P sheet transaksi sudah terlihat) |
