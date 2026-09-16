import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signTicket, ticketSigningEnabled, verifyTicket } from "@/src/lib/submitTicket";

const SECRET = "rahasia-uji-yang-cukup-panjang";
const IP = "203.0.113.7";
const TTL_MS = 10 * 60 * 1000;

/** Menempa tiket dengan tanda tangan SAH tapi isi payload bebas -- dipakai untuk menguji
 *  jalur "tanda tangan cocok, tapi isinya tetap harus diurai defensif". */
function forge(payload: string, secret = SECRET): string {
  const encoded = Buffer.from(payload).toString("base64url");
  return `${encoded}.${createHmac("sha256", secret).update(encoded).digest("base64url")}`;
}

beforeEach(() => {
  process.env.SUBMIT_TICKET_SECRET = SECRET;
});

afterEach(() => {
  delete process.env.SUBMIT_TICKET_SECRET;
  vi.useRealTimers();
});

describe("ticketSigningEnabled", () => {
  it("true hanya ketika SUBMIT_TICKET_SECRET terisi", () => {
    expect(ticketSigningEnabled()).toBe(true);
    delete process.env.SUBMIT_TICKET_SECRET;
    expect(ticketSigningEnabled()).toBe(false);
    process.env.SUBMIT_TICKET_SECRET = "";
    expect(ticketSigningEnabled()).toBe(false);
  });
});

describe("signTicket / verifyTicket round-trip", () => {
  it("tiket yang baru ditandatangani sah untuk IP yang sama", () => {
    expect(verifyTicket(signTicket(IP), IP)).toBe(true);
  });

  it("bentuknya dua bagian base64url (tidak ada titik di dalam bagiannya)", () => {
    const parts = signTicket(IP).split(".");
    expect(parts).toHaveLength(2);
    expect(parts[0]).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parts[1]).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("isinya bukan PII: hanya ip dan exp", () => {
    const payload = JSON.parse(Buffer.from(signTicket(IP).split(".")[0], "base64url").toString());
    expect(Object.keys(payload).sort()).toEqual(["exp", "ip"]);
    expect(payload.ip).toBe(IP);
  });

  it("signTicket melempar kalau secret belum diisi", () => {
    delete process.env.SUBMIT_TICKET_SECRET;
    expect(() => signTicket(IP)).toThrow(/SUBMIT_TICKET_SECRET/);
  });

  // Important #2 (review paket tiket): "anon" bukan IP sungguhan (nilai fallback clientIp()
  // saat x-forwarded-for tidak ada) -- menerbitkan tiket untuknya berarti tiket itu berlaku
  // untuk SEMUA pemanggil yang juga jatuh ke "anon", karena verifyTicket menyamakan string ini
  // apa adanya. Pemanggil saat ini (verify-turnstile/route.ts) sudah menyaring ini duluan;
  // dijaga lagi di sini supaya pemanggil lain di masa depan tidak lupa.
  it("signTicket menolak menerbitkan tiket untuk IP anon", () => {
    expect(() => signTicket("anon")).toThrow(/anon/);
  });
});

describe("verifyTicket menolak IP yang tidak cocok", () => {
  it("tiket dari IP lain tidak berguna", () => {
    const ticket = signTicket(IP);
    expect(verifyTicket(ticket, "198.51.100.1")).toBe(false);
  });

  it("perbandingan IP itu persis, bukan prefix atau substring", () => {
    const ticket = signTicket("10.0.0.1");
    expect(verifyTicket(ticket, "10.0.0.10")).toBe(false);
    expect(verifyTicket(ticket, "10.0.0.")).toBe(false);
    expect(verifyTicket(ticket, "")).toBe(false);
  });

  it("clientIp yang gagal membaca header ('anon') tidak menyamakan dua tamu berbeda dengan tiket IP nyata", () => {
    expect(verifyTicket(signTicket(IP), "anon")).toBe(false);
  });
});

describe("verifyTicket menolak tiket yang dirusak", () => {
  it("payload diganti (IP dipalsukan) tanpa tanda tangan baru -> ditolak", () => {
    const mac = signTicket(IP).split(".")[1];
    const jahat = Buffer.from(JSON.stringify({ ip: "198.51.100.1", exp: Date.now() + TTL_MS })).toString("base64url");
    expect(verifyTicket(`${jahat}.${mac}`, "198.51.100.1")).toBe(false);
  });

  it("exp diperpanjang tanpa tanda tangan baru -> ditolak", () => {
    const mac = signTicket(IP).split(".")[1];
    const jahat = Buffer.from(JSON.stringify({ ip: IP, exp: Date.now() + 10 * 365 * 24 * 3600_000 })).toString("base64url");
    expect(verifyTicket(`${jahat}.${mac}`, IP)).toBe(false);
  });

  it("satu karakter tanda tangan diubah -> ditolak", () => {
    const [encoded, mac] = signTicket(IP).split(".");
    const flipped = (mac[0] === "A" ? "B" : "A") + mac.slice(1);
    expect(verifyTicket(`${encoded}.${flipped}`, IP)).toBe(false);
  });

  it("tanda tangan dari secret lain -> ditolak", () => {
    const asing = forge(JSON.stringify({ ip: IP, exp: Date.now() + TTL_MS }), "secret-penyerang");
    expect(verifyTicket(asing, IP)).toBe(false);
  });

  it("secret diputar setelah tiket terbit -> tiket lama mati", () => {
    const ticket = signTicket(IP);
    process.env.SUBMIT_TICKET_SECRET = "secret-baru-setelah-rotasi";
    expect(verifyTicket(ticket, IP)).toBe(false);
  });

  // Alasan verifyTicket membandingkan byte MENTAH string base64url, bukan hasil decode-nya:
  // decoder base64url Node itu longgar, jadi string berbeda bisa decode ke byte yang sama.
  it("padding/karakter tambahan pada tanda tangan tidak lolos walau decode-nya sama", () => {
    const [encoded, mac] = signTicket(IP).split(".");
    expect(verifyTicket(`${encoded}.${mac}=`, IP)).toBe(false);
    expect(verifyTicket(`${encoded}.${mac}\n`, IP)).toBe(false);
    expect(verifyTicket(`${encoded}. ${mac}`, IP)).toBe(false);
  });
});

describe("verifyTicket dan kedaluwarsa", () => {
  it("masih sah tepat sebelum TTL habis, mati sesudahnya", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-16T10:00:00Z"));
    const ticket = signTicket(IP);

    vi.advanceTimersByTime(TTL_MS - 1000);
    expect(verifyTicket(ticket, IP)).toBe(true);

    vi.advanceTimersByTime(2000);
    expect(verifyTicket(ticket, IP)).toBe(false);
  });

  it("tiket yang kedaluwarsa jauh di masa lalu -> ditolak", () => {
    const kadaluarsa = forge(JSON.stringify({ ip: IP, exp: Date.now() - 1 }));
    expect(verifyTicket(kadaluarsa, IP)).toBe(false);
  });
});

describe("verifyTicket dengan input sampah tidak pernah melempar", () => {
  it.each([
    ["string kosong", ""],
    ["tanpa titik", "bukantiket"],
    ["titik saja", "."],
    ["tiga bagian", "a.b.c"],
    ["banyak titik", "...."],
    ["bagian kiri kosong", ".abc"],
    ["bagian kanan kosong", "abc."],
    ["bukan base64url", "!!!.???"],
    ["JSON web token asli", "eyJhbGciOiJIUzI1NiJ9.eyJhIjoxfQ.c2ln"],
    ["sangat panjang", `${"a".repeat(10_000)}.${"b".repeat(10_000)}`],
  ])("%s -> false", (_nama, input) => {
    expect(verifyTicket(input, IP)).toBe(false);
  });

  it("payload bertanda tangan sah tapi bukan objek -> false, bukan crash", () => {
    // JSON.parse("null") mengembalikan null; membaca field dari null akan melempar
    // kalau tidak dijaga.
    expect(verifyTicket(forge("null"), IP)).toBe(false);
    expect(verifyTicket(forge("123"), IP)).toBe(false);
    expect(verifyTicket(forge('"string"'), IP)).toBe(false);
    expect(verifyTicket(forge("bukan json sama sekali"), IP)).toBe(false);
  });

  it("payload bertanda tangan sah tapi exp bukan angka -> false", () => {
    expect(verifyTicket(forge(JSON.stringify({ ip: IP })), IP)).toBe(false);
    expect(verifyTicket(forge(JSON.stringify({ ip: IP, exp: "9999999999999" })), IP)).toBe(false);
    expect(verifyTicket(forge(JSON.stringify({ ip: IP, exp: null })), IP)).toBe(false);
  });

  it("tanpa secret, tiket yang tadinya sah pun ditolak (fitur mati total)", () => {
    const ticket = signTicket(IP);
    delete process.env.SUBMIT_TICKET_SECRET;
    expect(verifyTicket(ticket, IP)).toBe(false);
  });
});
