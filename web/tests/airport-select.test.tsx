import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AirportSelect } from "@/src/features/calculator/components/AirportSelect";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AirportSelect lookup failure messaging (Fix 3)", () => {
  it("mengembalikan objek Airport lengkap saat hasil dipilih", () => {
    const onChange = vi.fn();
    render(<AirportSelect label="To" value="" pinCgk onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /Jakarta \(CGK\)/ }));

    expect(onChange).toHaveBeenCalledWith("CGK", expect.objectContaining({
      iata: "CGK",
      city: "Jakarta",
      lat: -6.125567,
      lng: 106.655897,
    }));
  });

  it("menampilkan pesan kegagalan saat /api/airports mengembalikan error (mis. 503), bukan diam-diam kosong", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [], error: "airport lookup failed" }), { status: 503 }))));

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "jak" } });

    expect(await screen.findByText("airport lookup failed")).toBeDefined();
    // Tidak ada daftar hasil ditampilkan -- beda dari kasus "tidak ada hasil yang cocok".
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("tidak menampilkan pesan gagal saat respons sukses tapi hasilnya kosong (bukan gangguan gateway)", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [] }), { status: 200 }))));

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "zzz" } });

    // Lewati waktu debounce (250ms) + fetch supaya effect-nya sempat jalan penuh.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });

    expect(screen.queryByText(/unavailable|failed/i)).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
