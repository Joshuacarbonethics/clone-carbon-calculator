import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Review } from "@/src/features/calculator/screens/Review";
import { initialState } from "@/src/features/calculator/state";

// Widget melaporkan dirinya tidak tersedia (skrip Cloudflare diblok/tidak termuat).
vi.mock("@/src/features/calculator/components/TurnstileWidget", () => ({
  TurnstileWidget: ({ onUnavailable }: { onUnavailable?: () => void }) => {
    useEffect(() => onUnavailable?.(), []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  },
}));

afterEach(() => vi.unstubAllGlobals());

function renderReview(onDone = () => {}) {
  render(<Review draft={initialState("").draft} onEdit={() => {}} onBack={() => {}} onDone={onDone} />);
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
});
