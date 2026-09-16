/**
 * Event Carbon Calculator — pintu data (data gateway).
 *
 * Dipanggil server-to-server dari Vercel, tidak pernah dari browser.
 * Tugasnya cuma dua: membaca sheet, dan menambah baris submission.
 * Semua validasi, hitungan, dan orkestrasi ada di Vercel.
 *
 * CATATAN: ContentService tidak bisa mengatur kode status HTTP. Semua respons
 * balik sebagai 200, jadi keberhasilan ditentukan oleh field `ok` di JSON.
 * Vercel wajib memeriksa `ok`, bukan status HTTP.
 */

var VERSION = '2026-09-16.2';   // dinaikkan tiap push, supaya bisa dicek dari luar lewat ping

var PROPS = PropertiesService.getScriptProperties();

/** Kunci konfigurasi beserta nilai awalnya. */
var SHEET_ID = '1hq_qGBs4N5S9VbKpGscMwiL0fRxup4HGZ6WcFdw4oKE';  // hanya nilai awal; properti yang menang

var CONFIG_DEFAULTS = {
  SHARED_SECRET: '',            // isi lewat generateSecret(), jangan diketik manual
  EF_SHEET_ID: SHEET_ID,
  EF_TAB: 'EF',
  AIRPORT_SHEET_ID: SHEET_ID,
  AIRPORT_TAB: 'Airport Data',
  SUBMISSIONS_SHEET_ID: SHEET_ID,
  SUBMISSIONS_TAB: 'Submissions',   // ringkas, satu baris per tamu
  DETAILS_TAB: 'Details',           // rinci, satu baris per perjalanan
  STAGING_TAB: 'Staging',           // antrean mentah, satu baris per kiriman, diproses flushStaging
  REVALIDATE_URL: '',               // isi manual: https://<domain-vercel>/api/revalidate
  REVALIDATE_SECRET: ''             // isi manual: sama dengan env REVALIDATE_SECRET di Vercel
};

/**
 * Jalankan SEKALI dari editor Apps Script.
 * Hanya mengisi kunci yang belum ada, jadi aman dijalankan berulang.
 */
function setup() {
  var current = PROPS.getProperties();
  var added = [];
  Object.keys(CONFIG_DEFAULTS).forEach(function (k) {
    if (k === 'SHARED_SECRET') return;                       // hanya lewat generateSecret()
    var belumTerisi = current[k] === undefined || String(current[k]).trim() === '';
    if (belumTerisi && CONFIG_DEFAULTS[k]) {
      PROPS.setProperty(k, CONFIG_DEFAULTS[k]);
      added.push(k + ' = ' + CONFIG_DEFAULTS[k]);
    }
  });
  if (current.SHARED_SECRET === undefined) PROPS.setProperty('SHARED_SECRET', '');
  var after = PROPS.getProperties();
  var kosong = Object.keys(CONFIG_DEFAULTS).filter(function (k) { return !after[k]; });
  Logger.log('Kunci baru dibuat: %s', added.length ? added.join(', ') : '(tidak ada)');
  Logger.log('Masih kosong dan perlu diisi: %s', kosong.length ? kosong.join(', ') : '(tidak ada, konfigurasi lengkap)');
  Logger.log('Isi lewat menu Project Settings > Script Properties.');
}

/**
 * Buat SHARED_SECRET acak lalu simpan ke Script Properties.
 * Nilainya tidak pernah dicetak utuh ke log. Salin dari Project Settings ke env Vercel.
 */
function generateSecret() {
  var secret = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PROPS.setProperty('SHARED_SECRET', secret);
  Logger.log('SHARED_SECRET dibuat, %s karakter, diawali "%s...".', secret.length, secret.slice(0, 4));
  Logger.log('Ambil nilai lengkapnya di Project Settings > Script Properties.');
}

/** Cetak semua tab di spreadsheet EF_SHEET_ID, untuk mengisi properti *_TAB. */
function listTabs() {
  var id = PROPS.getProperty('EF_SHEET_ID');
  if (!id) { Logger.log('EF_SHEET_ID belum diisi. Jalankan setup() dulu.'); return; }
  var ss = SpreadsheetApp.openById(id);
  Logger.log('Spreadsheet: %s', ss.getName());
  ss.getSheets().forEach(function (sh) {
    Logger.log('  "%s"  (gid %s, %s baris x %s kolom)', sh.getName(), sh.getSheetId(), sh.getLastRow(), sh.getLastColumn());
  });
}

/**
 * Kolom tab Details: satu baris per perjalanan. Urutannya mengikuti spec bagian 5.
 *
 * phone_number & organization disisipkan SETELAH guest_category (bukan menggantikannya):
 * guest_category tetap legacy compatibility field buat kiriman dari UI lama (main), dan
 * TIDAK PERNAH dipetakan jadi organization. Lihat migrateIdentityColumns() untuk migrasi
 * sheet yang sudah ada data, dan lib/identityColumns.js untuk konversi baris Staging lama.
 */
var DETAIL_HEADERS = [
  'submission_id', 'submitted_at', 'event', 'name', 'email', 'guest_category',
  'phone_number', 'organization',
  'scope', 'item_no', 'segment_no',
  'mode', 'fuel',
  'origin_typed', 'origin_selected', 'origin_latlng',
  'destination_typed', 'destination_selected', 'destination_latlng',
  'origin_airport', 'transit_airport', 'destination_airport', 'haul_band', 'cabin_class',
  'city', 'star_rating', 'rooms', 'nights',
  'one_way_km', 'distance_source', 'legs',
  'quantity', 'unit',
  'ef_key', 'ef_row', 'ef_tco2e_per_unit', 'ef_source', 'ef_geography', 'ef_dataset_year',
  'rate_card_version', 'emission_tco2e',
  'needs_review', 'review_reason', 'app_version'
];

/**
 * Tulis baris header ke tab Submissions. Menolak kalau tab-nya sudah berisi apa pun,
 * jadi tidak mungkin menimpa data yang sudah masuk.
 */
function initDetails() {
  tulisHeader_(prop_('DETAILS_TAB'), DETAIL_HEADERS);
}

/** Kolom tab Submissions: satu baris per tamu. Lihat catatan phone_number/organization di DETAIL_HEADERS. */
var SUBMISSION_HEADERS = [
  'submission_id', 'submitted_at', 'event', 'name', 'email', 'guest_category',
  'phone_number', 'organization',
  'ground_kg', 'flight_kg', 'hotel_kg',
  'total_kg', 'total_tco2e', 'app_version'
];

/** Tulis header tab Summary. Menolak kalau tab-nya sudah berisi apa pun. */
function initSubmissions() {
  tulisHeader_(prop_('SUBMISSIONS_TAB'), SUBMISSION_HEADERS);
}

/** Kolom tab Staging: antrean tulis, satu baris per kiriman. */
var STAGING_HEADERS = ['submission_id', 'received_at', 'payload_json', 'status', 'attempts', 'last_error'];

/** Tulis header tab Staging. Menolak kalau tab-nya sudah berisi apa pun. */
function initStaging() {
  tulisHeader_(prop_('STAGING_TAB'), STAGING_HEADERS);
}

/**
 * Tulis ulang header ketiga tab. Aman dijalankan berulang: menolak tab yang
 * sudah punya baris data (lebih dari sekadar header).
 */
function resetHeaders() {
  [[prop_('SUBMISSIONS_TAB'), SUBMISSION_HEADERS], [prop_('DETAILS_TAB'), DETAIL_HEADERS], [prop_('STAGING_TAB'), STAGING_HEADERS]].forEach(function (pasangan) {
    var sh = sheet_(prop_('SUBMISSIONS_SHEET_ID'), pasangan[0]);
    if (sh.getLastRow() > 1) {
      Logger.log('Tab "%s" sudah punya %s baris data. Dilewati, tidak ada yang diubah.', pasangan[0], sh.getLastRow() - 1);
      return;
    }
    sh.clear();
    sh.getRange(1, 1, 1, pasangan[1].length).setValues([pasangan[1]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    Logger.log('Header "%s" ditulis ulang: %s kolom.', pasangan[0], pasangan[1].length);
  });
}

/** Tulis baris header ke sebuah tab. Menolak kalau tab-nya sudah berisi apa pun. */
function tulisHeader_(tabName, headers) {
  var sh = sheet_(prop_('SUBMISSIONS_SHEET_ID'), tabName);
  if (sh.getLastRow() > 0) {
    Logger.log('Tab "%s" sudah berisi %s baris. Tidak ada yang diubah.', sh.getName(), sh.getLastRow());
    return;
  }
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sh.setFrozenRows(1);
  Logger.log('Header "%s" ditulis: %s kolom.', tabName, headers.length);
}

/**
 * Jalankan SEKALI dari editor Apps Script setelah deploy kode ini, SEBELUM sheet menerima
 * kiriman berformat baru. Menyisipkan kolom phone_number & organization setelah guest_category
 * di tab Details dan Submissions.
 *
 * Idempoten: aman dijalankan berkali-kali. Kalau sebuah tab sudah termigrasi, dilewati tanpa
 * perubahan apa pun. TIDAK PERNAH menghapus atau menimpa isi kolom lama -- cuma menyisipkan dua
 * kolom KOSONG lewat insertColumnsAfter, yang otomatis menggeser seluruh baris (termasuk data
 * lama) supaya tetap sejajar dengan header aslinya. Kalau struktur header tidak dikenali,
 * melempar error jelas dan tidak mengubah apa pun di tab itu.
 */
function migrateIdentityColumns() {
  var hasil = [
    migrasiTabIdentitas_(prop_('DETAILS_TAB'), DETAIL_HEADERS),
    migrasiTabIdentitas_(prop_('SUBMISSIONS_TAB'), SUBMISSION_HEADERS),
  ];
  hasil.forEach(function (h) { Logger.log(h); });
  return hasil;
}

/** Migrasi satu tab. `newHeaders` = susunan TARGET (sudah termasuk phone_number/organization). */
function migrasiTabIdentitas_(tabName, newHeaders) {
  var sh = sheet_(prop_('SUBMISSIONS_SHEET_ID'), tabName);
  var headers = headerRow_(sh);
  var rencana = rencanaMigrasiIdentitas_(headers, newHeaders); // lib/identityColumns.js

  if (rencana.action === 'skip') {
    return 'Tab "' + tabName + '": sudah termigrasi (phone_number, organization sudah ada). Tidak ada perubahan.';
  }

  sh.insertColumnsAfter(rencana.afterCol, 2);
  sh.getRange(1, rencana.afterCol + 1, 1, 2).setValues([['phone_number', 'organization']]).setFontWeight('bold');
  return 'Tab "' + tabName + '": 2 kolom disisipkan setelah guest_category (posisi ' +
    (rencana.afterCol + 1) + '-' + (rencana.afterCol + 2) + '). Data lama tidak diubah.';
}

/** Uji cepat dari editor, tanpa perlu deploy. */
function smokeTest() {
  Logger.log('ping    : %s', handle_({ parameter: { action: 'ping' } }, 'GET').getContent());
  var secret = PROPS.getProperty('SHARED_SECRET');
  Logger.log('rateCard: %s', handle_({ parameter: { action: 'rateCard', secret: secret } }, 'GET').getContent().slice(0, 300));
  Logger.log('airports: %s', handle_({ parameter: { action: 'airports', secret: secret } }, 'GET').getContent().slice(0, 300));
}

function doGet(e) { return handle_(e, 'GET'); }
function doPost(e) { return handle_(e, 'POST'); }

function handle_(e, method) {
  try {
    var body = parseBody_(e);
    var action = String(body.action || '');

    // ping sengaja tidak butuh secret, supaya bisa dipakai mengecek deployment.
    if (action === 'ping') {
      return json_({ ok: true, data: { pong: true, version: VERSION, method: method, timeZone: Session.getScriptTimeZone() } });
    }

    // health: hanya struktur, tanpa nilai faktor dan tanpa data tamu. Hasilnya di-cache 5 menit.
    if (action === 'health') {
      return json_({ ok: true, data: health_() });
    }

    requireSecret_(body);

    switch (action) {
      case 'config':
        return json_({ ok: true, data: configStatus_() });
      case 'rateCard':
        return json_({ ok: true, data: rateCard_() });
      case 'airports':
        return json_({ ok: true, data: readTable_(prop_('AIRPORT_SHEET_ID') || prop_('EF_SHEET_ID'), prop_('AIRPORT_TAB'), ['IATA', 'Latitude', 'Longitude']) });
      case 'geocode':
        return json_({ ok: true, data: geocode_(body.query) });
      case 'route':
        return json_({ ok: true, data: route_(body.from, body.to) });
      case 'append':
        return json_({ ok: true, data: append_(body) });
      case 'stage':
        return json_({ ok: true, data: stage_(body) });
      default:
        return json_({ ok: false, error: 'action tidak dikenal: ' + action });
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

/* ---------- rate card ---------- */

/**
 * Empat kolom yang WAJIB, dikenali lewat posisi relatif terhadap kolom `Unit`:
 *
 *   Activity | Unit | Factor Category | Emission Factor
 *      u-1      u          u+1               u+2
 *
 * Cara ini sengaja dipakai supaya dua kolom berjudul `Activity` (kolom A dan C)
 * tidak membuat ambigu, dan supaya judul kolom faktor yang memakai karakter
 * subskrip tidak perlu dicocokkan persis.
 *
 * Geography, Source, dan Dataset Year bersifat OPSIONAL: diikutkan bila ada,
 * dikosongkan bila tidak. Perubahan pada kolom tersembunyi tidak merusak kalkulator.
 */
function rateCard_() {
  var t = readTable_(prop_('EF_SHEET_ID'), prop_('EF_TAB'), ['Unit', 'Factor Category']);
  var u = t.headers.indexOf('Unit');
  if (u < 1) throw new Error('kolom "Unit" tidak ditemukan, atau tidak ada kolom di sebelah kirinya');

  var idx = function (nama) { return t.headers.indexOf(nama); };
  var iGeo = idx('Geography'), iSrc = idx('Source'), iYear = idx('Dataset Year');
  var teks = function (r, i) { return (i >= 0 && r[i] !== undefined && r[i] !== null) ? String(r[i]).trim() : ''; };

  var rows = t.rows.map(function (r, n) {
    return {
      row: t.headerRow + 1 + n,
      activity: teks(r, u - 1),
      unit: teks(r, u),
      factorCategory: teks(r, u + 1),
      ef: r[u + 2],
      geography: teks(r, iGeo),
      source: teks(r, iSrc),
      datasetYear: teks(r, iYear)
    };
  }).filter(function (x) { return x.activity !== '' && x.unit !== ''; });

  return { rowCount: rows.length, rows: rows };
}

/* ---------- health ---------- */

/**
 * Ringkasan struktur: nama tab, jumlah baris, dan nama kolom.
 * Sengaja tidak butuh secret supaya bisa dipantau dari luar, tapi tidak pernah
 * mengembalikan nilai faktor maupun data tamu, dan di-cache 5 menit supaya
 * pemanggilan berulang tidak membakar kuota.
 */
function health_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('health');
  if (hit) return JSON.parse(hit);

  var out = { version: VERSION, tabs: {} };
  out.tabs.ef = coba_(function () {
    var rc = rateCard_();
    var tanpa = rc.rows.filter(function (r) { return !r.geography || !r.source || !r.datasetYear; });
    return {
      tab: PROPS.getProperty('EF_TAB'),
      rows: rc.rowCount,
      pilihan: rc.rows.map(function (r) { return r.activity + ' | ' + r.factorCategory + ' | ' + r.unit; }),
      tanpaProvenance: tanpa.map(function (r) { return r.row + ': ' + r.activity + ' | ' + r.factorCategory; })
    };
  });
  out.tabs.airports = coba_(function () {
    var sh = sheet_(PROPS.getProperty('AIRPORT_SHEET_ID') || prop_('EF_SHEET_ID'), prop_('AIRPORT_TAB'));
    return { tab: sh.getName(), rows: Math.max(sh.getLastRow() - 1, 0), headers: headerRow_(sh) };
  });
  out.tabs.submissions = coba_(function () { return ringkasTab_(prop_('SUBMISSIONS_TAB')); });
  out.tabs.details = coba_(function () { return ringkasTab_(prop_('DETAILS_TAB')); });

  cache.put('health', JSON.stringify(out), 300);
  return out;
}

/** Header yang muncul lebih dari sekali; bikin pembacaan per nama jadi ambigu. */
function headerGanda_(headers) {
  var ganda = [];
  headers.forEach(function (h, i) {
    if (h && headers.indexOf(h) !== i && ganda.indexOf(h) === -1) ganda.push(h);
  });
  return ganda;
}

/**
 * Baris yang kolom provenance-nya kosong. Hanya melaporkan nomor baris, label, dan
 * nama kolom yang kosong. Nilai faktor tidak pernah ikut.
 */
function tanpaProvenance_(t) {
  var wajib = ['Geography', 'Source', 'Dataset Year'];
  var iKat = t.headers.indexOf('Factor Category');
  var iUnit = t.headers.indexOf('Unit');
  var hasil = [];
  t.rows.forEach(function (r, n) {
    var hilang = wajib.filter(function (nama) {
      var i = t.headers.indexOf(nama);
      return i < 0 || String(r[i] === undefined ? '' : r[i]).trim() === '';
    });
    if (hilang.length) {
      hasil.push({
        baris: t.headerRow + 1 + n,
        unit: iUnit >= 0 ? String(r[iUnit] || '') : '',
        kategori: iKat >= 0 ? String(r[iKat] || '') : '',
        kosong: hilang
      });
    }
  });
  return hasil;
}

function coba_(fn) {
  try { return fn(); } catch (err) { return { error: String((err && err.message) || err) }; }
}

function headerRow_(sh) {
  var cols = sh.getLastColumn();
  if (!cols) return [];
  return sh.getRange(1, 1, 1, cols).getValues()[0].map(function (h) { return String(h).trim(); });
}

function ringkasTab_(tabName) {
  var sh = sheet_(prop_('SUBMISSIONS_SHEET_ID'), tabName);
  return { tab: tabName, rows: Math.max(sh.getLastRow() - 1, 0), columns: sh.getLastColumn(), headers: headerRow_(sh) };
}

/* ---------- util ---------- */

function parseBody_(e) {
  e = e || {};
  if (e.postData && e.postData.contents) {
    try { return JSON.parse(e.postData.contents); } catch (err) { throw new Error('body bukan JSON yang valid'); }
  }
  return e.parameter || {};
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function prop_(key) {
  var v = PROPS.getProperty(key);
  if (!v) throw new Error('Script Property "' + key + '" belum diisi. Jalankan setup() lalu isi lewat Project Settings.');
  return v;
}

function requireSecret_(body) {
  var expected = PROPS.getProperty('SHARED_SECRET');
  if (!expected) throw new Error('SHARED_SECRET belum diatur di Script Properties');
  if (String(body.secret || '') !== expected) throw new Error('secret tidak cocok');
}

function configStatus_() {
  var p = PROPS.getProperties();
  var out = {};
  Object.keys(CONFIG_DEFAULTS).forEach(function (k) {
    // Nilai rahasia tidak pernah dikembalikan, cukup status terisi atau belum.
    out[k] = k === 'SHARED_SECRET' ? (p[k] ? 'terisi' : 'kosong') : (p[k] || '');
  });
  return out;
}

function sheet_(sheetId, tabName) {
  var ss = SpreadsheetApp.openById(sheetId);
  var sh = ss.getSheetByName(tabName);
  if (!sh) {
    var names = ss.getSheets().map(function (s) { return s.getName(); });
    throw new Error('tab "' + tabName + '" tidak ada. Tab yang tersedia: ' + names.join(', '));
  }
  return sh;
}

/**
 * Baca satu tabel menjadi { headers, rows }.
 *
 * Tidak mengasumsikan tabel mulai di A1. Baris header dicari lewat `headerContains`,
 * kolom yang headernya kosong diabaikan, dan pembacaan berhenti di baris kosong pertama.
 * Itu perlu karena tab EF juga memuat teks spesifikasi di bawah tabelnya.
 *
 * Dikembalikan sebagai array, bukan array of object, supaya payload jauh lebih kecil
 * untuk tabel besar seperti daftar bandara.
 */
function readTable_(sheetId, tabName, headerContains) {
  var values = sheet_(sheetId, tabName).getDataRange().getValues();
  if (!values.length) return { headers: [], rows: [], rowCount: 0 };

  var start = 0;
  if (headerContains && headerContains.length) {
    start = -1;
    var batas = Math.min(values.length, 50);
    for (var r = 0; r < batas; r++) {
      var isi = values[r].map(function (c) { return String(c).trim().toLowerCase(); });
      var cocok = headerContains.every(function (h) { return isi.indexOf(String(h).toLowerCase()) !== -1; });
      if (cocok) { start = r; break; }
    }
    if (start === -1) {
      throw new Error('baris header tidak ditemukan di tab "' + tabName + '". Dicari: ' + headerContains.join(', '));
    }
  }

  var headerRow = values[start];
  var cols = [];
  headerRow.forEach(function (h, i) { if (String(h).trim() !== '') cols.push(i); });
  var headers = cols.map(function (i) { return String(headerRow[i]).trim(); });

  var rows = [];
  for (var j = start + 1; j < values.length; j++) {
    var dipilih = cols.map(function (i) { return values[j][i]; });
    var kosong = dipilih.every(function (c) { return String(c).trim() === ''; });
    if (kosong) break;   // berhenti sebelum blok teks di bawah tabel
    rows.push(dipilih);
  }
  return { headers: headers, rows: rows, rowCount: rows.length, headerRow: start + 1 };
}

/* ---------- Maps ---------- */

function geocode_(query) {
  if (!query || String(query).trim().length < 3) throw new Error('query minimal 3 karakter');
  var res = Maps.newGeocoder().setRegion('id').geocode(String(query));
  if (res.status !== 'OK') return { candidates: [], status: res.status };
  return {
    status: res.status,
    candidates: res.results.slice(0, 3).map(function (r) {
      return {
        label: r.formatted_address,
        lat: r.geometry.location.lat,
        lng: r.geometry.location.lng,
        placeId: r.place_id || null
      };
    })
  };
}

function route_(from, to) {
  if (!from || !to) throw new Error('from dan to wajib diisi');
  var finder = Maps.newDirectionFinder().setMode(Maps.DirectionFinder.Mode.DRIVING);
  setPoint_(finder, 'setOrigin', from);
  setPoint_(finder, 'setDestination', to);
  var dir = finder.getDirections();
  if (!dir.routes || !dir.routes.length) return { found: false, meters: null };
  var meters = dir.routes[0].legs.reduce(function (sum, leg) { return sum + leg.distance.value; }, 0);
  // distance.value SELALU meter. distance.text ikut locale dan bisa jadi mil.
  return { found: true, meters: meters, km: Math.round(meters / 100) / 10 };
}

function setPoint_(finder, method, point) {
  if (point && typeof point === 'object' && point.lat != null && point.lng != null) {
    finder[method](Number(point.lat), Number(point.lng));
  } else {
    finder[method](String(point));
  }
}

/* ---------- tulis submission ---------- */

/**
 * body: { submissionId, rows: any[][], summary?: any[] }
 *
 * `rows`    -> tab Details     (satu baris per perjalanan)
 * `summary` -> tab Submissions (satu baris per tamu)
 *
 * Keduanya ditulis dalam satu kunci dan idempoten terhadap submissionId.
 * Kalau penulisan Submissions gagal, baris Details dibatalkan supaya dua tab tidak pincang.
 */
function append_(body) {
  var id = String(body.submissionId || '').trim();
  if (!id) throw new Error('submissionId wajib diisi');
  var rows = body.rows;
  if (!Array.isArray(rows) || !rows.length) throw new Error('rows wajib berupa array yang tidak kosong');
  var summary = body.summary || null;
  if (summary && !Array.isArray(summary)) throw new Error('summary harus berupa array satu baris');

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('sheet sedang dipakai, coba lagi');
  try {
    var id_sheet = prop_('SUBMISSIONS_SHEET_ID');
    var shDetail = sheet_(id_sheet, prop_('DETAILS_TAB'));
    var shSummary = summary ? sheet_(id_sheet, prop_('SUBMISSIONS_TAB')) : null;

    if (punyaId_(shDetail, id) || (shSummary && punyaId_(shSummary, id))) {
      return { written: 0, duplicate: true, submissionId: id };
    }

    var mulai = shDetail.getLastRow() + 1;
    tulisBaris_(shDetail, rows);
    if (shSummary) {
      try {
        tulisBaris_(shSummary, [summary]);
      } catch (err) {
        shDetail.deleteRows(mulai, rows.length);
        throw new Error('gagal menulis Submissions, baris Details dibatalkan: ' + ((err && err.message) || err));
      }
    }
    SpreadsheetApp.flush();
    return {
      written: rows.length,
      summaryWritten: shSummary ? 1 : 0,
      duplicate: false,
      submissionId: id
    };
  } finally {
    lock.releaseLock();
  }
}

/** Apakah submissionId sudah ada di kolom A tab ini. */
function punyaId_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return false;
  var kolom = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < kolom.length; i++) {
    if (String(kolom[i][0]).trim() === id) return true;
  }
  return false;
}

/** Tambah baris di bawah, disesuaikan dengan lebar header tab. */
function tulisBaris_(sh, rows) {
  var width = sh.getLastColumn() || rows[0].length;
  var padded = rows.map(function (r) {
    var c = r.slice(0, width);
    while (c.length < width) c.push('');
    return c;
  });
  sh.getRange(sh.getLastRow() + 1, 1, padded.length, width).setValues(padded);
}

/* ---------- antrean tulis (staging) ---------- */

/**
 * body: { submissionId, rows: any[][], summary?: any[] }
 *
 * Pintu depan yang murah: SATU baris mentah ke tab Staging. Tidak memindai
 * duplikat dan tidak menyentuh Details/Submissions, jadi biayanya tetap sama
 * walau sheet tumbuh. Hanya sepanjang inilah tamu menunggu.
 *
 * Validasi penuh, dedup, dan penulisan ke dua tab dikerjakan belakangan oleh
 * flushStaging lewat trigger satu menit. Tamu tidak pernah menunggu itu.
 */
function stage_(body) {
  var id = String(body.submissionId || '').trim();
  if (!id) throw new Error('submissionId wajib diisi');
  var rows = body.rows;
  if (!Array.isArray(rows) || !rows.length) throw new Error('rows wajib berupa array yang tidak kosong');
  var summary = body.summary || null;
  if (summary && !Array.isArray(summary)) throw new Error('summary harus berupa array satu baris');

  // Lock yang sama dipakai flushStaging_ lewat append_ (LockService itu satu untuk
  // seluruh script, tidak bisa per-tab). Timeout-nya HARUS mengikuti pemegang lock
  // TERLAMA yang mungkin ada -- yaitu append_ sendiri (20 detik, karena masih memindai
  // duplikat) -- bukan seberapa cepat kerjaan stage_ ini sendiri. Kalau dibuat pendek,
  // tamu yang stage_ tepat saat flushStaging_ sedang memproses antrean lama justru
  // ditolak duluan, padahal sistemnya sehat.
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('sheet sedang dipakai, coba lagi');
  try {
    var sh = sheet_(prop_('SUBMISSIONS_SHEET_ID'), prop_('STAGING_TAB'));
    // Lebar Staging tetap 6 kolom, jadi tidak perlu pengepasan lebar ala tulisBaris_.
    sh.appendRow([
      id,
      Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ssXXX"),
      JSON.stringify({ submissionId: id, rows: rows, summary: summary }),
      'pending',
      0,
      ''
    ]);
    // Baru balas setelah baris benar-benar mendarat; "berhasil" tidak boleh mendahului tulisan.
    SpreadsheetApp.flush();
    return { staged: true, submissionId: id };
  } finally {
    lock.releaseLock();
  }
}

/** Posisi kolom tab Staging, 1-based. Mengikuti STAGING_HEADERS. */
var STAGING_COL = { ID: 1, RECEIVED: 2, PAYLOAD: 3, STATUS: 4, ATTEMPTS: 5, ERROR: 6 };

/**
 * Index 0-based kolom guest_category -- sama persis di baris Details maupun Submissions
 * (identity columns [submission_id, submitted_at, event, name, email, guest_category, ...]
 * identik untuk keduanya). Dipakai buat mengonversi baris Staging LAMA (42/12 kolom, dari
 * sebelum phone_number & organization ada) ke format BARU (44/14) -- lihat prosesStaging_.
 */
var IDENTITY_GC_IDX = 5;

/** Sesudah sekian kali gagal, baris berhenti dicoba dan ESG diberi tahu lewat email. */
var STAGING_MAX_ATTEMPTS = 5;

/** Batas baris diproses per pass, supaya lonjakan kiriman (mis. akhir sesi acara) tidak
 * memegang lock berkali-kali tanpa jeda dalam satu menit -- terbagi ke pass berikutnya. */
var STAGING_MAX_PER_PASS = 25;

/**
 * Pekerja latar: memindahkan baris Staging berstatus 'pending' ke Details+Submissions
 * lewat append_ yang sudah ada — panggilan fungsi biasa, bukan HTTP bolak-balik.
 *
 * Dijalankan trigger satu menit, lihat installFlushTrigger(). Baris 'done' dan
 * 'failed' dilewati, jadi satu pass tidak pernah mengerjakan ulang yang sudah selesai.
 *
 * Sengaja TIDAK memegang kunci apa pun sendiri: append_ mengambil kuncinya sendiri,
 * per baris, jadi lock cuma dipegang selama satu append_ berjalan -- bukan sepanjang pass.
 */
function flushStaging() {
  var sh = sheet_(prop_('SUBMISSIONS_SHEET_ID'), prop_('STAGING_TAB'));
  var last = sh.getLastRow();
  if (last < 2) return;

  var values = sh.getRange(2, 1, last - 1, STAGING_HEADERS.length).getValues();
  var diproses = 0;
  for (var i = 0; i < values.length && diproses < STAGING_MAX_PER_PASS; i++) {
    if (String(values[i][STAGING_COL.STATUS - 1]).trim() !== 'pending') continue;
    diproses++;
    try {
      prosesStaging_(sh, i + 2, values[i]);
    } catch (err) {
      // Jaring terakhir. Satu baris yang bermasalah tidak boleh menghentikan sisanya.
      Logger.log('flushStaging melewati baris %s: %s', i + 2, err);
    }
  }
  SpreadsheetApp.flush();
}

/**
 * Selesaikan satu baris Staging. Dipisah dari flushStaging supaya tiap baris
 * punya try/catch sendiri dan kegagalannya berhenti di baris itu saja.
 */
function prosesStaging_(sh, nomorBaris, baris) {
  var id = String(baris[STAGING_COL.ID - 1]).trim();
  var attempts = Number(baris[STAGING_COL.ATTEMPTS - 1] || 0);
  try {
    var payload = JSON.parse(String(baris[STAGING_COL.PAYLOAD - 1]));
    // Baris Staging bisa masih berformat LAMA (42/12 kolom, diantre sebelum phone_number &
    // organization ada). normalisasiBarisIdentitas_ (lib/identityColumns.js) menyisipkan dua
    // string kosong setelah guest_category buat menyamakannya ke format BARU (44/14) --
    // baris yang SUDAH baru dibiarkan apa adanya. Panjang lain (bukan lama maupun baru)
    // melempar error jelas lewat catch di bawah, bukan diproses diam-diam.
    var rowsBaru = (payload.rows || []).map(function (r, idx) {
      return normalisasiBarisIdentitas_(r, 42, 44, IDENTITY_GC_IDX, 'Details #' + (idx + 1) + ' (submission ' + id + ')');
    });
    var summaryBaru = payload.summary
      ? normalisasiBarisIdentitas_(payload.summary, 12, 14, IDENTITY_GC_IDX, 'Submissions (submission ' + id + ')')
      : null;
    // duplicate:true berarti baris ini pengulangan dari kiriman yang SUDAH mendarat
    // di Details/Submissions — hasil idempoten yang berhasil, bukan kegagalan.
    append_({ submissionId: payload.submissionId, rows: rowsBaru, summary: summaryBaru });
    // payload_json ikut dikosongkan: begitu datanya aman di Details/Submissions, tidak
    // perlu ada salinan kedua nama/email/alamat tamu tersimpan selamanya di Staging.
    // Sekalian mengecilkan apa yang dibaca flushStaging tiap menit seiring tab ini tumbuh.
    sh.getRange(nomorBaris, STAGING_COL.PAYLOAD, 1, 4).setValues([['', 'done', attempts, '']]);
  } catch (err) {
    var pesan = String((err && err.message) || err);
    attempts += 1;
    var gagalPermanen = attempts >= STAGING_MAX_ATTEMPTS;
    tulisStatusStaging_(sh, nomorBaris, gagalPermanen ? 'failed' : 'pending', attempts, pesan.slice(0, 500));
    if (gagalPermanen) {
      // Tepat sekali seumur baris: pass berikutnya sudah melewatinya karena
      // statusnya bukan 'pending' lagi.
      try {
        MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
          'Kiriman kalkulator gagal disimpan',
          'Baris Staging ' + nomorBaris + ' (submission_id ' + id + ') gagal ' + attempts +
          ' kali dan ditandai "failed".\n\nError terakhir: ' + pesan +
          '\n\nBaris itu tidak dicoba lagi otomatis. Periksa tab Staging, perbaiki penyebabnya, ' +
          'lalu set status kembali ke "pending" DAN attempts ke 0, supaya diproses ulang dari awal.');
      } catch (errMail) {
        Logger.log('alert staging gagal dikirim: %s', errMail);
      }
    }
  }
}

/** Tulis status, attempts, dan last_error satu baris Staging sekaligus (kolom D:F). */
function tulisStatusStaging_(sh, nomorBaris, status, attempts, pesan) {
  sh.getRange(nomorBaris, STAGING_COL.STATUS, 1, 3).setValues([[status, attempts, pesan]]);
}

/** Jalankan SEKALI dari editor, setelah initStaging(). Memasang trigger satu menit. */
function installFlushTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'flushStaging') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('flushStaging')
    .timeBased()
    .everyMinutes(1)
    .create();
  Logger.log('Trigger flushStaging terpasang, jalan tiap 1 menit.');
}

/* ---------- revalidate Vercel saat rate card berubah ---------- */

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
        'Respons: ' + res.getResponseCode() + '\n\n' + res.getContentText());
    }
  } catch (err) {
    Logger.log('onEditPing gagal: %s', err);
  }
}
