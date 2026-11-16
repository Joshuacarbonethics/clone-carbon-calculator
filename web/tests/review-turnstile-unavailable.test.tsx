import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Review } from "@/src/features/calculator/screens/Review";
import { initialState } from "@/src/features/calculator/state";

const widgetState = vi.hoisted(() => ({
  onVerify: undefined as undefined | ((token: string) => void),
  unavailableOnMount: true,
}));

// Widget bisa dibuat melaporkan unavailable saat mount dan mengekspos solve untuk alur retry.
vi.mock("@/src/features/calculator/components/TurnstileWidget", () => ({
  TurnstileWidget: ({ onVerify, onUnavailable }: { onVerify: (token: string) => void; onUnavailable?: () => void }) => {
    useEffect(() => {
      widgetState.onVerify = onVerify;
      if (widgetState.unavailableOnMount) onUnavailable?.();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  widgetState.onVerify = undefined;
  widgetState.unavailableOnMount = true;
});

function renderReview(onDone = () => {}) {
  render(<Review draft={initialState("").draft} onEdit={() => {}} onAddCategory={() => {}} onBack={() => {}} onDone={onDone} />);
}

/**
 * Widget yang gagal dimuat itu GEJALA, bukan vonis: kalau kill-switch TURNSTILE_REQUIRED=false
 * sedang aktif, submit tetap berhasil walau widget-nya tidak pernah muncul. Karena itu pesannya
 * tidak boleh tampil duluan berdasarkan tebakan -- kalau tampil, tamu disuruh ganti jaringan
 * padahal form-nya baik-baik saja, dan justru batal mengisi.
 */
describe("Review ketika verifikasi keamanan tidak bisa dimuat", () => {
  it("submit tetap berhasil (kill-switch aktif) -> tamu TIDAK melihat peringatan apa pun", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify({ ok: true, result: { totalKg: 1 } }), { status: 200 })));
    const onDone = vi.fn();
    renderReview(onDone);

    fireEvent.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(screen.queryByText(/security check/i)).toBeNull();
  });

  it("submit benar-benar gagal -> pesannya menjelaskan penyebabnya dan menyarankan ganti jaringan", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify({ ok: false, error: "Verification failed" }), { status: 400 })));
    renderReview();

    fireEvent.click(screen.getByRole("button", { name: /submit/i }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/security check/i);
    expect(alert.textContent).toMatch(/network/i);
  });

  it("retry tiket berhenti dan tombol aktif lagi jika widget pengganti juga tidak bisa dimuat", async () => {
    widgetState.unavailableOnMount = false;
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true, ticket: "ticket-baru" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: false, error: "Verification failed" }), { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    renderReview();

    await act(async () => widgetState.onVerify?.("token-awal"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    widgetState.unavailableOnMount = true;
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/security check/i);
    const submit = screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    expect(screen.queryByRole("button", { name: "Calculating…" })).toBeNull();
  });
});
