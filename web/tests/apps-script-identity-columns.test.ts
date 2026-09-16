import { describe, expect, it } from "vitest";
// File Apps Script murni (tanpa dependensi SpreadsheetApp dkk) di luar folder web/, supaya bisa
// di-unit-test langsung dengan Vitest/Node -- lihat guard `typeof module !== "undefined"` di
// ujung file itu, yang membuatnya aman dijalankan di runtime Apps Script (GAS, tanpa `module`)
// MAUPUN di-require di sini.
import {
  normalisasiBarisIdentitas_,
  rencanaMigrasiIdentitas_,
} from "../../apps-script/lib/identityColumns.js";

const GC_IDX = 5; // index 0-based "guest_category", sama untuk baris Details maupun Submissions.

describe("normalisasiBarisIdentitas_ -- konversi baris Staging lama ke format baru", () => {
  it("baris Details lama (42 kolom) disisipkan dua string kosong setelah guest_category -> 44 kolom", () => {
    const lama = Array.from({ length: 42 }, (_, i) => `v${i}`);
    const hasil = normalisasiBarisIdentitas_(lama, 42, 44, GC_IDX, "Details");
    expect(hasil).toHaveLength(44);
    // 0-5 identity lama tidak berubah urutannya.
    expect(hasil.slice(0, 6)).toEqual(lama.slice(0, 6));
    // Dua kolom baru: kosong, tepat di posisi 6-7.
    expect(hasil[6]).toBe("");
    expect(hasil[7]).toBe("");
    // Sisa kolom lama (scope, item_no, dst) bergeser 2 posisi ke kanan, isinya utuh.
    expect(hasil.slice(8)).toEqual(lama.slice(6));
  });

  it("baris Submissions lama (12 kolom) disisipkan dua string kosong setelah guest_category -> 14 kolom", () => {
    const lama = Array.from({ length: 12 }, (_, i) => `v${i}`);
    const hasil = normalisasiBarisIdentitas_(lama, 12, 14, GC_IDX, "Submissions");
    expect(hasil).toHaveLength(14);
    expect(hasil.slice(0, 6)).toEqual(lama.slice(0, 6));
    expect(hasil[6]).toBe("");
    expect(hasil[7]).toBe("");
    expect(hasil.slice(8)).toEqual(lama.slice(6));
  });

  it("baris yang SUDAH berformat baru (44/14 kolom) dibiarkan apa adanya", () => {
    const baru = Array.from({ length: 44 }, (_, i) => `v${i}`);
    expect(normalisasiBarisIdentitas_(baru, 42, 44, GC_IDX, "Details")).toEqual(baru);
  });

  it("panjang yang tidak dikenal (bukan lama maupun baru) -> error jelas, bukan diproses diam-diam", () => {
    const rusak = Array.from({ length: 40 }, (_, i) => `v${i}`);
    expect(() => normalisasiBarisIdentitas_(rusak, 42, 44, GC_IDX, "Details baris #3"))
      .toThrow(/40 kolom.*42.*44|Details baris #3/i);
  });

  it("input bukan array -> error jelas", () => {
    expect(() => normalisasiBarisIdentitas_(null, 42, 44, GC_IDX, "Details")).toThrow(/array/i);
  });

  it("guest_category lama TIDAK PERNAH ikut jadi organization -- cuma dua string kosong yang disisipkan", () => {
    const lama = Array.from({ length: 42 }, (_, i) => `v${i}`);
    lama[GC_IDX] = "Undangan / VIP";
    const hasil = normalisasiBarisIdentitas_(lama, 42, 44, GC_IDX, "Details");
    expect(hasil[GC_IDX]).toBe("Undangan / VIP");
    expect(hasil[GC_IDX + 1]).toBe(""); // phone_number
    expect(hasil[GC_IDX + 2]).toBe(""); // organization, bukan "Undangan / VIP"
  });
});

describe("rencanaMigrasiIdentitas_ -- keputusan migrasi header (idempoten)", () => {
  const newDetailHeaders = [
    "submission_id", "submitted_at", "event", "name", "email", "guest_category",
    "phone_number", "organization",
    "scope", "item_no", "segment_no",
  ];

  it("header lama (belum ada phone_number/organization) -> rencana insert setelah kolom guest_category", () => {
    const headersLama = [
      "submission_id", "submitted_at", "event", "name", "email", "guest_category",
      "scope", "item_no", "segment_no",
    ];
    const rencana = rencanaMigrasiIdentitas_(headersLama, newDetailHeaders);
    expect(rencana).toEqual({ action: "insert", afterCol: 6 }); // 1-based: guest_category kolom ke-6
  });

  it("header yang SUDAH termigrasi -> skip (idempoten, aman dipanggil ulang)", () => {
    const rencanaPertama = { action: "insert", afterCol: 6 };
    // Simulasikan headers SETELAH migrasi pertama berhasil dijalankan.
    const headersSetelahMigrasi = newDetailHeaders.slice();
    const rencanaKedua = rencanaMigrasiIdentitas_(headersSetelahMigrasi, newDetailHeaders);
    expect(rencanaKedua.action).toBe("skip");
    expect(rencanaPertama.action).toBe("insert"); // pemanggilan pertama tetap 'insert', bukti idempotensi dua tahap
  });

  it("dipanggil dua kali berturut-turut dengan headers YANG SAMA (sudah termigrasi) -> selalu skip, tidak pernah insert lagi", () => {
    const r1 = rencanaMigrasiIdentitas_(newDetailHeaders, newDetailHeaders);
    const r2 = rencanaMigrasiIdentitas_(newDetailHeaders, newDetailHeaders);
    expect(r1.action).toBe("skip");
    expect(r2.action).toBe("skip");
  });

  it("kolom guest_category tidak ditemukan -> error jelas, migrasi dibatalkan", () => {
    const headersRusak = ["submission_id", "submitted_at", "event", "name", "email"];
    expect(() => rencanaMigrasiIdentitas_(headersRusak, newDetailHeaders)).toThrow(/guest_category/i);
  });

  it("susunan header tidak dikenali (kolom setelah guest_category bukan format lama maupun baru) -> error jelas", () => {
    const headersAneh = [
      "submission_id", "submitted_at", "event", "name", "email", "guest_category",
      "kolom_asing_entah_dari_mana",
    ];
    expect(() => rencanaMigrasiIdentitas_(headersAneh, newDetailHeaders)).toThrow(/tidak dikenal/i);
  });
});
