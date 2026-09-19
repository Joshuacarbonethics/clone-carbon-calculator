import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Review } from "@/src/features/calculator/screens/Review";
import { initialState } from "@/src/features/calculator/state";

/**
 * Widget Turnstile diganti stub yang MENYIMPAN callback-nya alih-alih langsung memanggilnya,
 * supaya tiap tes bisa menentukan SENDIRI kapan token tiba -- termasuk skenario "tamu menekan
 * Submit sebelum pre-verifikasi selesai", yang justru jadi inti jalur fallback.
 */
const widget = vi.hoisted(() => ({ onVerify: undefined as ((t: string) => void) | undefined }));

vi.mock("@/src/features/calculator/components/TurnstileWidget", () => ({
  TurnstileWidget: ({ onVerify }: { onVerify: (t: string) => void }) => {
    widget.onVerify = onVerify;
    return null;
  },
}));

const RESULT = { groundKg: 1, flightKg: 2, hotelKg: 3, totalKg: 6 };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

interface SubmitBody {
  submissionId?: string;
  ticket?: string;
  turnstileToken?: string;
  honeypot?: string;
  payload?: unknown;
}

/** fetch stub yang memisahkan /api/verify-turnstile dari /api/submit dan merekam body keduanya. */
function setupFetch(opts: { preVerify?: () => Promise<Response>; submit?: () => Promise<Response> } = {}) {
  const preVerifyBodies: { token?: unknown }[] = [];
  const submitBodies: SubmitBody[] = [];
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (String(url).includes("/api/verify-turnstile")) {
      preVerifyBodies.push(body);
      return opts.preVerify ? opts.preVerify() : Promise.resolve(json({ ok: true, ticket: "TIKET-1" }));
    }
    submitBodies.push(body);
    return opts.submit ? opts.submit() : Promise.resolve(json({ ok: true, result: RESULT }));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { preVerifyBodies, submitBodies };
}

/** Balasan berurutan: panggilan ke-n mengambil item ke-n. */
function seq(...responses: Response[]) {
  let i = 0;
  return () => Promise.resolve(responses[Math.min(i++, responses.length - 1)]);
}

const renderReview = (onDone = vi.fn()) => {
  render(<Review draft={initialState("").draft} onEdit={() => {}} onAddCategory={() => {}} onBack={() => {}} onDone={onDone} />);
  return onDone;
};

const sendToken = async (t: string) => {
  await act(async () => {
    widget.onVerify!(t);
  });
};

const clickSubmit = () => fireEvent.click(screen.getByRole("button", { name: /submit/i }));

beforeEach(() => {
  widget.onVerify = undefined;
});

afterEach(() => vi.unstubAllGlobals());

describe("Review — pre-verifikasi Turnstile", () => {
  it("widget mengirim token -> menembak /api/verify-turnstile dengan token itu", async () => {
    const { preVerifyBodies } = setupFetch();
    renderReview();
    await sendToken("tok-1");
    expect(preVerifyBodies).toEqual([{ token: "tok-1" }]);
  });

  it("tiket tersimpan lalu dikirim ke /api/submit menggantikan token mentah", async () => {
    const { submitBodies } = setupFetch();
    const onDone = renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(RESULT));

    expect(submitBodies).toHaveLength(1);
    expect(submitBodies[0]).toMatchObject({ ticket: "TIKET-1" });
    // Ada tiket -> token mentah TIDAK ikut dikirim, supaya server tak punya alasan
    // menelepon Cloudflare.
    expect(submitBodies[0].turnstileToken).toBeUndefined();
  });

  it("token yang SAMA datang dua kali tidak ditukar ulang (token Turnstile sekali pakai)", async () => {
    const { preVerifyBodies } = setupFetch();
    renderReview();
    await sendToken("tok-1");
    await sendToken("tok-1");
    expect(preVerifyBodies).toHaveLength(1);
  });

  it("token BARU menukar ulang dan tiket terbaru yang dipakai", async () => {
    const { preVerifyBodies, submitBodies } = setupFetch({
      preVerify: seq(json({ ok: true, ticket: "TIKET-1" }), json({ ok: true, ticket: "TIKET-2" })),
    });
    const onDone = renderReview();

    await sendToken("tok-1");
    await sendToken("tok-2");
    expect(preVerifyBodies).toEqual([{ token: "tok-1" }, { token: "tok-2" }]);

    clickSubmit();
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(submitBodies[0]).toMatchObject({ ticket: "TIKET-2" });
  });

  it("token kedaluwarsa ('') tidak menembak jaringan dan membuang tiket yang sudah ada", async () => {
    const { preVerifyBodies, submitBodies } = setupFetch();
    const onDone = renderReview();

    await sendToken("tok-1");
    await sendToken(""); // expired-callback widget
    expect(preVerifyBodies).toHaveLength(1);

    clickSubmit();
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(submitBodies[0].ticket).toBeUndefined();
    expect(submitBodies[0].turnstileToken).toBe("");
  });
});

describe("Review — fallback ke jalur lama", () => {
  it("klik Submit SEBELUM pre-verifikasi selesai tetap menyelesaikan kiriman pakai token mentah", async () => {
    let lepas!: () => void;
    const tertahan = new Promise<Response>((resolve) => {
      lepas = () => resolve(json({ ok: true, ticket: "TIKET-1" }));
    });
    const { submitBodies } = setupFetch({ preVerify: () => tertahan });
    const onDone = renderReview();

    await sendToken("tok-1"); // pre-verifikasi menggantung
    clickSubmit();

    // Yang dibuktikan di sini: kiriman benar-benar SELESAI (bukan sekadar tidak membawa tiket).
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(RESULT));
    expect(submitBodies).toHaveLength(1);
    expect(submitBodies[0]).toMatchObject({ turnstileToken: "tok-1" });
    expect(submitBodies[0].ticket).toBeUndefined();

    // Bereskan pre-verifikasi yang masih menggantung supaya setTicket-nya tidak mendarat
    // di luar act() dan bocor ke tes lain.
    await act(async () => {
      lepas();
      await tertahan;
    });
  });

  it("pre-verifikasi gagal di jaringan -> tidak ada error yang ditampilkan, submit tetap berhasil", async () => {
    const { submitBodies } = setupFetch({ preVerify: () => Promise.reject(new Error("offline")) });
    const onDone = renderReview();

    await sendToken("tok-1");
    // Kegagalan pre-verifikasi SENGAJA disembunyikan: tamu belum mencoba mengirim apa pun.
    expect(screen.queryByRole("alert")).toBeNull();

    clickSubmit();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(RESULT));
    expect(submitBodies[0]).toMatchObject({ turnstileToken: "tok-1" });
  });

  it("pre-verifikasi ditolak server (400) -> tidak ada tiket, submit pakai token mentah", async () => {
    const { submitBodies } = setupFetch({ preVerify: () => Promise.resolve(json({ ok: false, error: "Verification failed" }, 400)) });
    const onDone = renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(submitBodies[0]).toMatchObject({ turnstileToken: "tok-1" });
    expect(submitBodies[0].ticket).toBeUndefined();
  });

  // Bentuk balasan saat SUBMIT_TICKET_SECRET belum diisi di server: ok:true tapi tanpa tiket.
  it("server membalas ok:true tanpa tiket -> submit pakai token mentah", async () => {
    const { submitBodies } = setupFetch({ preVerify: () => Promise.resolve(json({ ok: true })) });
    const onDone = renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(submitBodies[0]).toMatchObject({ turnstileToken: "tok-1" });
    expect(submitBodies[0].ticket).toBeUndefined();
  });
});

describe("Review — reset Turnstile membuang tiket", () => {
  it("submit gagal -> tiket ikut dibuang, percobaan berikutnya tidak memakai tiket lama", async () => {
    const { submitBodies } = setupFetch({
      submit: seq(json({ ok: false, error: "Not saved yet" }, 502), json({ ok: true, result: RESULT })),
    });
    const onDone = renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(screen.getByRole("alert")).toBeDefined());
    expect(submitBodies[0]).toMatchObject({ ticket: "TIKET-1" });

    // Tanpa pembuangan tiket, percobaan ulang bisa mengesahkan DIRINYA SENDIRI dengan tiket
    // dari solve sebelumnya -- tamu tak perlu benar-benar menyelesaikan tantangan baru.
    clickSubmit();
    await waitFor(() => expect(submitBodies).toHaveLength(2));
    expect(submitBodies[1].ticket).toBeUndefined();
    expect(submitBodies[1].turnstileToken).toBe("");
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(RESULT));
  });

  it("pre-verifikasi yang mendarat SETELAH reset diabaikan (penjaga verifySeq)", async () => {
    let lepas!: () => void;
    const tertahan = new Promise<Response>((resolve) => {
      lepas = () => resolve(json({ ok: true, ticket: "TIKET-BASI" }));
    });
    const { submitBodies } = setupFetch({
      preVerify: () => tertahan,
      submit: seq(json({ ok: false, error: "Not saved yet" }, 502), json({ ok: true, result: RESULT })),
    });
    renderReview();

    await sendToken("tok-1"); // pre-verifikasi menggantung
    clickSubmit();
    await waitFor(() => expect(screen.getByRole("alert")).toBeDefined()); // gagal -> resetTurnstile

    // Balasan basi baru mendarat SEKARANG, setelah widget di-reset.
    await act(async () => {
      lepas();
      await tertahan;
    });

    clickSubmit();
    await waitFor(() => expect(submitBodies).toHaveLength(2));
    expect(submitBodies[1].ticket).toBeUndefined();
  });

  it("setelah reset, token baru dari widget menghasilkan tiket baru yang dipakai submit", async () => {
    const { submitBodies } = setupFetch({
      preVerify: seq(json({ ok: true, ticket: "TIKET-1" }), json({ ok: true, ticket: "TIKET-2" })),
      submit: seq(json({ ok: false, error: "Not saved yet" }, 502), json({ ok: true, result: RESULT })),
    });
    const onDone = renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(screen.getByRole("alert")).toBeDefined());

    // Widget di-remount (key bertambah) lalu mengirim token hasil tantangan baru.
    await sendToken("tok-2");
    clickSubmit();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(RESULT));
    expect(submitBodies[1]).toMatchObject({ ticket: "TIKET-2" });
  });
});

// Review paket ini (Important #1): tiket terikat IP saat pre-verifikasi (lihat submitTicket.ts).
// Tamu yang IP-nya berubah sebelum klik Submit (jaringan seluler, proxy korporat) akan ditolak
// di pengecekan IP itu -- SEBELUM tiket ada, perubahan IP semacam ini tidak pernah menggagalkan
// submit sama sekali. Jadi kegagalan verifikasi yang memakai tiket dicoba ulang SEKALI secara
// otomatis dengan solve baru, sebelum tamu melihat error apa pun.
describe("Review — retry otomatis saat tiket ditolak /api/submit", () => {
  it("400 Verification failed dengan tiket -> retry sekali otomatis pakai token baru, tidak ada error yang tampil", async () => {
    const { submitBodies } = setupFetch({
      submit: seq(json({ ok: false, error: "Verification failed" }, 400), json({ ok: true, result: RESULT })),
    });
    const onDone = renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(submitBodies).toHaveLength(1));
    expect(submitBodies[0]).toMatchObject({ ticket: "TIKET-1" });

    // Retry senyap sedang menunggu solve baru -- tidak ada error yang tampil, tombol tetap
    // menunjukkan sedang berjalan (bukan berkedip balik ke "Submit").
    expect(screen.queryByRole("alert")).toBeNull();
    expect((screen.getByRole("button", { name: /calculating/i }) as HTMLButtonElement).disabled).toBe(true);

    // Widget di-remount (key bertambah) lalu mengirim token hasil solve baru -- dipakai LANGSUNG
    // sebagai token mentah, tidak menunggu pre-verifikasinya sendiri kelar dulu.
    await sendToken("tok-2");
    await waitFor(() => expect(submitBodies).toHaveLength(2));
    expect(submitBodies[1]).toMatchObject({ turnstileToken: "tok-2" });
    expect(submitBodies[1].ticket).toBeUndefined();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(RESULT));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("retry otomatis juga gagal -> error baru ditampilkan, tidak ada percobaan ketiga", async () => {
    const { submitBodies } = setupFetch({
      submit: seq(
        json({ ok: false, error: "Verification failed" }, 400),
        json({ ok: false, error: "Verification failed" }, 400),
      ),
    });
    renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(submitBodies).toHaveLength(1));
    expect(screen.queryByRole("alert")).toBeNull();

    // Percobaan kedua ini TANPA tiket (belum sempat pre-verifikasi), jadi kegagalannya --
    // walau pesannya sama -- tidak memicu retry lagi (usedTicket sudah false).
    await sendToken("tok-2");
    await waitFor(() => expect(submitBodies).toHaveLength(2));
    await waitFor(() => expect(screen.getByRole("alert")).toBeDefined());
  });

  it("kegagalan yang BUKAN soal verifikasi (gateway down, 502) tidak memicu retry senyap -- error tampil langsung", async () => {
    const { submitBodies } = setupFetch({
      submit: () => Promise.resolve(json({ ok: false, error: "Not saved yet" }, 502)),
    });
    renderReview();

    await sendToken("tok-1");
    clickSubmit();
    await waitFor(() => expect(screen.getByRole("alert")).toBeDefined());
    // Tepat satu percobaan -- solve Turnstile baru tidak akan memperbaiki gateway yang mati,
    // jadi tidak ada gunanya menunda error ini demi retry.
    expect(submitBodies).toHaveLength(1);
  });
});
