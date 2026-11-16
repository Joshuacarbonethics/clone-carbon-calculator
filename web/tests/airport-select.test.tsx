import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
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
    fireEvent.click(screen.getByRole("option", { name: /Jakarta \(CGK\)/ }));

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
    expect(browseList.className).toContain("overflow-y-auto");
    expect(within(browseList).getByRole("option", { name: /Denpasar \(DPS\)/ })).toBeDefined();
    expect(fetchMock).toHaveBeenCalledWith("/api/airports?q=");

    fireEvent.change(input, { target: { value: "den" } });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/airports?q=den"), { timeout: 1_000 });
    expect(await screen.findByRole("option", { name: /Denpasar \(DPS\)/ })).toBeDefined();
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
    await within(listbox).findByRole("option", { name: /Denpasar \(DPS\)/ });
    const options = within(listbox).getAllByRole("option");
    expect(options[0].textContent).toContain("Jakarta (CGK)");
    expect(options[1].textContent).toContain("Denpasar (DPS)");
  });

  it("supports Arrow keys and Enter as an accessible combobox", async () => {
    const onChange = vi.fn();
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({
      results: [
        { iata: "DPS", name: "I Gusti Ngurah Rai International Airport", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" },
      ],
    }), { status: 200 }))));

    render(<AirportSelect label="From" value="" onChange={onChange} />);
    const input = screen.getByRole("combobox", { name: "From" });
    fireEvent.focus(input);
    await screen.findByText(/Denpasar \(DPS\)/);

    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const option = screen.getByRole("option", { name: /Denpasar \(DPS\)/ });
    expect(option.getAttribute("aria-selected")).toBe("true");
    expect(input.getAttribute("aria-activedescendant")).toBe(option.id);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("DPS", expect.objectContaining({ iata: "DPS" }));
  });

  it("hides results from the previous query while the next search is pending", async () => {
    let resolveSearch!: (response: Response) => void;
    const searchResponse = new Promise<Response>((resolve) => { resolveSearch = resolve; });
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => {
      if (String(input).endsWith("q=")) {
        return Promise.resolve(new Response(JSON.stringify({ results: [
          { iata: "DPS", name: "I Gusti Ngurah Rai International Airport", city: "Denpasar", country: "Indonesia", lat: -8.7, lng: 115.2, type: "large_airport" },
        ] }), { status: 200 }));
      }
      return searchResponse;
    }));

    render(<AirportSelect label="From" value="" onChange={() => {}} />);
    const input = screen.getByLabelText("From");
    fireEvent.focus(input);
    expect(await screen.findByText(/Denpasar \(DPS\)/)).toBeDefined();

    fireEvent.change(input, { target: { value: "sur" } });
    expect(screen.queryByText(/Denpasar \(DPS\)/)).toBeNull();
    resolveSearch(new Response(JSON.stringify({ results: [] }), { status: 200 }));
  });

  it("shows the airport city and IATA, then focuses search when the selected field is clicked", async () => {
    const cgk = {
      iata: "CGK",
      name: "Soekarno-Hatta International Airport",
      city: "Jakarta",
      country: "Indonesia",
      lat: -6.125567,
      lng: 106.655897,
      type: "large_airport",
    };
    function ControlledAirportSelect() {
      const [value, setValue] = useState("CGK");
      return <AirportSelect label="To" value={value} selectedAirport={cgk} pinCgk onChange={(nextValue) => setValue(nextValue)} />;
    }
    render(<ControlledAirportSelect />);

    expect(screen.getByText("Jakarta (CGK)")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Change To airport" }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("combobox", { name: "To" })));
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
