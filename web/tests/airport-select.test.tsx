import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AirportSelect } from "@/src/features/calculator/components/AirportSelect";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AirportSelect lookup failure messaging (Fix 3)", () => {
  it("menampilkan pesan kegagalan saat /api/airports mengembalikan error (mis. 503), bukan diam-diam kosong", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [], error: "airport lookup failed" }), { status: 503 }))));

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    fireEvent.focus(screen.getByLabelText("From"));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "jak" } });

    expect(await screen.findByText("airport lookup failed")).toBeDefined();
    // Tidak ada daftar hasil ditampilkan -- beda dari kasus "tidak ada hasil yang cocok".
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("tidak menampilkan pesan gagal saat respons sukses tapi hasilnya kosong (bukan gangguan gateway)", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [] }), { status: 200 }))));

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    fireEvent.focus(screen.getByLabelText("From"));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "zzz" } });

    // Lewati waktu debounce (250ms) + fetch supaya effect-nya sempat jalan penuh.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });

    expect(screen.queryByText(/unavailable|failed/i)).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("AirportSelect menampilkan dropdown scrollable begitu field DIFOKUS, SEBELUM tamu ketik apa pun", () => {
  it("langsung menembak /api/airports dengan query kosong duluan (prefetch), tapi dropdown BELUM tampil sebelum difokus", async () => {
    const dps = { iata: "DPS", name: "Ngurah Rai", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" };
    const fetchMock = vi.fn((_input: RequestInfo | URL) => Promise.resolve(new Response(JSON.stringify({ results: [dps] }), { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);

    render(<AirportSelect label="From" value="" onChange={() => {}} />);

    // Beri waktu debounce + fetch selesai duluan, SEBELUM field difokus sama sekali.
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    expect(screen.queryByRole("button", { name: /Denpasar \(DPS\)/ })).toBeNull();
    const url = new URL(String(fetchMock.mock.calls[0][0]), "http://localhost");
    expect(url.searchParams.get("q")).toBe("");
  });

  it("dropdown muncul begitu field difokus (datanya sudah siap dari prefetch)", async () => {
    const dps = { iata: "DPS", name: "Ngurah Rai", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" };
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [dps] }), { status: 200 }))));

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });

    fireEvent.focus(screen.getByLabelText("From"));
    expect(await screen.findByRole("button", { name: /Denpasar \(DPS\)/ })).toBeDefined();
  });

  it("dropdown hilang lagi begitu field kehilangan fokus TANPA memilih apa pun (klik di luar)", async () => {
    const dps = { iata: "DPS", name: "Ngurah Rai", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" };
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [dps] }), { status: 200 }))));

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    const input = screen.getByLabelText("From");
    fireEvent.focus(input);
    await screen.findByRole("button", { name: /Denpasar \(DPS\)/ });

    fireEvent.blur(input);
    expect(screen.queryByRole("button", { name: /Denpasar \(DPS\)/ })).toBeNull();
  });

  it("pinCgk tetap naruh CGK di urutan pertama walau daftar defaultnya datang dari server (bukan cuma CGK doang)", async () => {
    const dps = { iata: "DPS", name: "Ngurah Rai", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" };
    const cgk = { iata: "CGK", name: "Soekarno-Hatta", city: "Jakarta", country: "Indonesia", lat: -6.1, lng: 106.7, type: "large_airport" };
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [dps, cgk] }), { status: 200 }))));

    render(<AirportSelect label="To" value="" onChange={() => {}} pinCgk />);
    fireEvent.focus(screen.getByLabelText("To"));

    const options = await screen.findAllByRole("button");
    expect(options[0].textContent).toMatch(/Jakarta \(CGK\)/);
    expect(options[1].textContent).toMatch(/Denpasar \(DPS\)/);
  });
});

describe("AirportSelect onPick (untuk live preview total)", () => {
  it("memanggil onPick dengan objek Airport LENGKAP (bukan cuma kode IATA) saat tamu klik hasil", async () => {
    const cgk = { iata: "CGK", name: "Soekarno-Hatta International Airport", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" };
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [cgk] }), { status: 200 }))));

    const onChange = vi.fn();
    const onPick = vi.fn();
    render(<AirportSelect label="From" value="" onChange={onChange} onPick={onPick} />);
    fireEvent.focus(screen.getByLabelText("From"));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "jak" } });

    const option = await screen.findByRole("button", { name: /Jakarta \(CGK\)/ });
    // Mousedown pada opsi TIDAK BOLEH menutup dropdown sebelum klik-nya sempat terdaftar --
    // di browser sungguhan, mousedown di luar input yang lagi fokus memicu blur duluan.
    fireEvent.mouseDown(option);
    fireEvent.click(option);

    expect(onChange).toHaveBeenCalledWith("CGK");
    expect(onPick).toHaveBeenCalledWith(cgk);
  });
});
