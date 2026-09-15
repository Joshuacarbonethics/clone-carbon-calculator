import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Review } from "@/src/features/calculator/screens/Review";
import { initialState } from "@/src/features/calculator/state";

vi.mock("@/src/features/calculator/components/TurnstileWidget", () => ({
  TurnstileWidget: ({ onVerify }: { onVerify: (t: string) => void }) => {
    onVerify("token-uji");
    return null;
  },
}));

afterEach(() => vi.unstubAllGlobals());

describe("Review", () => {
  it("gagal simpan: tampilkan Not saved yet dan JANGAN pindah ke hasil", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: false, error: "Not saved yet" }), { status: 502 })));
    const onDone = vi.fn();
    const draft = initialState("").draft;
    render(<Review draft={draft} onEdit={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(screen.getByText(/not saved yet/i)).toBeDefined());
    expect(onDone).not.toHaveBeenCalled();
  });

  it("berhasil: meneruskan hasil dari server", async () => {
    const result = { groundKg: 1, flightKg: 2, hotelKg: 3, totalKg: 6 };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, result }), { status: 200 })));
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(result));
  });
});
