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

  it("saat submit masih pending: Back dan Change terkunci, tidak memanggil onBack/onEdit", async () => {
    let resolveFetch!: (r: Response) => void;
    const pending = new Promise<Response>((resolve) => { resolveFetch = resolve; });
    vi.stubGlobal("fetch", vi.fn(() => pending));
    const onBack = vi.fn();
    const onEdit = vi.fn();
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={onEdit} onBack={onBack} onDone={onDone} />);

    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    // Submit sudah in-flight (belum resolve, label berubah jadi "Saving…") -> Back dan Change harus terkunci.
    await waitFor(() => expect((screen.getByRole("button", { name: /saving/i }) as HTMLButtonElement).disabled).toBe(true));

    const backButton = screen.getByRole("button", { name: /back/i }) as HTMLButtonElement;
    const changeButton = screen.getByRole("button", { name: /change/i }) as HTMLButtonElement;
    expect(backButton.disabled).toBe(true);
    expect(changeButton.disabled).toBe(true);

    fireEvent.click(backButton);
    fireEvent.click(changeButton);
    expect(onBack).not.toHaveBeenCalled();
    expect(onEdit).not.toHaveBeenCalled();

    // Bereskan request yang menggantung supaya tidak bocor ke test lain.
    resolveFetch(new Response(JSON.stringify({ ok: true, result: { groundKg: 0, flightKg: 0, hotelKg: 0, totalKg: 0 } }), { status: 200 }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});
