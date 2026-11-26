import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { callGateway, verifyTurnstile, allow, getAirports, getRateCard, after } = vi.hoisted(() => ({
  callGateway: vi.fn(),
  verifyTurnstile: vi.fn(),
  allow: vi.fn(),
  getAirports: vi.fn(),
  getRateCard: vi.fn(),
  after: vi.fn(),
}));

vi.mock("@/src/lib/gateway", () => ({ callGateway, GatewayError: class extends Error {} }));
vi.mock("@/src/lib/turnstile", () => ({ verifyTurnstile }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "127.0.0.1" }));
vi.mock("@/src/lib/airports", () => ({ getAirports }));
vi.mock("@/src/lib/ratecard-cache", () => ({ getRateCard }));
// Penulisan ke Apps Script dijadwalkan lewat after() -- jalan SETELAH respons dikirim ke tamu,
// jadi tamu tidak menunggu Apps Script sama sekali (lihat submit/route.ts). NextResponse tetap
// yang asli, cuma after() yang diganti supaya tes bisa menangkap lalu memicu callback-nya sendiri.
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after };
});

/** Ambil callback yang didaftarkan ke after() pada request TERAKHIR, lalu jalankan -- mensimulasikan
 * platform benar-benar mengeksekusinya setelah respons terkirim. */
async function flushBackgroundStage() {
  expect(after).toHaveBeenCalledTimes(1);
  await after.mock.calls[0][0]();
}

// submitTicket SENGAJA tidak di-mock: yang diuji justru bahwa tiket asli menggantikan
// panggilan ke Cloudflare, dan bahwa tiket cacat benar-benar jatuh ke jalur lama.
import { maxDuration, POST } from "@/app/api/submit/route";
import { buildRateCard } from "@/src/lib/ratecard";
import { signTicket } from "@/src/lib/submitTicket";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

// clientIp di-mock ke nilai tetap di atas; tiket harus dikunci ke IP yang sama.
const IP = "127.0.0.1";
const TICKET_SECRET = "rahasia-uji-yang-cukup-panjang";

const CGK = { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" };
const SIN = { iata: "SIN", name: "Changi", city: "Singapore", country: "Singapore", lat: 1.36442, lng: 103.991531, type: "large_airport" };

const payload = {
  event: "",
  name: "Guest",
  email: "guest@example.com",
  guestCategory: "Peserta",
  ground: [{
    mode: "car", choice: "petrol",
    originTyped: "a", originLabel: "A", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "b", destinationLabel: "B", destinationLatLng: { lat: -6.3, lng: 106.8 },
    oneWayKm: 10, distanceSource: "maps",
  }],
  flights: [],
  hotels: [],
};

const req = (body: unknown) =>
  new Request("http://localhost/api/submit", { method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
  process.env.SUBMIT_TICKET_SECRET = TICKET_SECRET;
  callGateway.mockReset();
  verifyTurnstile.mockReset();
  allow.mockReset();
  allow.mockReturnValue(true);
  getAirports.mockReset();
  getAirports.mockResolvedValue([CGK, SIN]);
  getRateCard.mockReset();
  getRateCard.mockResolvedValue({ ...buildRateCard(RATE_CARD_ROWS), source: "live" });
  after.mockReset();
});

afterEach(() => {
  delete process.env.SUBMIT_TICKET_SECRET;
  vi.useRealTimers();
});

describe("POST /api/submit", () => {
  it("memberi lima timeout gateway penuh ruang untuk selesai di Fluid Compute", () => {
    expect(maxDuration).toBe(300);
  });

  it("rate limit terlampaui -> 429, verifyTurnstile dan gateway tidak dipanggil", async () => {
    allow.mockReturnValue(false);
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, error: "Too many requests" });
    expect(verifyTurnstile).not.toHaveBeenCalled();
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("token Turnstile salah -> 400, gateway tidak dipanggil", async () => {
    verifyTurnstile.mockResolvedValue("fail");
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "x", payload }));
    expect(res.status).toBe(400);
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("honeypot terisi -> diabaikan tanpa menyimpan", async () => {
    const res = await POST(req({ honeypot: "bot", payload }));
    expect(await res.json()).toMatchObject({ ok: true, ignored: true });
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("payload tidak valid -> 422", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    const res = await POST(req({ turnstileToken: "ok", payload: { ...payload, email: "bukan-email" } }));
    expect(res.status).toBe(422);
  });

  // Important 3 (review paket staging): satu kiriman jadi satu sel JSON di tab Staging,
  // dan sel Google Sheets dibatasi 50.000 karakter -- tanpa batas item ini, kiriman yang
  // sangat besar bisa gagal ditulis, atau lebih buruk, gagal diproses belakangan padahal
  // tamu sudah terlanjur diberi tahu "berhasil".
  it("lebih dari 50 trip darat dalam satu kiriman -> 422, bukan lolos ke gateway", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    const kebanyakan = { ...payload, ground: Array(51).fill(payload.ground[0]) };
    const res = await POST(req({ turnstileToken: "ok", payload: kebanyakan }));
    expect(res.status).toBe(422);
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("balas 200 ke tamu SEBELUM menulis ke Apps Script, lalu stage terjadi di background lewat after()", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(200);
    // Belum ditulis sama sekali -- ini intinya optimistic: tamu tidak menunggu Apps Script.
    expect(callGateway).not.toHaveBeenCalled();

    await flushBackgroundStage();
    expect(callGateway).toHaveBeenCalledTimes(1);
    const [action, body] = callGateway.mock.calls[0];
    expect(action).toBe("stage");
    expect(body.rows).toHaveLength(1);
    expect(body.summary).toHaveLength(14);
  });

  // Payload UI baru (branch feat/onboarding-ui-redesign): phoneNumber + organization,
  // TANPA guestCategory. Harus tetap lolos lewat data layer yang sama di main.
  it("payload baru (phoneNumber + organization, tanpa guestCategory) -> row 44/14 kolom, urutan kolom benar", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });
    const withoutGuestCategory = { ...payload };
    delete (withoutGuestCategory as Record<string, unknown>).guestCategory;
    const newFormatPayload = { ...withoutGuestCategory, phoneNumber: "+62 812-345-678", organization: "CarbonEthics" };
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload: newFormatPayload }));
    expect(res.status).toBe(200);
    await flushBackgroundStage();
    const [, body] = callGateway.mock.calls[0];
    expect(body.summary).toHaveLength(14);
    expect(body.summary.slice(0, 8)).toEqual(["abcdefgh", body.summary[1], "", "Guest", "guest@example.com", "", "+62 812-345-678", "CarbonEthics"]);
    for (const row of body.rows) {
      expect(row).toHaveLength(44);
      expect(row.slice(0, 8)).toEqual(["abcdefgh", row[1], "", "Guest", "guest@example.com", "", "+62 812-345-678", "CarbonEthics"]);
    }
  });

  // Optimistic: tamu TIDAK disuruh isi ulang apa pun kalau Apps Script gagal -- retry jadi
  // urusan background sepenuhnya. Tamu selalu dapat 200 begitu input & verifikasi lolos;
  // kegagalan tulis (bahkan setelah semua retry) tidak pernah sampai ke tamu, cuma dicatat di log.
  //
  // 5 percobaan, bukan 3: mode gagal yang paling sering terukur itu rebutan lock Apps Script
  // yang sesaat (stage berbagi lock dengan trigger flushStaging-nya sendiri). Jendela retry yang
  // lebih panjang menukar beberapa detik kerja background -- yang tamu tidak pernah tunggu --
  // dengan kiriman yang tidak hilang diam-diam.
  it("gateway terus gagal di background -> tamu tetap 200, retry 5x sendiri lalu menyerah dengan log (bukan 502 ke tamu)", async () => {
    vi.useFakeTimers();
    verifyTurnstile.mockResolvedValue("pass");
    callGateway.mockRejectedValue(new Error("down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, submissionId: "abcdefgh" });

    // Jeda antar percobaan dilewati pakai timer palsu supaya tes tidak ikut menunggu detik nyata.
    const flushed = flushBackgroundStage();
    await vi.advanceTimersByTimeAsync(60_000);
    await flushed;

    expect(callGateway).toHaveBeenCalledTimes(5);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("total kiriman browser diabaikan, hasil dihitung ulang di server", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload: { ...payload, totalKg: 0 } }));
    const json = await res.json();
    // 10 km x 2 leg x 1,62e-4 tCO2e = 3,24 kg mentah -> 3,2 kg setelah dibulatkan.
    // Respons SENGAJA memakai angka yang sudah dibulatkan, sama dengan yang masuk sheet.
    expect(json.result.totalKg).toBe(3.2);
  });

  // M-1: layar Result tidak boleh menampilkan total yang berbeda dari baris Submissions,
  // dan bagian-bagiannya harus menjumlah persis ke totalnya (cross-foot), sama seperti
  // baris sheet-nya sendiri.
  it("result yang dikembalikan = angka yang ditulis ke sheet, dan cross-foot persis", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });
    const withEverything = {
      ...payload,
      flights: [{ from: "CGK", to: "SIN", cabinClass: "Economy" }],
      hotels: [{ star: 4, rooms: 1, nights: 2 }],
    };
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload: withEverything }));
    const json = await res.json();
    const { groundKg, flightKg, hotelKg, totalKg } = json.result;
    expect(totalKg).toBe(groundKg + flightKg + hotelKg);
    await flushBackgroundStage();
    const summary = callGateway.mock.calls[0][1].summary as number[];
    expect([groundKg, flightKg, hotelKg, totalKg]).toEqual([summary[8], summary[9], summary[10], summary[11]]);
  });

  // I-3: getAirports() hanya dibutuhkan untuk segmen pesawat, tidak punya fallback snapshot,
  // dan lemparannya dulu tidak tertangkap route ini.
  it("kiriman tanpa penerbangan tidak memanggil getAirports sama sekali, walau getAirports rusak", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });
    getAirports.mockRejectedValue(new Error("gateway bandara mati"));
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(200);
    expect(getAirports).not.toHaveBeenCalled();
  });

  it("kiriman dengan penerbangan saat getAirports gagal -> 503 terkendali, bukan 500 mentah", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    getAirports.mockRejectedValue(new Error("gateway bandara mati"));
    const withFlight = { ...payload, ground: [], flights: [{ from: "CGK", to: "SIN", cabinClass: "Economy" }] };
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload: withFlight }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, error: "Service temporarily unavailable" });
    expect(callGateway).not.toHaveBeenCalled();
  });

  it("getRateCard gagal total -> 503 terkendali", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    getRateCard.mockRejectedValue(new Error("rate card mati"));
    const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));
    expect(res.status).toBe(503);
    expect(callGateway).not.toHaveBeenCalled();
  });

  // Task 8 review: computeSubmission bisa lolos zod (mis. panjang IATA benar) tapi
  // MELEMPAR saat lookup semantik gagal (bandara tak dikenal). Endpoint ini adalah
  // titik pertama input publik mencapai fungsi itu -- pastikan lemparannya jadi
  // 422 terkendali, bukan 500 tak tertangani yang mengaburkan status penyimpanan.
  it("computeSubmission menolak input yang lolos schema (bandara tidak dikenal) -> 422, bukan 500, gateway tidak dipanggil", async () => {
    verifyTurnstile.mockResolvedValue("pass");
    const withUnknownAirport = {
      ...payload,
      ground: [],
      // "ZZZ" lolos zod (panjangnya 3) tapi tidak ada di tabel bandara.
      flights: [{ from: "ZZZ", to: "SIN", cabinClass: "Economy" }],
    };
    const res = await POST(req({ turnstileToken: "ok", payload: withUnknownAirport }));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ ok: false, error: "Invalid input" });
    expect(callGateway).not.toHaveBeenCalled();
  });
});

describe("POST /api/submit — tiket pre-verifikasi", () => {
  // Di semua tes "tiket sah", verifyTurnstile dibuat MENOLAK. Jadi respons 200 hanya mungkin
  // datang dari tiket: kalau route sampai menanyakan Cloudflare, tesnya gagal.
  describe("tiket sah -> Cloudflare tidak ditanya sama sekali", () => {
    beforeEach(() => {
      verifyTurnstile.mockResolvedValue("fail");
      callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });
    });

    it("tersimpan tanpa satu pun panggilan verifyTurnstile", async () => {
      const res = await POST(req({ submissionId: "abcdefgh", ticket: signTicket(IP), payload }));
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ ok: true });
      expect(verifyTurnstile).not.toHaveBeenCalled();
      await flushBackgroundStage();
      expect(callGateway).toHaveBeenCalledTimes(1);
    });

    it("token mentah yang ikut terkirim tidak membuat Cloudflare ditanya (|| short-circuit)", async () => {
      const res = await POST(req({ submissionId: "abcdefgh", ticket: signTicket(IP), turnstileToken: "token-basi", payload }));
      expect(res.status).toBe(200);
      expect(verifyTurnstile).not.toHaveBeenCalled();
    });

    it("tiket tidak melewati validasi payload: input jelek tetap 422", async () => {
      const res = await POST(req({ ticket: signTicket(IP), payload: { ...payload, email: "bukan-email" } }));
      expect(res.status).toBe(422);
      expect(callGateway).not.toHaveBeenCalled();
    });

    it("tiket tidak melewati honeypot: bot tetap diabaikan tanpa menyimpan", async () => {
      const res = await POST(req({ ticket: signTicket(IP), honeypot: "bot", payload }));
      expect(await res.json()).toMatchObject({ ok: true, ignored: true });
      expect(callGateway).not.toHaveBeenCalled();
    });

    it("tiket tidak melewati rate limit: tetap 429", async () => {
      allow.mockReturnValue(false);
      const res = await POST(req({ ticket: signTicket(IP), payload }));
      expect(res.status).toBe(429);
      expect(callGateway).not.toHaveBeenCalled();
    });
  });

  describe("tiket tidak sah -> jatuh ke jalur lama (token mentah diperiksa sekarang)", () => {
    beforeEach(() => {
      callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });
    });

    it("tiket dirusak + token sah -> Cloudflare ditanya, kiriman tetap tersimpan", async () => {
      verifyTurnstile.mockResolvedValue("pass");
      const rusak = signTicket(IP).slice(0, -3) + "xxx";
      const res = await POST(req({ submissionId: "abcdefgh", ticket: rusak, turnstileToken: "ok", payload }));
      expect(res.status).toBe(200);
      expect(verifyTurnstile).toHaveBeenCalledTimes(1);
      expect(verifyTurnstile).toHaveBeenCalledWith("ok", IP);
      await flushBackgroundStage();
      expect(callGateway).toHaveBeenCalledTimes(1);
    });

    it("tiket kedaluwarsa + token sah -> fallback berhasil", async () => {
      // Hanya Date yang dipalsukan: setTimeout retry route ini dibiarkan nyata.
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-09-16T10:00:00Z"));
      const ticket = signTicket(IP);
      vi.setSystemTime(new Date("2026-09-16T10:11:00Z")); // TTL tiket 10 menit

      verifyTurnstile.mockResolvedValue("pass");
      const res = await POST(req({ submissionId: "abcdefgh", ticket, turnstileToken: "ok", payload }));
      expect(res.status).toBe(200);
      expect(verifyTurnstile).toHaveBeenCalledTimes(1);
    });

    it("tiket sah tapi milik IP lain -> fallback, bukan lolos begitu saja", async () => {
      verifyTurnstile.mockResolvedValue("pass");
      const res = await POST(req({ submissionId: "abcdefgh", ticket: signTicket("198.51.100.1"), turnstileToken: "ok", payload }));
      expect(res.status).toBe(200);
      expect(verifyTurnstile).toHaveBeenCalledWith("ok", IP);
    });

    it("tiket milik IP lain TANPA token sah -> 400, tidak tersimpan", async () => {
      verifyTurnstile.mockResolvedValue("fail");
      const res = await POST(req({ ticket: signTicket("198.51.100.1"), payload }));
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ ok: false, error: "Verification failed" });
      expect(callGateway).not.toHaveBeenCalled();
    });

    it("tiket sampah tanpa token -> 400, Cloudflare ditanya dengan token kosong", async () => {
      verifyTurnstile.mockResolvedValue("fail");
      const res = await POST(req({ ticket: "sampah.sekali", payload }));
      expect(res.status).toBe(400);
      expect(verifyTurnstile).toHaveBeenCalledWith("", IP);
      expect(callGateway).not.toHaveBeenCalled();
    });

    it("tanpa SUBMIT_TICKET_SECRET, tiket yang tadinya sah diabaikan dan token dipakai", async () => {
      const ticket = signTicket(IP);
      delete process.env.SUBMIT_TICKET_SECRET;
      verifyTurnstile.mockResolvedValue("pass");
      const res = await POST(req({ submissionId: "abcdefgh", ticket, turnstileToken: "ok", payload }));
      expect(res.status).toBe(200);
      expect(verifyTurnstile).toHaveBeenCalledTimes(1);
    });
  });

  // Audit pra-event: verifikasi bot tidak boleh jadi satu-satunya hal yang menjatuhkan seluruh
  // acara. Dua katup dipasang di sini -- satu otomatis (gangguan jaringan ke Cloudflare), satu
  // manual (kill-switch yang berlaku sesudah deployment baru di Vercel).
  describe("ketahanan verifikasi saat Cloudflare bermasalah", () => {
    afterEach(() => {
      delete process.env.TURNSTILE_REQUIRED;
    });

    // Gerbangnya GAGAL-TERTUTUP, termasuk saat Cloudflare tidak terjangkau. Melewatkannya
    // otomatis akan mematikan proteksi bot selama seluruh gangguan tanpa ada yang memutuskan,
    // dan baris spam yang masuk mengotori dataset yang diaudit. Satu-satunya jalan keluar
    // adalah kill-switch TURNSTILE_REQUIRED=false yang dibalik manusia secara sadar.
    //
    // Penting: "unreachable" TIDAK menutup skenario yang paling mungkin terjadi di event
    // (firewall venue memblokir browser tamu -> tamu tidak punya token -> verdict "fail"),
    // jadi fail-open di sini nyaris tidak membeli ketahanan apa pun.
    it("Cloudflare tidak terjangkau -> tetap ditolak (gagal-tertutup), tidak di-stage", async () => {
      verifyTurnstile.mockResolvedValue("unreachable");
      const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

      const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "ok", payload }));

      expect(res.status).toBe(400);
      expect(callGateway).not.toHaveBeenCalled();
      // Tetap dibedakan dari "Cloudflare bilang kamu bot": operator butuh tahu penyebabnya
      // supaya bisa memutuskan apakah kill-switch perlu dibalik.
      expect(consoleWarn).toHaveBeenCalled();
      consoleWarn.mockRestore();
    });

    it("penilaian 'fail' dari Cloudflare tetap ditolak -- katupnya cuma untuk gangguan, bukan untuk bot", async () => {
      verifyTurnstile.mockResolvedValue("fail");
      const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "x", payload }));
      expect(res.status).toBe(400);
      expect(callGateway).not.toHaveBeenCalled();
    });

    it('TURNSTILE_REQUIRED="false" -> verifikasi dilewati total, Cloudflare tidak ditanya sama sekali', async () => {
      process.env.TURNSTILE_REQUIRED = "false";
      callGateway.mockResolvedValue({ staged: true, submissionId: "abcdefgh" });

      const res = await POST(req({ submissionId: "abcdefgh", payload }));

      expect(res.status).toBe(200);
      expect(verifyTurnstile).not.toHaveBeenCalled();
      await flushBackgroundStage();
      expect(callGateway).toHaveBeenCalledTimes(1);
    });

    it("TURNSTILE_REQUIRED tidak di-set -> verifikasi tetap wajib (default aman)", async () => {
      verifyTurnstile.mockResolvedValue("fail");
      const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "x", payload }));
      expect(res.status).toBe(400);
    });

    it('TURNSTILE_REQUIRED="true" -> verifikasi wajib, sama seperti tidak di-set', async () => {
      process.env.TURNSTILE_REQUIRED = "true";
      verifyTurnstile.mockResolvedValue("fail");
      const res = await POST(req({ submissionId: "abcdefgh", turnstileToken: "x", payload }));
      expect(res.status).toBe(400);
    });
  });
});
