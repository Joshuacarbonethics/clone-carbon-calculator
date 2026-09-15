# Open Issues

Temuan yang belum dibereskan. Diurutkan per dampak.

---

## A. Kualitas rate card — geografi tidak cocok

Kolom `Geography` di tabel EF terpetakan begini:

```
Baris  1-4    Mobil (Petrol/Diesel/Unknown/BEV)  -> United Kingdom
Baris  5-10   Motor, Bus, Metropolitan Rail       -> New Zealand
Baris 11-12   Pesawat (short/long haul)           -> United Kingdom
Baris 13-16   Hotel 2*/3*/4*/5*  -> Guangdong, Jakarta, Jakarta, Malaysia
```

### Heuristik yang menentukan tingkat keparahan

```
sumber energi = listrik          -> geografi KRITIS (grid carbon intensity beda ~10x)
sumber energi = bahan bakar cair -> geografi MINOR  (kimia pembakaran universal)
unit = passenger.km              -> asumsi okupansi ikut terpanggang ke dalam faktor
```

### Triase

| Baris | Geografi | Status | Perkiraan deviasi |
|---|---|---|---|
| Hotel 3* | Jakarta | OK | — |
| Hotel 4* | Jakarta | OK | — |
| Pesawat short/long | UK | Aman | definisi haul band perlu diputuskan |
| Mobil Petrol/Diesel/Unknown | UK | Proxy OK | ~20% |
| Motor bensin | NZ | Proxy OK | ~20% |
| Bus (Average) | NZ | Catat | grid & okupansi tarik-menarik |
| Metropolitan Average | NZ | Catat | idem |
| Hotel 2* | Guangdong | **Confounded** | tidak sebanding |
| Hotel 5* | Malaysia | **Confounded** | tidak sebanding |
| **Mobil BEV** | UK | **KRITIS** | **~4x understated** |
| **Motor listrik** | NZ | **KRITIS** | **~8x understated** |
| **Electric Bus** | NZ | **KRITIS** | **~8x understated** |
| **Metropolitan Electric** | NZ | **KRITIS** | **~8x understated** |

`Metropolitan Electric` = MRT Jakarta / LRT / KRL.

Grid NZ ~80-85% terbarukan (hidro + geotermal) — proxy terburuk yang mungkin
dipilih untuk grid Indonesia yang didominasi batu bara.

### Kenapa hotel "confounded"

Bintang dan geografi bervariasi bersamaan, jadi membandingkan 2* vs 5* bukan
mengukur efek bintang — tercampur efek "Guangdong vs Malaysia", dan tidak bisa
dipisahkan. Analogi: benchmark yang tiap konfigurasinya jalan di mesin berbeda.

Kabar baik: 3* dan 4* sudah Jakarta. Perbaikannya sempit — cari angka Jakarta
untuk 2* dan 5*.

### Cara memperbaiki baris listrik (deterministik)

```
EF_listrik = energy_intensity (kWh/km) x grid_EF (kgCO2e/kWh)
```

`energy_intensity` adalah properti kendaraan (mirip lintas negara). Yang beda
cuma grid. Jadi bisa di-rescale:

```
EF_Indonesia = EF_sumber x (grid_EF_Indonesia / grid_EF_sumber)
```

Angka grid EF harus dari sumber resmi:

- Indonesia — KESDM / Ditjen Ketenagalistrikan (per sistem: Jamali, Sumatera, dst)
- UK — DEFRA/BEIS
- NZ — Ministry for the Environment

Rasio 4x dan 8x di tabel triase adalah **perkiraan orde** untuk menunjukkan skala
masalah, bukan angka untuk dipakai di laporan.

### Saran struktur: kolom tier kualitas data

```
A  geografi tepat (Jakarta / Indonesia)
B  proxy diterima (berbasis bahan bakar, negara lain)
C  proxy bermasalah (berbasis listrik, negara lain) -> wajib disesuaikan
D  sudah disesuaikan dari tier C (metode dicatat di Notes)
```

Bisa difilter (`tier = C` -> daftar kerjaan), dan menjawab pertanyaan verifikator
langsung dari tabel, bukan dari ingatan orang.

---

## B. Risiko kolom satuan ganda

Rate card menyimpan nilai yang sama dua kali: kolom F (`tCO2e`) dan kolom J (`kg CO2e`).

```
header kolom Emission di sheet transaksi: "Emission (tCO2e)"   <- kontraknya TON

VLOOKUP nunjuk ke kolom F (ton)  -> benar
VLOOKUP nunjuk ke kolom J (kg)   -> 1000x kebesaran, TANPA error
```

Saat ini sudah benar (nilai skala `0.00002896`). Tapi kolom F dan J bersebelahan
dan cuma dibedakan header.

Mitigasi: pakai named range atau `INDEX/MATCH` dengan header, jangan index numerik.

```
HINDARI  VLOOKUP(key, EF!A:T, 6, FALSE)      <- "6" gampang bergeser
PAKAI    INDEX(EF_Factor_tCO2e, MATCH(...))  <- terikat nama, bukan posisi
```

---

## C. Keputusan yang belum diambil

| Topik | Pertanyaan | Blocker untuk |
|---|---|---|
| Hotel — dedup | Form per-orang atau per-kamar? | Scope akomodasi |
| Pesawat — haul band | Penerbangan domestik ID (CGK-DPS ~980 km) masuk band mana? | Scope pesawat |
| Pesawat — kelas kabin | Rate card cuma punya `Average passenger`. Business dihitung sama dengan economy, riilnya 2-3x. Data event banyak "Undangan / VIP". | Akurasi |
| Pesawat — koordinat bandara | Tabel IATA -> lat/lon belum ada | Scope pesawat |
| RF | Rate card sudah pakai `With RF`. Harus di-disclose eksplisit di laporan — selisihnya ~2x pada komponen penerbangan. | Laporan |

---

## D. Bug di `C:/Project/ClaudeTest/esg_carbon_calculator/appscript.js`

Script lama. Hanya mengisi satu langkah: `enrich` untuk baris mobil (Maps API -> km).
Tidak menghitung emisi sama sekali (grep `emis|factor|co2|carbon` -> 0 hasil).

### Fatal

| Lokasi | Isu |
|---|---|
| `:30`, `:41`, `:95` | `removeAll()` dipanggil tanpa argumen. Signature-nya `removeAll(keys)` — wajib array. Semua fungsi clear cache selalu masuk `catch`. **Tidak pernah menghapus apa pun.** |
| `:134`, `:169`, `:204`, `:235`, `:296` | `DISTANCE` / `LATLONG` / `COUNTRY` tidak pernah didefinisikan (sisa kode labnol). Blok `if (x.map)` -> ReferenceError kalau argumennya range. Saran: hapus blok itu. |
| `:87`, `:110` | Template literal di dalam kutip ganda -> jadi teks literal. Ganti ke backtick. |
| `:61-118` | Custom function tidak boleh panggil `ScriptApp` (butuh otorisasi). Fungsi setup/stop trigger tidak bisa dipanggil dari sel. Pindahkan ke custom menu `onOpen()`. |

### Salah diam-diam (tidak error, hasilnya keliru)

| Lokasi | Isu |
|---|---|
| `:13-18` | `md5()` menghitung `code` (lowercase + strip spasi) lalu **tidak memakainya** — digest pakai `key` mentah. Cache hit rate anjlok. |
| `:415-416` | Stasiun tak dikenal -> `distances[end]` = `undefined`, bukan `Infinity` -> return sel kosong. Di `SUM()` dianggap 0, perjalanan hilang tanpa jejak. |
| `:375` | `parseFloat` -> `NaN` untuk `"12,5"` (koma desimal, umum di locale ID). `NaN < Infinity` = false -> edge dibuang diam-diam. |
| `:373-374` | Tidak ada `.trim()` — `"MANGGARAI "` != `"MANGGARAI"`. |
| `:385-386` | `.toUpperCase()` pada input numerik -> TypeError. Bungkus `String()`. |
| `:264-269` | `if (!latitude)` menolak lat/lng = 0. Khatulistiwa lewat Indonesia. |
| `:274-278` | `setCache(key, undefined)` kalau reverse geocode kosong -> `put()` error. |

### Desain

| Isu |
|---|
| TTL cache 60 detik + trigger hapus tiap menit = sia-sia. Salah sasaran — yang menahan hasil adalah **cache formula internal Sheets**, bukan CacheService. Sheets hanya recalculate kalau argumen berubah. |
| Naikkan TTL ke 21600 (6 jam, maks). Hasil geocoding tidak pernah berubah. Kuota Maps terbatas (~1.000/hari akun konsumen). |
| Untuk force refresh: tambah parameter opsional `refresh` yang masuk cache key. Ubah satu sel -> Sheets recalculate DAN cache key berubah. |
| Hapus ~90 baris cache-management yang tidak berfungsi. Matikan trigger `autoClearCache` lewat editor (manual, karena `STOP_AUTO_CLEAR_CACHE` juga tidak bisa dipanggil dari sel). |
| 4 fungsi Dijkstra identik (218 baris), hanya beda nama sheet. Setiap bug ada 4x. |
| `getDataRange().getValues()` tiap pemanggilan — graph dibangun ulang per baris. Penyebab umum timeout 30 detik. |
| `distance.text` mengembalikan string `"12.3 km"`, satuan tergantung locale (bisa mil -> meleset 1.6x tanpa error). Pakai `distance.value` (selalu meter, selalu angka). |
| Tag JSDoc ditulis `@customFunction`; Apps Script mengenali `@customfunction` (huruf kecil). |

---

## E. Catatan: `C:/Project/ClaudeTest/esg_ef/` adalah sistem yang berbeda

| | `carbon_calculator/` (ini) | `esg_ef/` |
|---|---|---|
| Metode | Activity-based (jarak, malam, penumpang) | EXIOBASE MRIO, spend-based (M = S x L) |
| Satuan input | km, room-night, passenger.km | M.EUR |
| Cakupan | Event travel + akomodasi | Supply chain, 49 negara x 200 sektor |

`esg_ef/` punya sektor `Hotel and restaurant` dan `Air transport services (62)`,
tapi satuannya **M.EUR** — faktor spend-based, bukan activity-based.
**Tidak bisa dipakai di sini**, dan mencampur keduanya menimbulkan double counting.
