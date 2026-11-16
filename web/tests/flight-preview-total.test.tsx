import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Flight } from "@/src/features/calculator/screens/Flight";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const noop = () => {};

describe("Flight memanggil previewTotal dengan flight yang SEDANG diisi, sebelum Continue ditekan", () => {
  it("previewTotal dipanggil dengan array kosong lalu dengan flight lengkap begitu semua field terisi", async () => {
    const cgk = { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.1, lng: 106.6, type: "large_airport" };
    const sin = { iata: "SIN", name: "Changi", city: "Singapore", country: "Singapore", lat: 1.3, lng: 103.9, type: "large_airport" };
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      // Field bandara sekarang menembak endpoint ini begitu muncul (query kosong) buat
      // dropdown default -- bukan cuma setelah diketik.
      if (url.includes("q=CGK")) return Promise.resolve(new Response(JSON.stringify({ results: [cgk] }), { status: 200 }));
      if (url.includes("q=SIN")) return Promise.resolve(new Response(JSON.stringify({ results: [sin] }), { status: 200 }));
      // Query kosong (dropdown default begitu field muncul) -- daftar default sungguhan tentu
      // memuat CGK (bandara besar Indonesia), jadi "To" (pinCgk) tetap menampilkannya duluan.
      if (url.includes("q=")) return Promise.resolve(new Response(JSON.stringify({ results: [cgk] }), { status: 200 }));
      throw new Error(`fetch tidak terduga: ${url}`);
    }));

    const previewTotal = vi.fn().mockReturnValue(0);
    render(<Flight value={[]} onChange={noop} onNext={noop} onBack={noop} previewTotal={previewTotal} />);

    expect(previewTotal).toHaveBeenCalledWith({ flights: [] });

    fireEvent.focus(screen.getByLabelText("From"));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "CGK" } });
    // "To" punya pinCgk -- begitu difokus ia sudah menampilkan "Jakarta (CGK)" sebagai saran
    // default bahkan sebelum diketik apa pun, jadi begitu saran "From" (hasil fetch, ada
    // debounce) muncul, ada DUA tombol yang cocok kalau "To" juga sempat difokus. Di sini
    // "To" belum difokus sama sekali, jadi cukup satu match dari "From".
    fireEvent.click(await screen.findByRole("option", { name: /Jakarta \(CGK\)/ }));
    fireEvent.focus(screen.getByLabelText("To"));
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "SIN" } });
    fireEvent.click(await screen.findByRole("option", { name: /Singapore \(SIN\)/ }));
    fireEvent.click(screen.getByLabelText("Economy"));

    expect(previewTotal).toHaveBeenCalledWith({
      flights: [{ from: "CGK", to: "SIN", via: undefined, cabinClass: "Economy" }],
    });
  });

  it("menampilkan angka yang dikembalikan previewTotal di layar", () => {
    // AirportSelect menembak /api/airports begitu field muncul (dropdown default) -- distub
    // biar tidak ada fetch nyata yang lolos ke jaringan.
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({ results: [] }), { status: 200 }))));
    const previewTotal = vi.fn().mockReturnValue(789.1);
    render(<Flight value={[]} onChange={noop} onNext={noop} onBack={noop} previewTotal={previewTotal} />);
    expect(screen.getByText("789.1")).toBeDefined();
    expect(screen.getByText("kg CO₂e")).toBeDefined();
  });
});
