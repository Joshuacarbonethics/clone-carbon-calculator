# Apps Script yang sudah ada — snapshot baca-saja

Ditarik dengan `clasp clone` pada 2026-09-15 dari script ID
`1bInE9owZdQjQqhdRjH1YMzBpzvFdbqJfoxYsssA3XmKgUGgCkOD-WWcP`.

`.clasp.json` sengaja **tidak disertakan** supaya folder ini tidak bisa di-`clasp push`
tanpa sengaja. Ini arsip, bukan tempat kerja.

## Isinya

581 baris, dua kelompok:

1. Helper Google Maps sebagai custom function spreadsheet (`GOOGLEMAPS_DISTANCE`,
   `GOOGLEMAPS_DURATION`, `GOOGLEMAPS_LATLONG`, `GOOGLEMAPS_ADDRESS`,
   `GOOGLEMAPS_REVERSEGEOCODE`, `GOOGLEMAPS_COUNTRY`, `GOOGLEMAPS_DIRECTIONS`),
   berasal dari labnol.org.
2. Empat fungsi jarak rel berbasis Dijkstra: `getMRTShortestDistance`,
   `getKRLShortestDistance`, `getLRTShortestDistance`, `getTrainShortestDistance`.

Tidak ada `doGet` maupun `doPost`. Project ini belum pernah dipakai sebagai web app.

## Kenapa penting

Fungsi `GOOGLEMAPS_*` kemungkinan dipakai langsung sebagai formula di sel spreadsheet.
Menimpa `Code.js` berarti mematikan formula yang sedang hidup.

## Bug yang terkonfirmasi (sesuai OPEN_ISSUES.md bagian D)

| Baris | Isu |
|---|---|
| 32, 43, 100 | `CacheService.getDocumentCache().removeAll()` dipanggil tanpa argumen, selalu gagal |
| 133 | `@customFunction` huruf besar; Apps Script hanya mengenali `@customfunction` |
| 140, 175 | `DISTANCE` dan sejenisnya tidak pernah didefinisikan |
| 189 | `distance: { text: distance }` memakai `.text`, hasilnya string dan satuannya ikut locale. Harus `.value` (selalu meter) |

## Temuan baru

`appsscript.json` memakai `"timeZone": "Asia/Kolkata"`, bukan `Asia/Jakarta`.
Mengubahnya mempengaruhi seluruh project termasuk fungsi lama, jadi jangan diubah sepihak.
