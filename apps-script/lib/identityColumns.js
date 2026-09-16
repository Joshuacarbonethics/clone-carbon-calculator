/**
 * Logika MURNI (tanpa SpreadsheetApp/PropertiesService dkk) di balik migrasi kolom identitas
 * (phone_number, organization) yang disisipkan setelah guest_category.
 *
 * Dipisah dari Code.js supaya bisa di-unit-test langsung dengan Vitest/Node -- lihat
 * web/tests/apps-script-identity-columns.test.ts. Tetap berupa deklarasi function biasa
 * (bukan modul ES/CommonJS) karena Apps Script (runtime V8/GAS) menaruh semua file .js proyek
 * dalam SATU scope global yang sama; guard `module` di paling bawah cuma aktif di Node/Vitest.
 */

/**
 * Sisipkan dua string kosong ("phone_number", "organization") tepat setelah kolom
 * guest_category (index 0-based `gcIdx`) kalau `row` masih berformat LAMA (`oldLen` kolom).
 * Kalau sudah berformat BARU (`newLen` kolom), dikembalikan apa adanya. Panjang lain --
 * termasuk hasil korupsi/typo -- melempar error jelas, bukan diproses diam-diam atau ditebak.
 *
 * @param {unknown} row
 * @param {number} oldLen
 * @param {number} newLen
 * @param {number} gcIdx index 0-based kolom guest_category
 * @param {string} label buat pesan error (mis. nama tab atau nomor baris)
 * @returns {unknown[]}
 */
function normalisasiBarisIdentitas_(row, oldLen, newLen, gcIdx, label) {
  if (!Array.isArray(row)) {
    throw new Error('normalisasiBarisIdentitas_: baris (' + label + ') bukan array: ' + JSON.stringify(row));
  }
  if (row.length === newLen) return row;
  if (row.length === oldLen) {
    // guest_category (dan semua identity sebelumnya) TIDAK disentuh -- cuma menyisipkan dua
    // string kosong tepat setelahnya. Nilai lama (mis. "Undangan / VIP") tidak pernah ikut
    // jadi organization; organization SELALU "" di baris yang dikonversi dari format lama.
    return row.slice(0, gcIdx + 1).concat(['', '']).concat(row.slice(gcIdx + 1));
  }
  throw new Error(
    'normalisasiBarisIdentitas_: baris (' + label + ') punya ' + row.length + ' kolom -- ' +
    'diharapkan ' + oldLen + ' (format lama) atau ' + newLen + ' (format baru). ' +
    'Format tidak dikenali, ditolak supaya tidak merusak keselarasan kolom.'
  );
}

/**
 * Keputusan MURNI (tanpa efek samping) buat migrasi header satu tab: dibandingkan `headers`
 * (susunan SEKARANG di sheet) terhadap `newHeaders` (susunan TARGET, sudah termasuk
 * phone_number & organization). Tidak pernah menyentuh sheet -- caller (Code.js) yang
 * menjalankan sh.insertColumnsAfter() berdasarkan hasil ini.
 *
 * @param {string[]} headers susunan header SEKARANG di sheet
 * @param {string[]} newHeaders susunan header TARGET (referensi, termasuk phone_number/organization)
 * @returns {{action: 'skip'} | {action: 'insert', afterCol: number}} afterCol 1-based
 */
function rencanaMigrasiIdentitas_(headers, newHeaders) {
  var gcIdx = headers.indexOf('guest_category');
  if (gcIdx === -1) {
    throw new Error(
      'rencanaMigrasiIdentitas_: kolom "guest_category" tidak ditemukan -- struktur header ' +
      'tidak dikenali, migrasi dibatalkan supaya tidak merusak data.'
    );
  }

  // Sudah termigrasi: dua kolom persis di posisi yang benar. No-op, aman diulang berapa kali pun.
  if (headers[gcIdx + 1] === 'phone_number' && headers[gcIdx + 2] === 'organization') {
    return { action: 'skip' };
  }

  // Susunan lama: kolom tepat setelah guest_category sama dengan kolom PERTAMA setelah
  // organization di susunan target (mis. "scope" untuk Details, "ground_kg" untuk Submissions).
  var kolomSetelahLama = newHeaders[gcIdx + 3];
  if (headers[gcIdx + 1] !== kolomSetelahLama) {
    throw new Error(
      'rencanaMigrasiIdentitas_: susunan header tidak dikenali (kolom setelah guest_category ' +
      'adalah "' + (headers[gcIdx + 1] || '(kosong)') + '", diharapkan "phone_number" ' +
      '[sudah termigrasi] atau "' + kolomSetelahLama + '" [belum]). Migrasi dibatalkan.'
    );
  }

  return { action: 'insert', afterCol: gcIdx + 1 };
}

// Guard: Apps Script (runtime V8/GAS) tidak mengenal `module` sama sekali -- typeof di sini
// aman dievaluasi (tidak melempar) walau `module` tidak pernah dideklarasikan, jadi baris ini
// otomatis no-op di GAS dan hanya aktif saat file ini di-require dari Node/Vitest.
if (typeof module !== 'undefined') {
  module.exports = { normalisasiBarisIdentitas_: normalisasiBarisIdentitas_, rencanaMigrasiIdentitas_: rencanaMigrasiIdentitas_ };
}
