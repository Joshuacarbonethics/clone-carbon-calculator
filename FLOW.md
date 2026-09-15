# Cara Kerja — Event Carbon Calculator

## Model mental: ini sistem billing

Struktur datanya identik dengan invoice cloud:

| AWS | Kalkulator karbon |
|---|---|
| Usage — 500 GB-month | Activity data — 150 km |
| Rate card — $0.023 per GB-month | Emission Factor — 0.00017 tCO2e per vehicle-km |
| Cost = usage x rate | Emission = activity x EF |
| Invoice: total + breakdown per service | Laporan: total + breakdown per kategori |
| Region pricing (us-east-1 != ap-southeast-1) | EF per negara (Indonesia != UK) |

`Emission = Activity x Emission Factor` adalah `Cost = Usage x Rate`.

### Kenapa tidak bisa dijumlahkan langsung

```
Mobil    : 150 km
Hotel    : 3 room-nights
Pesawat  : 2000 passenger-km
```

Satuannya beda — tidak bisa dijumlah, sama seperti GB-month + instance-hours.
Konversi masing-masing ke **tCO2e** dulu (itu "USD"-nya), baru ditotal.

**Itulah kenapa ada tiga flow terpisah.**

---

## Pipeline

```
  raw rows                  <- form isian tamu
      |
      v
  normalize                 <- "Grab EV" -> type=EV, size=average
      |
      v
  enrich                    <- isi quantity yang hilang
      |                        mobil   : Maps API -> km
      |                        pesawat : haversine -> km
      |                        hotel   : tidak perlu
      v
  JOIN rate_card            <- lookup EF pakai composite key 5 kolom
      |
      v
  compute                   <- quantity x rate
      |
      v
  GROUP BY                  <- total + breakdown
```

---

## Tiga flow

```
   DARAT                 AKOMODASI            PESAWAT
     |                       |                    |
     v                       v                    v
  Maps API             (tanpa jarak)        Great-circle
  jarak jalan                |               + detour 8%
     |                       |                    |
     v                       v                    v
  EF per                EF per              EF per
  kendaraan-km          kamar-malam         penumpang-km
  [ukuran+bahan bakar]  [bintang+jenis]     [haul+kelas]
     |                       |                    |
     v                       v                    v
  x jumlah              x kamar             x jumlah
    KENDARAAN             x malam             PENUMPANG
     |                       |                    |
     +-----------------------+--------------------+
                             v
                    +------------------+
                    |  Emisi (tCO2e)   |  <- satuan sama,
                    |  per baris       |     baru bisa dijumlah
                    +--------+---------+
                             v
                   TOTAL + breakdown
```

Titik temunya cuma satu: **tCO2e**. Sebelum itu, ketiganya jalan sendiri-sendiri
dengan satuan dan pengali berbeda.

---

## Rate card (tabel Emission Factor)

Lookup table, composite primary key 5 kolom:

```sql
PRIMARY KEY (activity, type, class_size, unit, factor_category) -> factor
```

Bentuknya seperti SKU AWS:

```
AmazonEC2 / Compute Instance / m5.large / Hrs  / Linux On-Demand -> $0.096
Activity  / Type             / Class    / Unit / Factor Category -> EF
```

20 kolom di tabel itu sebenarnya 4 blok:

```
KEY        (1-5)    Activity, Type, Class/Size, Unit, Factor Category
VALUE ton  (6-9)    Total + CO2 + CH4 + N2O   dalam tCO2e
VALUE kg   (10-13)  Total + CO2 + CH4 + N2O   dalam kgCO2e   <- duplikat
METADATA   (14-19)  Scope, Dataset Year, Geography, Source, Source Dataset, Category
NOTES      (20)
```

Yang benar-benar "data" cuma **satu nilai per baris**. Sisanya nilai yang sama
disajikan ulang (ton/kg, total/per-gas) plus metadata.

### Kenapa ada kolom CH4 dan N2O

Bakar bahan bakar tidak cuma hasilkan CO2. Daya panas tiap gas berbeda:
CO2 = 1x, CH4 ~ 28x, N2O ~ 265x. Pengali itu namanya **GWP** — fungsinya seperti
kurs valuta. Ketiga kolom **sudah dikonversi** ke CO2e, jadi boleh dijumlah.

Untuk transport, CO2 mendominasi ~95-99%.

### Invariant yang bisa ditest

```
INVARIANT 1:  F = G + H + I      total ton = jumlah komponen ton
INVARIANT 2:  J = K + L + M      total kg  = jumlah komponen kg
INVARIANT 3:  J = F x 1000       kg = ton x 1000
```

Pakai epsilon, bukan `=`, karena floating point.

---

## Angka mana yang masuk ke flow

Cuma **satu**: faktor emisi dari rate card.

| Angka | Peran | Masuk flow? |
|---|---|---|
| Faktor emisi | dikali quantity | **YA — satu-satunya** |
| Grid EF (0.85 / 0.21 / 0.11) | menilai kecocokan faktor untuk Indonesia | tidak |
| GWP (28, 265) | sudah dipakai pembuat tabel | tidak, sudah nempel |
| ton <-> kg (x1000) | penyajian | bukan perhitungan |

Dua pekerjaan yang berbeda dan sering tertukar:

- **Menghitung** — tiap ada data baru. `quantity x faktor`. Satu angka.
- **Menilai rate card** — sekali saat setup. "Faktor UK ini layak dipakai di ID?"
  Pakai grid EF, rasio, perbandingan negara. **Bukan bagian dari flow.**

Analogi: menjalankan aplikasi (baca config, ambil satu nilai) vs code review
terhadap config file-nya (pakai benchmark dan perbandingan — tapi aplikasinya
tidak pernah melihat angka-angka itu).

---

## Kamus jargon

| Istilah ESG | Artinya |
|---|---|
| Emission Factor (EF) | Rate. Konstanta di rate card. |
| Activity data | Quantity. Usage. |
| tCO2e | Satuan output. "USD"-nya. `t` = ton. |
| CO2e — kenapa "e" | *equivalent*. Semua gas dikonversi ke setara CO2 pakai GWP. |
| Scope 1 / 2 / 3 | Tag kategori. 1 = bakar sendiri, 2 = listrik dibeli, 3 = sisanya. **Event travel selalu Scope 3.** |
| room-night, passenger-km | Composite unit, seperti `GB-month` atau `instance-hour`. |
| GHG Protocol | Spec. Standarnya. |
| DEFRA | Vendor rate card — pemerintah UK, terbit tahunan. |
