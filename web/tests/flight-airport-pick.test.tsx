import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Flight } from "@/src/features/calculator/screens/Flight";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const noop = () => {};

describe("Flight meneruskan pick bandara penuh (buat live preview total)", () => {
  it("onPickAirport terpanggil dengan objek Airport lengkap saat tamu pilih dari daftar hasil", async () => {
    const cgk = { iata: "CGK", name: "Soekarno-Hatta International Airport", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" };
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [cgk] }), { status: 200 }))));

    const onAirportSelected = vi.fn();
    render(<Flight value={[]} onChange={noop} onNext={noop} onBack={noop} onAirportSelected={onAirportSelected} />);

    fireEvent.focus(screen.getByLabelText("From"));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "jak" } });
    const option = await screen.findByRole("option", { name: /Jakarta \(CGK\)/ });
    fireEvent.click(option);

    expect(onAirportSelected).toHaveBeenCalledWith(cgk);
  });
});
