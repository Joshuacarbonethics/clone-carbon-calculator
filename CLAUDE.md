# Event Carbon Calculator

Kalkulator jejak karbon untuk event: transportasi darat, akomodasi, penerbangan.
Implementasinya Google Sheets + Apps Script.

**Bahasa: balas dalam Bahasa Indonesia.** User berlatar tech (bukan praktisi ESG) —
jelaskan domain karbon pakai analogi engineering, bukan jargon ESG.

---

## Baca dulu

| File | Isi |
|---|---|
| `FLOW.md` | Cara kerja sistem. Model mental, pipeline, struktur rate card. **Mulai dari sini.** |
| `INPUT_SCHEMA.md` | Field yang dikumpulkan dari tamu, per scope. |
| `OPEN_ISSUES.md` | Temuan yang belum dibereskan, plus bug di script lama. |

---

## Satu aturan yang mengatur semuanya

Kolom `Unit` di rate card menentukan field mana yang jadi pengali quantity:

```
Unit = km             -> quantity = jarak x leg x JUMLAH KENDARAAN
Unit = passenger.km   -> quantity = jarak x leg x JUMLAH PENUMPANG
Unit = room-night     -> quantity = JUMLAH KAMAR x JUMLAH MALAM
```

Salah pilih pengali = hasil meleset berkali lipat, tanpa error apa pun.
Ini sumber bug paling sering di domain ini.

---

## Status

| Scope | Status |
|---|---|
| Darat — mobil & motor | Pipeline lengkap di sheet. Ada bug, lihat `OPEN_ISSUES.md` bagian D. |
| Darat — angkutan umum | Rate card ada. Skema input belum. |
| Akomodasi | Rate card ada (geografi campur). Skema input belum. |
| Pesawat | Rate card ada. Skema input belum. Tabel koordinat bandara belum ada. |
| Kereta jarak jauh | **Dihapus dari scope.** MRT/LRT/KRL tetap ada sebagai angkutan umum. |

Rate card (tabel Emission Factor) sudah ada di spreadsheet dengan 20 kolom,
termasuk metadata provenance (`Scope`, `Dataset Year`, `Geography`, `Source`).

---

## Yang belum pernah dilihat langsung

Spreadsheet-nya belum pernah diakses — semua analisis sejauh ini dari screenshot
dan header yang di-paste user. Yang belum terverifikasi:

- Formula asli kolom `Emission` di sheet transaksi
- Formula lookup kolom `Emission Factor` (VLOOKUP ke mana, index berapa)
- Struktur sheet rate card secara utuh
- Apakah kolom jarak diisi formula Apps Script atau manual
  (nilainya numerik murni, padahal script mengembalikan string `"12.3 km"`)

Kalau butuh kepastian, minta user share sheet-nya atau paste formula spesifik.
Jangan mengarang isi formula.

---

## Batas

- **Jangan mengarang angka faktor emisi.** Setiap EF harus punya sumber, tahun,
  dan geografi yang bisa disitasi. Ini dipakai untuk pelaporan yang diaudit.
- Rasio deviasi di `OPEN_ISSUES.md` (4x, 8x) adalah perkiraan orde untuk
  menunjukkan skala masalah — bukan angka untuk masuk laporan.
- `C:/Project/ClaudeTest/esg_ef/` adalah sistem berbeda (spend-based EXIOBASE).
  Jangan campur faktornya ke sini — double counting.

---

## Kode

Script lama ada di `C:/Project/ClaudeTest/esg_carbon_calculator/appscript.js` —
proyek terpisah, di luar folder ini. Isinya Google Maps helper + Dijkstra jarak
rel. Fungsi Dijkstra sudah tidak terpakai setelah kereta jarak jauh keluar dari scope.

Folder `carbon_calculator/` ini sementara hanya berisi dokumentasi. Belum ada
kode. Kalau script itu perlu dibawa ke sini, tanyakan user dulu — memindahkannya
mengubah proyek lain.
