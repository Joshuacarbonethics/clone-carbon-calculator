import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AirportSelect } from "@/src/features/calculator/components/AirportSelect";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AirportSelect lookup failure messaging (Fix 3)", () => {
  it("mengembalikan objek Airport lengkap saat hasil dipilih", () => {
    const onChange = vi.fn();
    render(<AirportSelect label="To" value="" pinCgk onChange={onChange} />);

    fireEvent.focus(screen.getByLabelText("To"));
    fireEvent.click(screen.getByRole("button", { name: /Jakarta \(CGK\)/ }));

    expect(onChange).toHaveBeenCalledWith("CGK", expect.objectContaining({
      iata: "CGK",
      city: "Jakarta",
      lat: -6.125567,
      lng: 106.655897,
    }));
  });

  it("opens a browseable airport dropdown on focus and remains searchable", async () => {
    const defaultResults = [
      { iata: "DPS", name: "I Gusti Ngurah Rai International Airport", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" },
      { iata: "SUB", name: "Juanda International Airport", city: "Surabaya", country: "Indonesia", lat: -7.4, lng: 112.8, type: "large_airport" },
    ];
    const searchResults = [
      { iata: "DPS", name: "I Gusti Ngurah Rai International Airport", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" },
    ];
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      const results = url.endsWith("q=") ? defaultResults : searchResults;
      return Promise.resolve(new Response(JSON.stringify({ results }), { status: 200 }));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    const input = screen.getByLabelText("From");
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.focus(input);
    const browseList = await screen.findByRole("listbox");
    expect(within(browseList).getByRole("button", { name: /Denpasar \(DPS\)/ })).toBeDefined();
    expect(fetchMock).toHaveBeenCalledWith("/api/airports?q=");

    fireEvent.change(input, { target: { value: "den" } });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/airports?q=den"), { timeout: 1_000 });
    expect(await screen.findByRole("button", { name: /Denpasar \(DPS\)/ })).toBeDefined();
  });

  it("pins CGK as the first option in the To dropdown", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({
      results: [
        { iata: "DPS", name: "I Gusti Ngurah Rai International Airport", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" },
      ],
    }), { status: 200 }))));

    render(<AirportSelect label="To" value="" pinCgk onChange={() => {}} />);
    fireEvent.focus(screen.getByLabelText("To"));

    const listbox = await screen.findByRole("listbox");
    await within(listbox).findByRole("button", { name: /Denpasar \(DPS\)/ });
    const options = within(listbox).getAllByRole("button");
    expect(options[0].textContent).toContain("Jakarta (CGK)");
    expect(options[1].textContent).toContain("Denpasar (DPS)");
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
