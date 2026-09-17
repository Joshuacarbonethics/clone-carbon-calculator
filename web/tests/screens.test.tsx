import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Flight } from "@/src/features/calculator/screens/Flight";
import { Ground } from "@/src/features/calculator/screens/Ground";
import { Hotel } from "@/src/features/calculator/screens/Hotel";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

function renderGround() {
  let value: unknown[] = [];
  const onChange = vi.fn((v: unknown[]) => { value = v; });
  const utils = render(<Ground rateCard={rc} value={[]} onChange={onChange} onNext={noop} onBack={noop} />);
  return { ...utils, onChange, get value() { return value; } };
}

describe("Ground", () => {
  it("menampilkan komposisi Land Travel dan footer footprint", () => {
    renderGround();
    expect(screen.getByRole("heading", { name: "Land Travel" })).toBeDefined();
    expect(screen.getByText("Add each trips you made by roads")).toBeDefined();
    expect(screen.getByRole("button", { name: /Add another trip/ })).toBeDefined();
    expect(screen.getByText("Your Carbon Footprint")).toBeDefined();
  });

  it("menampilkan aksi Change untuk lokasi trip yang sudah lengkap", () => {
    const previewTotal = vi.fn(() => 4.2);
    render(<Ground
      rateCard={rc}
      value={[{
        mode: "car", choice: "petrol",
        originTyped: "Jakarta", originLabel: "CarbonEthics, DKI Jakarta", originLatLng: { lat: -6.2, lng: 106.8 },
        destinationTyped: "Sudirman", destinationLabel: "Stasiun Sudirman, DKI Jakarta", destinationLatLng: { lat: -6.21, lng: 106.82 },
        oneWayKm: 5, distanceSource: "maps",
      }]}
      onChange={noop}
      onNext={noop}
      onBack={noop}
      previewTotal={previewTotal}
    />);

    expect(screen.getAllByRole("button", { name: "Change" })).toHaveLength(2);
    expect(previewTotal).toHaveBeenCalledWith({ ground: [expect.objectContaining({ oneWayKm: 5 })] });
    expect(screen.getByText("4.2")).toBeDefined();
  });

  it("menampilkan empat moda tanpa LRT/MRT/KRL", () => {
    renderGround();
    expect(screen.getByLabelText("Car")).toBeDefined();
    expect(screen.getByLabelText("Mini Bus (Angkot/Jaklingko)")).toBeDefined();
    expect(screen.queryByLabelText(/LRT/)).toBeNull();
  });

  it("memilih Mini Bus tidak memunculkan pertanyaan bahan bakar", () => {
    renderGround();
    fireEvent.click(screen.getByLabelText("Mini Bus (Angkot/Jaklingko)"));
    expect(screen.queryByText("Fuel")).toBeNull();
  });

  it("memilih Car memunculkan empat pilihan bahan bakar", () => {
    renderGround();
    fireEvent.click(screen.getByLabelText("Car"));
    expect(screen.getByText("Fuel")).toBeDefined();
    for (const f of ["Petrol", "Diesel", "Electricity", "Unknown"]) expect(screen.getByLabelText(f)).toBeDefined();
  });

  it("tidak pernah menanyakan jumlah atau one way/return", () => {
    renderGround();
    fireEvent.click(screen.getByLabelText("Car"));
    expect(screen.queryByText(/how many/i)).toBeNull();
    expect(screen.queryByText(/one way/i)).toBeNull();
  });
});

describe("Hotel", () => {
  it("tidak ada field nama hotel", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.queryByLabelText(/hotel name/i)).toBeNull();
    expect(screen.getByLabelText("City")).toBeDefined();
  });

  it("menggunakan footer footprint tanpa tombol Back", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.getByText("Your Carbon Footprint")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

});

describe("Flight", () => {
  it("menggunakan footer footprint tanpa tombol Back", () => {
    const onAirportSelected = vi.fn();
    render(<Flight value={[]} onChange={noop} onNext={noop} onBack={noop} onAirportSelected={onAirportSelected} />);
    expect(screen.getByText("Your Carbon Footprint")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    fireEvent.focus(screen.getByLabelText("To"));
    fireEvent.click(screen.getByRole("option", { name: /Jakarta \(CGK\)/ }));
    expect(onAirportSelected).toHaveBeenCalledWith(expect.objectContaining({ iata: "CGK" }));
  });

});

/**
 * I-5: batas klien harus sama dengan yang ditegakkan zod di server (LIMITS di schema.ts).
 * Batas klien yang lebih longgar berarti tamu mengisi seluruh form lalu ditolak di langkah
 * terakhir dengan pesan "Invalid input" generik yang tidak menunjuk field mana pun.
 */
describe("Hotel batas kamar/malam sama dengan schema", () => {
  function renderHotel() {
    const onNext = vi.fn();
    const onChange = vi.fn();
    render(<Hotel rateCard={rc} value={[]} onChange={onChange} onNext={onNext} onBack={noop} />);
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Jakarta" } });
    fireEvent.click(screen.getByLabelText("4 ★"));
    const set = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });
    const submit = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    return { onNext, onChange, set, submit };
  }

  it("kamar pecahan ditolak di layar, tidak diteruskan ke server", () => {
    const { set, submit, onNext } = renderHotel();
    set("Rooms", "2.5");
    submit();
    expect(screen.getByText("Enter a whole number from 1 to 50")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("kamar di atas batas schema (50) ditolak", () => {
    const { set, submit, onNext } = renderHotel();
    set("Rooms", "51");
    submit();
    expect(screen.getByText("At most 50")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("malam di atas batas schema (60) ditolak", () => {
    const { set, submit, onNext } = renderHotel();
    set("Nights", "9999");
    submit();
    expect(screen.getByText("At most 60")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("malam kosong / bukan angka ditolak", () => {
    const { set, submit, onNext } = renderHotel();
    set("Nights", "");
    submit();
    expect(screen.getByText("Enter a whole number from 1 to 60")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("nilai di dalam batas tetap lolos", () => {
    const { set, submit, onNext, onChange } = renderHotel();
    set("Rooms", "50");
    set("Nights", "60");
    submit();
    expect(onNext).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([{ city: "Jakarta", star: 4, rooms: 50, nights: 60 }]);
  });
});

describe("Ground batas jarak manual sama dengan schema", () => {
  // Trip tersimpan dengan distanceSource "manual" -> layar langsung memunculkan isian km
  // manual tanpa perlu memancing kegagalan /api/distance lebih dulu.
  const savedManualTrip = {
    mode: "car", choice: "petrol",
    originTyped: "a", originLabel: "A", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "b", destinationLabel: "B", destinationLatLng: { lat: -6.3, lng: 106.8 },
    oneWayKm: 12, distanceSource: "manual" as const,
  };

  function renderManual() {
    const onNext = vi.fn();
    const onChange = vi.fn();
    render(<Ground rateCard={rc} value={[savedManualTrip]} onChange={onChange} onNext={onNext} onBack={noop} />);
    const km = screen.getByLabelText("Estimated distance (km, one way)");
    return { onNext, onChange, km, submit: () => fireEvent.click(screen.getByRole("button", { name: "Continue" })) };
  }

  it("jarak di atas batas schema (5000 km) ditolak di layar", () => {
    const { km, submit, onNext } = renderManual();
    fireEvent.change(km, { target: { value: "99999" } });
    submit();
    expect(screen.getByText("At most 5000 km")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("jarak kosong tetap memakai pesan lama", () => {
    const { km, submit, onNext } = renderManual();
    fireEvent.change(km, { target: { value: "" } });
    submit();
    expect(screen.getByText("Enter an estimated distance")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("menghapus error jarak manual segera setelah nilainya dibetulkan", () => {
    const { km, submit } = renderManual();
    fireEvent.change(km, { target: { value: "" } });
    submit();
    expect(screen.getByText("Enter an estimated distance")).toBeDefined();

    fireEvent.change(km, { target: { value: "12" } });
    expect(screen.queryByText("Enter an estimated distance")).toBeNull();
  });

  it("jarak di dalam batas lolos", () => {
    const { km, submit, onNext, onChange } = renderManual();
    fireEvent.change(km, { target: { value: "5000" } });
    submit();
    expect(onNext).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ oneWayKm: 5000, distanceSource: "manual" })]);
  });
});
