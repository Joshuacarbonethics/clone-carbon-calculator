import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Review } from "@/src/features/calculator/screens/Review";
import { initialState } from "@/src/features/calculator/state";

// Widget asli memanggil onVerify dari callback Turnstile, TIDAK pernah saat render; stub yang
// memanggilnya di badan render memicu setState-in-render dan peringatan React yang menyesatkan.
vi.mock("@/src/features/calculator/components/TurnstileWidget", () => ({
  TurnstileWidget: ({ onVerify }: { onVerify: (t: string) => void }) => {
    useEffect(() => onVerify("token-uji"), []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  },
}));

/**
 * Stub fetch yang SADAR URL. Layar Review melakukan pre-verifikasi sendiri (POST ke
 * /api/verify-turnstile begitu widget mengirim token), jadi satu stub yang membalas objek
 * Response yang SAMA untuk semua URL tidak aman: body Response sekali baca, dan pemanggil
 * kedua akan melempar "Body is unusable". Pre-verifikasi di sini sengaja membalas tanpa
 * `ticket` supaya tes-tes ini tetap menguji jalur token mentah seperti semula.
 */
function stubFetch(onSubmit: () => Promise<Response> | Response) {
  vi.stubGlobal("fetch", vi.fn((url: string) =>
    String(url).includes("/api/verify-turnstile")
      ? Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      : Promise.resolve(onSubmit()),
  ));
}

afterEach(() => vi.unstubAllGlobals());

describe("Review", () => {
  it("menampilkan empat data profil baru tanpa guest category lama", () => {
    stubFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const draft = initialState("").draft;
    draft.data = {
      ...draft.data,
      name: "Budi",
      email: "budi@example.com",
      phoneNumber: "+62 812 3456",
      organization: "CarbonEthics",
      guestCategory: undefined,
    };
    render(<Review draft={draft} onEdit={() => {}} onBack={() => {}} onDone={() => {}} />);

    for (const value of ["Budi", "budi@example.com", "+62 812 3456", "CarbonEthics"]) {
      expect(screen.getByText(value)).toBeDefined();
    }
    expect(screen.queryByText(/Participant|VIP/)).toBeNull();
  });

  it("gagal simpan: tampilkan Not saved yet dan JANGAN pindah ke hasil", async () => {
    stubFetch(() => new Response(JSON.stringify({ ok: false, error: "Not saved yet" }), { status: 502 }));
    const onDone = vi.fn();
    const draft = initialState("").draft;
    render(<Review draft={draft} onEdit={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(screen.getByText(/not saved yet/i)).toBeDefined());
    expect(onDone).not.toHaveBeenCalled();
  });

  it("berhasil: meneruskan hasil dari server", async () => {
    const result = { groundKg: 1, flightKg: 2, hotelKg: 3, totalKg: 6 };
    stubFetch(() => new Response(JSON.stringify({ ok: true, result }), { status: 200 }));
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(result));
  });

  it("saat submit masih pending: Back dan Change terkunci, tidak memanggil onBack/onEdit", async () => {
    let resolveFetch!: (r: Response) => void;
    const pending = new Promise<Response>((resolve) => { resolveFetch = resolve; });
    stubFetch(() => pending);
    const onBack = vi.fn();
    const onEdit = vi.fn();
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={onEdit} onBack={onBack} onDone={onDone} />);

    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    // Submit sudah in-flight (belum resolve, label berubah jadi "Calculating…") -> Back dan Change harus terkunci.
    await waitFor(() => expect((screen.getByRole("button", { name: /calculating/i }) as HTMLButtonElement).disabled).toBe(true));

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
