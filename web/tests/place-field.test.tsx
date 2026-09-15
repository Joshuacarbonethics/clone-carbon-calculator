import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PlaceField } from "@/src/features/calculator/components/PlaceField";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PlaceField Enter key while loading (Fix 2)", () => {
  it("menekan Enter lagi selagi request pertama masih loading tidak memicu request /api/geocode kedua", async () => {
    let resolveFirst!: (r: Response) => void;
    const first = new Promise<Response>((res) => { resolveFirst = res; });
    const fetchMock = vi.fn(() => first);
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    const input = screen.getByLabelText("From");

    fireEvent.change(input, { target: { value: "Jalan Sudirman" } });
    fireEvent.keyDown(input, { key: "Enter" });

    // Request pertama sudah tertembak, dan tombol Search sekarang menunjukkan status loading --
    // sinyal yang sama yang sudah dipakai untuk `disabled={loading}` pada tombolnya.
    await screen.findByText("Searching…");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Guest mengetik ulang lalu menekan Enter LAGI sebelum respons pertama datang.
    fireEvent.change(input, { target: { value: "Jalan Sudirman No 2" } });
    fireEvent.keyDown(input, { key: "Enter" });

    // Guard `loading` di handler Enter harus membuat Enter kedua ini no-op -- persis seperti
    // tombol Search yang sudah `disabled={loading}` -- jadi tetap hanya 1 request tertembak.
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Selesaikan request pertama supaya tidak ada promise yang menggantung setelah tes ini.
    resolveFirst(new Response(JSON.stringify({ candidates: [] }), { status: 200 }));
    await screen.findByText("Not found, try a more specific address");
  });
});
