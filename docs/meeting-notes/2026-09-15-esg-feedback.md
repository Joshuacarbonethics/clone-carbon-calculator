# Masukan tim ESG — 2026-09-15

Catatan mentah dari meeting, plus cara saya membacanya. **Belum dikonfirmasi user.**
Setelah dikonfirmasi, isinya dipindahkan ke spec (`2026-09-14-event-carbon-calculator-web-app-design.md`).

## Catatan mentah (kata-kata asli)

- update setelah mengisi form
- dont know ganti unknown
- how did you travel tambahin mini bus/jaklingko
- mrt nanti dlu
- semua harus ada unknown kecuali kereta
- how many vehicle gausa
- untuk to pilihan pertama venue (untuk acara)
- one way dan round trip dihilangkan aja, di introduction kasih we assume round trip travel
- flight cgk diatas di to
- my airport isnt listed hilangkan aja
- default direct, optional transit
- great circle hapus
- sub→cgk→hlp, km total aja
- how many passenger hilangkan semua
- economy business class flight
- di akomodasi city tetap, hotel name hapus aja
- tambahin fun fact di akhir kalau ada, did you know bla bla
- hilangi how we calculated this
- dan kasih cta di akhir
- formula dan list airport tunggu esg
- domestic/international di flight: **tidak jadi** (perhitungannya beda lagi)
- tambahan kereta paling mrt–mrt atau krl–krl dulu
- button jangan full width
- errornya kasih di fieldnya
- buttonnya kasih fix aja

## Dampak ke keputusan yang sudah ada

| Keputusan lama | Jadi |
|---|---|
| Pertanyaan jumlah kendaraan / jumlah penumpang (aturan pengali `CLAUDE.md`) | Dihapus semua. Satu submission = 1 kendaraan / 1 penumpang |
| One way / Return per perjalanan | Dihapus. Selalu pulang-pergi (leg = 2), diberitahu di intro |
| Opsi "My airport isn't listed" + kolom `perlu_dicek` untuk bandara | Dihapus |
| Layar hasil menampilkan rincian rumus | Dihapus, diganti fun fact + CTA |
| Kelas kabin tidak ditanya | Ditanya: Economy / Business |
| MRT/LRT/KRL sebagai satu opsi | Ditunda; nanti per sistem (MRT–MRT, KRL–KRL) |
| Nama hotel disimpan | Dihapus; kota tetap |
| Sumber daftar bandara: JSON statis dari OurAirports | Sudah ada sheet bandara milik ESG (kolom IATA, Airport, City, Country, Lat, Lon, Airport Type, Data Updated, Source) |

## Rumus jarak pesawat (dari sheet kak Divine)

Haversine, R = 6371 km, **tanpa uplift 8%** — konsisten dengan D13.

```
tanpa transit : jarak = haversine(origin, destination)
dengan transit: jarak = haversine(origin, transit) + haversine(transit, destination)
tampilan      : total km saja
```

Kolom sheet: P/Q = origin lat/lon, T/U = transit lat/lon, AA/AB = destination lat/lon.
Haul band ditentukan dari jarak per segmen (contoh: 1.338 km → "Short Haul").

## Aturan hitung (dikonfirmasi user 2026-09-15)

- **Semua perjalanan dihitung pulang-pergi.** Jarak satu arah dikali 2.
- **Darat:** `emisi = km × 2 × EF` (kolom F, tCO2e/unit). Tidak ada pengali jumlah kendaraan.
- **Angkutan umum (`passenger.km`):** `emisi = 1 × km × 2 × EF`. Satu submission = satu orang, karena tiap tamu mengisi sendiri.
- **Pesawat:** jarak per segmen (haul band per segmen), lalu `emisi = Σ(km segmen) × 2 × EF(haul, kelas kabin)`. Tamu hanya melihat total km.

## Rate card diperbarui 2026-09-15

Baris `Flights / Average passenger` diganti menjadi empat baris berkelas:

| Type | Class | EF (tCO2e/passenger.km) |
|---|---|---|
| Short-haul, to/from UK | Economy | 1.26E-04 |
| Short-haul, to/from UK | Business | 1.89E-04 |
| Long-haul, to/from UK | Economy | 1.17E-04 |
| Long-haul, to/from UK | Business | 3.39E-04 |

Belum ada: baris `Unknown` untuk motor/bus/minibus, baris Minibus/Jaklingko.

## Status pertanyaan (diperbarui 2026-09-15)

| # | Pertanyaan | Status |
|---|---|---|
| 1 | Mekanisme "update setelah mengisi form" | **Ditunda** |
| 2 | Minibus & Jaklingko per kendaraan atau per penumpang | **Per penumpang** (`passenger.km`), otomatis 1 orang. Baris faktornya belum ada |
| 3 | Venue sebagai pilihan pertama di "To" | **Ditunda** — data event tetap tidak dibutuhkan |
| 4 | CTA di akhir mengarah ke mana | **Belum dijawab** |
| 5 | Fun fact | **Ditunda** |
| 6 | Ambang haul band | **≤ 3.700 km = short-haul, > 3.700 km = long-haul.** Untuk transit dinilai **per segmen**: origin→via bisa SH, via→destination bisa LH |
| 7 | Baris rate card yang belum ada | lihat daftar di bawah |

Karena no. 1, 3, dan 5 ditunda: tidak ada fitur update setelah submit, tidak ada venue di dropdown, dan tidak ada fun fact di layar hasil. Kebutuhan data event tetap nol.

## Belum ada di rate card (screenshot 2026-09-15, 18 baris)

- `Unknown` untuk **motor** — baru ada `electricity` dan `petrol`.
- **Minibus / Jaklingko** — belum ada barisnya sama sekali, padahal sudah diputuskan masuk sebagai `passenger.km`.
- Perlu dipastikan: apakah **`Average Bus` sudah berperan sebagai "Unknown"** untuk bus. Kalau ya, bus tidak perlu baris tambahan.
- Hotel **`Resort`** — masih terbuka dari daftar lama (no. 17).
- Kolom `Source` yang bergeser (no. 18) **tidak terlihat** di screenshot ini, jadi belum bisa dipastikan sudah diperbaiki.

Kereta dikecualikan dari aturan "semua harus ada Unknown".

## Invariant baris pesawat baru

Keempat baris lolos: `F = G + H + I` (deviasi < 0,4%) dan `J = F × 1000`.

## Hasil validator terhadap isi sheet lengkap (2026-09-15)

18 baris, 20 kolom. **Ditolak**, karena 3 baris bermasalah. Sisanya bersih.

| Cek | Hasil |
|---|---|
| Key unik (5 kolom) | OK, tidak ada duplikat |
| Unit dikenal | OK |
| `F = G + H + I` | OK semua (deviasi ≤ 0,34%); baris hotel dilewati karena komponen kosong |
| `J = K + L + M` | OK semua (deviasi ≤ 0,20%) |
| `J = F × 1000` | OK semua |
| Metadata terisi | **FAIL di 3 baris**: Diesel, Unknown, Battery Electric Vehicle — `Source Dataset Category` kosong |
| Konsistensi Source | **FAIL**: nilai `UK Government GHG Conversion Factors for Company Reporting` muncul di kolom `Source` dan `Source Dataset` sekaligus |

Perbaikan untuk 3 baris mobil (Diesel, Unknown, BEV) — geser satu kolom ke kanan:

| Kolom | Sekarang | Seharusnya |
|---|---|---|
| `Source` | UK Government GHG Conversion Factors for Company Reporting | UK Government (BEIS, DEFRA, DESNZ) |
| `Source Dataset` | Business travel- land | UK Government GHG Conversion Factors for Company Reporting |
| `Source Dataset Category` | (kosong) | Business travel - land |

Catatan: setelah digeser, `Business travel- land` (tanpa spasi sebelum tanda hubung) akan pindah ke kolom Category
dan menjadi tidak konsisten dengan baris Petrol yang menulis `Business travel - land`. Samakan sekalian.

## Kolom sumber pilihan form berbeda-beda per Activity

Bukti konkret bahwa pertanyaan no. 19 (kolom `Form Mode` / `Form Label`) perlu dijawab:

| Activity | Pilihan moda diambil dari | Pilihan kedua diambil dari |
|---|---|---|
| Cars (by size) | Activity | `Factor Category` (Petrol/Diesel/Unknown/BEV) |
| Travel > Light Passenger Vehicle | `Class / Size` (prefix "Motorcycle:") | `Class / Size` (sufiks "electricity"/"petrol") |
| Travel > Public Transport, Factor Category = Bus | `Factor Category` | `Class / Size` (Average/Electric Bus) |
| Travel > Public Transport, Factor Category = Rail | `Factor Category` | `Class / Size` |
| Accommodation | Activity | `Class / Size` (2-5 Stars) |
| Flights | Activity | `Class / Size` (Economy/Business) + haul dari `Type` |

Tidak ada satu aturan yang berlaku untuk semua. Tanpa kolom label eksplisit, pemetaannya harus ditulis di kode.

## Keputusan tambahan 2026-09-15 (sore)

- **Jaklingko / minibus** dipetakan ke baris `Metropolitan Average` dan `Metropolitan Electric`
  (`Factor Category = Rail`, `passenger.km`). Catatan: baris itu kereta perkotaan NZ, sekitar 5,4x lebih rendah
  dari `Average Bus`. Sudah disampaikan ke user, tetap dipakai.
- **`Unknown` tidak diblokir.** Kalau rate card belum punya barisnya, `Unknown` memakai baris
  *petrol* atau *average* moda itu sebagai fallback:

| Moda | Pilihan Unknown memakai baris |
|---|---|
| Car | `Unknown` (baris asli ada) |
| Motorcycle | `Motorcycle: Average, petrol` |
| Bus | `Average Bus` |
| Minibus / Jaklingko | `Metropolitan Average` |

  Pilihan tamu (`Unknown`) dan `ef_key` yang benar-benar dipakai sama-sama disimpan, jadi jejak auditnya tetap ada.
  Kalau nanti ESG menambah baris `Unknown` asli, fallback-nya tinggal dilepas.

## Rate card versi 2026-09-15 sore (spreadsheet baru)

Spreadsheet pindah ke `1hq_qGBs4N5S9VbKpGscMwiL0fRxup4HGZ6WcFdw4oKE`. Isi tabel form:

| Activity | Unit | Factor Category | EF (tCO2e/unit) |
|---|---|---|---|
| Car | km | Petrol / Diesel / Electricity / Unknown | 1.62E-04 / 1.73E-04 / 2.95E-05 / 1.66E-04 |
| Motorcycle | km | Petrol / Electricity / Unknown | 7.91E-05 / 5.65E-06 / 7.91E-05 |
| Bus | passenger.km | Diesel / Electricity / Unknown | 1.45E-04 / 1.76E-05 / 1.45E-04 |
| **Mini Bus (Angkot/Jaklingko)** | passenger.km | NO CHOICE | **1.23E-04** |
| LRT / MRT / KRL | passenger.km | NO CHOICE | 2.04E-05 |
| Flight | passenger.km | Short/Long haul x Economy/Business | 1.26E-04 / 1.89E-04 / 1.17E-04 / 3.39E-04 |
| Hotel | room-night | 2-5 star | 2.85E-02 / 4.31E-02 / 5.54E-02 / 7.04E-02 |

- Mini Bus kini punya faktor sendiri (1,23E-04), bukan lagi dipetakan ke baris `Metropolitan`.
  Nilainya dekat dengan bus (1,45E-04), bukan kereta (2,70E-05) — lebih masuk akal untuk kendaraan jalan raya.
- Baris `LRT / MRT / KRL` **ada di rate card tetapi belum ditampilkan di form**, sesuai keputusan "MRT nanti dulu".

## Aturan pulang-pergi: yang dikali 2 dan yang tidak

`distance` di sheet perhitungan **sudah pulang-pergi**. Kalkulator mengambil jarak sekali jalan
dari Maps/Haversine lalu mengalikannya 2, jadi hasil akhirnya sama.

| Komponen | Dikali 2? |
|---|---|
| Mobil, motor, bus, mini bus | ya |
| Pesawat (tiap segmen) | ya |
| **Hotel** | **tidak** — `jumlah kamar x jumlah malam x EF`. Malam bukan perjalanan |

### Jebakan: haul band dinilai dari jarak SEKALI JALAN

Klasifikasi `<= 3.700 km` dipakai pada jarak **sekali jalan per segmen**, bukan pada jarak pulang-pergi.

```
CGK -> HKG  sekali jalan  3.259 km -> Short haul  (1,26E-04)  -> 0,8213 tCO2e
            pulang-pergi  6.518 km -> Long haul   (1,17E-04)  -> 0,7626 tCO2e   SALAH, meleset 7,1%
```

Kalau haul dinilai dari jarak pulang-pergi, setiap penerbangan sekali jalan antara 1.850 dan 3.700 km
akan salah band. Implementasi kalkulator sudah benar: `haul(d)` memakai `d` sekali jalan, baru dikali 2.

## Temuan fun fact (dicatat, tidak menghambat)

| Baris | Catatan di sheet | Rumus di sheet | Yang benar |
|---|---|---|---|
| Lampu LED | 0,1 kW | 0,01 kW | rumus (teksnya "10-watt LED") |
| Laptop | 0,5 kW | 0,05 kW | rumus (laptop ~50 W) |
| **AC** | 0,8 kW | **0,08 kW** | **catatan**. Rumus salah, hasilnya 10x kebanyakan |

Untuk jejak 250 kg: rumus sekarang memberi 489 malam AC, seharusnya 49 malam.
Mockup sudah memakai 0,8 kW. **Perlu diperbaiki di spreadsheet sebelum rilis.**

## CTA sementara

Mengarah ke `https://carbonethics.co`, akan diganti kemudian.
Dua varian dari sheet (beli carbon credit dalam tCO2e dibulatkan ke atas, atau mangrove/BCP dalam kg)
belum dipilih.

## Hasil health check endpoint (2026-09-15, versi 2026-09-15.8)

| Tab | Baris | Kolom | Catatan |
|---|---|---|---|
| `EF` | 20 | 20 | rate card lengkap, header terdeteksi di baris 1 |
| `Airport Data` | 4.038 | 10 | lebih sedikit dari 9.055 bandara ber-IATA di OurAirports |
| `Submissions` | 0 | 12 | header benar |
| `Details` | 0 | 42 | **kolom A kosong**, seharusnya `submission_id` |

### 1. Provenance ternyata sudah ada (kabar baik)

Tab `EF` bukan tabel empat kolom, melainkan rate card 20 kolom penuh. Kolom `Class / Size` yang lama
diganti menjadi label form (`Car`, `Motorcycle`, `Flight, Short haul (max 3700 km)`, dst),
dan `Factor Category` juga ditulis ulang agar ramah form (`2-star`, `Economy class`).
Kolom `Scope`, `Dataset Year`, `Geography`, `Source`, `Source Dataset`, `Source Dataset Category`, `Notes`
tetap ada di kolom N-T. **Permintaan menambah kolom provenance jadi tidak perlu.**

### 2. Dua kolom bernama sama

Kolom A dan kolom C sama-sama berjudul `Activity`. Pembacaan berbasis nama header jadi ambigu.
Usul: ganti nama kolom C menjadi `Form Activity` (atau nama lain yang unik).

### 3. Filter bandara memotong 120 bandara Indonesia

4.038 baris paling mendekati filter `scheduled_service = yes` (4.133 di data asli).
Flag itu tidak andal: NBX Nabire, PPJ, Enggano, Weda, Singkawang tercatat tidak berjadwal padahal dilayani.
Karena opsi "bandara tidak terdaftar" sudah dihapus dari form, tamu dari bandara itu tidak bisa mengisi.
Usul: masukkan **semua 241 bandara Indonesia ber-IATA** tanpa melihat flag tersebut; filter internasional biarkan.

### 4. `Details` kolom A kosong

Header `submission_id` hilang dari sel A1. Ini memutus pengecekan duplikat dan penyelarasan kolom saat menulis.
