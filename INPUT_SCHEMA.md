# Input Schema — Event Carbon Calculator

Field yang harus dikumpulkan dari tamu, per scope.

Aturan yang mengatur semuanya: **kolom `Unit` di rate card menentukan field mana
yang jadi pengali quantity.**

```
Unit = km             -> quantity = jarak x leg x JUMLAH KENDARAAN
Unit = passenger.km   -> quantity = jarak x leg x JUMLAH PENUMPANG
Unit = room-night     -> quantity = JUMLAH KAMAR x JUMLAH MALAM
```

Salah pilih pengali = hasil meleset berkali lipat, tanpa error apa pun.

---

## Field bersama (semua scope)

| Field | Tipe | Wajib | Catatan |
|---|---|---|---|
| `event_id` | text | ya | kalau sheet dipakai untuk >1 event |
| `nama_id` | text | ya | identitas tamu |
| `kategori_tamu` | enum | ya | `Undangan/VIP` \| `Peserta` \| `Panitia Organisasi` |
| `tanggal` | date | tidak | audit trail |

---

## Scope 1 — DARAT

Scope ini **bercabang dua** karena satuan EF-nya berbeda.

### 1a. Kendaraan pribadi (mobil, motor) — Unit `km`

| Field | Tipe | Wajib | Peran |
|---|---|---|---|
| `jenis_kendaraan` | enum | ya | input mentah dari tamu ("Grab EV", "SUV", "HiAce") |
| `bahan_bakar` | enum | ya | `Bensin` \| `Solar` \| `Listrik` \| `Tidak tahu` -> EF key |
| `ukuran` | enum | ya | `Average` \| `MPV` \| `Large` -> EF key |
| `jumlah_kendaraan` | int | ya | **PENGALI QUANTITY** |
| `jumlah_penumpang` | int | tidak | info okupansi saja, TIDAK masuk hitungan |
| `lokasi_asal` | text | ya | alamat, dipakai Maps API |
| `lokasi_tujuan` | text | ya | alamat, dipakai Maps API |
| `pp` | enum | ya | `Sekali jalan` \| `Pulang-pergi` -> leg 1 atau 2 |

Turunan (dihitung, bukan diinput):
- `jarak_km` <- Maps API (lokasi_asal -> lokasi_tujuan)
- `leg` <- dari `pp`

```
quantity = jarak_km x leg x jumlah_kendaraan
```

### 1b. Angkutan umum (bus, MRT/LRT/KRL) — Unit `passenger.km`

Field sama seperti 1a, KECUALI:

| Field | Perubahan |
|---|---|
| `jumlah_kendaraan` | **tidak relevan** — jangan ditanya |
| `jumlah_penumpang` | **jadi PENGALI QUANTITY** |

```
quantity = jarak_km x leg x jumlah_penumpang
```

Alasan: kamu tidak menyewa busnya, kamu beli satu kursi.

---

## Scope 2 — AKOMODASI

**Tidak ada langkah jarak sama sekali.** Maps tidak terlibat. Kolom jarak kosong.

| Field | Tipe | Wajib | Peran |
|---|---|---|---|
| `nama_hotel` | text | ya | audit trail |
| `kota_lokasi` | text | ya | untuk mengecek kecocokan geografi EF |
| `bintang` | enum | ya | `2` \| `3` \| `4` \| `5` -> EF key |
| `jenis_properti` | enum | ya | `NonResort` \| `Resort` -> EF key |
| `jumlah_kamar` | int | ya | **PENGALI QUANTITY** |
| `jumlah_malam` | int | ya | **PENGALI QUANTITY** |
| `sekamar_dengan` | text | kondisional | lihat jebakan di bawah |

```
quantity = jumlah_kamar x jumlah_malam
```

### JEBAKAN: double counting kamar berbagi

Kalau form diisi **per orang** dan 2 tamu sekamar, masing-masing akan mengisi
"1 kamar" -> kamarnya kehitung 2x.

Tiga opsi, pilih satu dan konsisten:

| Opsi | Cara | Trade-off |
|---|---|---|
| A | Form **per kamar** — satu orang mengisi mewakili kamarnya | Paling bersih, tapi perlu koordinasi |
| B | Form per orang + field `sekamar_dengan` + langkah dedup | Fleksibel, butuh langkah pembersihan |
| C | Form per orang, panitia yang assign kamar | Cocok kalau akomodasi diatur panitia |

**Belum diputuskan.** Ini keputusan pertama yang harus diambil untuk scope ini.

---

## Scope 3 — PESAWAT

| Field | Tipe | Wajib | Peran |
|---|---|---|---|
| `bandara_asal` | IATA | ya | `CGK`, `SUB`, `DPS` |
| `bandara_tujuan` | IATA | ya | |
| `transit` | IATA[] | kondisional | lihat jebakan di bawah |
| `jumlah_penumpang` | int | ya | **PENGALI QUANTITY** |
| `pp` | enum | ya | -> leg 1 atau 2 |
| `kelas_kabin` | enum | tidak | dikumpulkan untuk nanti, BELUM dipakai (lihat OPEN_ISSUES) |

Turunan:
- `jarak_gcd` <- haversine dari koordinat bandara (**bukan Maps** — Maps tidak tahu rute udara)
- `jarak_final` <- `jarak_gcd` + koreksi detour ~8% (pesawat tidak terbang lurus)
- `haul_band` <- dari `jarak_final` -> `Short-haul` atau `Long-haul` -> EF key

```
quantity = jarak_final x leg x jumlah_penumpang
```

### Dependensi yang belum ada
Butuh **tabel koordinat bandara** (IATA -> lat/lon). Belum ada di proyek ini.

### JEBAKAN: penerbangan transit

`CGK -> DXB -> LHR` **bukan** sama dengan great-circle `CGK -> LHR`.

Dua alasan:
1. Jarak tempuh riil lebih panjang
2. Segmen pendek punya faktor per-km lebih TINGGI (pesawat paling boros saat
   lepas landas — porsi bahan bakar take-off dibagi jarak yang lebih pendek)

Penerbangan transit **harus dipecah jadi segmen terpisah**, masing-masing
dihitung dan diklasifikasi haul-nya sendiri.

---

## Ringkasan pengali

| Scope | Unit EF | Pengali | Jarak dari |
|---|---|---|---|
| Mobil / motor pribadi | `km` | jumlah kendaraan | Maps API |
| Bus / MRT / LRT / KRL | `passenger.km` | jumlah penumpang | Maps API |
| Hotel | `room-night` | kamar x malam | — (tidak ada) |
| Pesawat | `passenger.km` | jumlah penumpang | haversine + 8% |

Mobil dan hotel = **berbasis wadah** (sewa kendaraan/kamar, isi 1 atau 6 orang sama).
Angkutan umum dan pesawat = **berbasis orang** (beli kursi, bukan sewa armada).
