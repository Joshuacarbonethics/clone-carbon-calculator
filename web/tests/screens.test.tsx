import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Flight } from "@/src/features/calculator/screens/Flight";
import { Ground } from "@/src/features/calculator/screens/Ground";
import { Hotel } from "@/src/features/calculator/screens/Hotel";
import { Result } from "@/src/features/calculator/screens/Result";
import { haversineKm } from "@/src/lib/calc";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

describe("Result facts carousel", () => {
  it("keeps mangrove context separate and lets the guest browse four daily comparisons", () => {
    render(<Result result={{ groundKg: 10, flightKg: 0, hotelKg: 0, totalKg: 10 }} showFlight={false} onRestart={noop} />);
    expect(screen.getByText((_, element) =>
      element?.tagName === "P" && /1\s+mangrove\s+can sequester over 20 years/i.test(element.textContent ?? ""),
    )).toBeDefined();
    for (let index = 0; index < 3; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Next comparison" }));
    }
    expect(screen.getAllByText(/air conditioner/i)).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /Go to comparison/ })).toHaveLength(4);
  });
});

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
    expect(screen.getByText("Enter each trip you made by road. We automatically calculate a round trip based on your starting location.")).toBeDefined();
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
    expect(screen.queryByText("Fuel?")).toBeNull();
  });

  it("memilih Car memunculkan empat pilihan bahan bakar", () => {
    renderGround();
    fireEvent.click(screen.getByLabelText("Car"));
    expect(screen.getByText("Fuel?")).toBeDefined();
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
  it("uses the Figma header and places the add action below the card", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);

    const heading = screen.getByRole("heading", { name: "Hotel Stays" });
    const add = screen.getByRole("button", { name: /Add another stay/ });
    const cardTitle = screen.getByRole("heading", { name: "STAY 1" });
    expect(heading.className).toContain("text-[24px]");
    expect(cardTitle.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(add.className).not.toContain("border-dashed");
  });

  it("tidak ada field nama hotel maupun kota -- cuma bintang, kamar, dan malam", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.queryByLabelText(/hotel name/i)).toBeNull();
    expect(screen.queryByLabelText("City")).toBeNull();
    expect(screen.getByLabelText("Rooms")).toBeDefined();
  });

  it("menggunakan footer footprint tanpa tombol Back", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.getByText("Your Carbon Footprint")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

});

describe("Flight", () => {
  it("uses Figma Air Travel UI and shows cached airport names with route distance", () => {
    const upg = { iata: "UPG", name: "Sultan Hasanuddin International Airport", city: "Makassar", country: "Indonesia", lat: -5.0616, lng: 119.554, type: "large_airport" };
    const cgk = { iata: "CGK", name: "Soekarno-Hatta International Airport", city: "Jakarta", country: "Indonesia", lat: -6.125567, lng: 106.655897, type: "large_airport" };
    const expectedDistance = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      .format(haversineKm(upg, cgk));

    render(<Flight
      value={[{ from: "UPG", to: "CGK", cabinClass: "Economy" }]}
      airportCache={{ UPG: upg, CGK: cgk }}
      onChange={noop}
      onNext={noop}
      onBack={noop}
    />);

    const heading = screen.getByRole("heading", { name: "Air Travel" });
    const add = screen.getByRole("button", { name: /Add another flight/ });
    const cardTitle = screen.getByRole("heading", { name: "FLIGHT 1" });
    expect(heading.className).toContain("text-[24px]");
    expect(cardTitle.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(add.className).not.toContain("border-dashed");
    expect(screen.getByText("Makassar (UPG)")).toBeDefined();
    expect(screen.getByText("Jakarta (CGK)")).toBeDefined();
    expect(screen.getByText(`${expectedDistance} km each way`)).toBeDefined();
  });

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
    expect(onChange).toHaveBeenCalledWith([{ star: 4, rooms: 50, nights: 60 }]);
  });

  it("bintang, kamar, dan malam sudah cukup untuk lanjut tanpa kota", () => {
    const { submit, onNext } = renderHotel();
    expect(screen.queryByLabelText("City")).toBeNull();
    submit();
    expect(onNext).toHaveBeenCalled();
  });
});

describe("Ground memulihkan trip lama (distanceSource legacy), tanpa isian km manual", () => {
  const savedLegacyManualTrip = {
    mode: "car", choice: "petrol",
    originTyped: "a", originLabel: "A", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "b", destinationLabel: "B", destinationLatLng: { lat: -6.3, lng: 106.8 },
    oneWayKm: 12, distanceSource: "manual" as const,
  };
  const savedHaversineTrip = { ...savedLegacyManualTrip, oneWayKm: 15, distanceSource: "haversine" as const };
  const recalculatedLegacyKm = Math.round(haversineKm(
    savedLegacyManualTrip.originLatLng,
    savedLegacyManualTrip.destinationLatLng,
  ) * 10) / 10;

  it("menghitung ulang draft manual lama dari koordinat sebelum melabelinya haversine", () => {
    render(<Ground rateCard={rc} value={[savedLegacyManualTrip]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.getByText(`≈ ${recalculatedLegacyKm} km each way (estimated)`)).toBeDefined();
    expect(screen.queryByText(`≈ ${savedLegacyManualTrip.oneWayKm} km each way (estimated)`)).toBeNull();
    expect(screen.queryByLabelText("Estimated distance (km, one way)")).toBeNull();
  });

  it("mempertahankan angka haversine yang memang sudah dihitung sebelumnya", () => {
    render(<Ground rateCard={rc} value={[savedHaversineTrip]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.getByText("≈ 15 km each way (estimated)")).toBeDefined();
  });

  it("trip tersimpan lolos Continue apa adanya, tetap dikirim sebagai haversine (bukan manual lagi)", () => {
    const onNext = vi.fn();
    const onChange = vi.fn();
    render(<Ground rateCard={rc} value={[savedLegacyManualTrip]} onChange={onChange} onNext={onNext} onBack={noop} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onNext).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({ oneWayKm: recalculatedLegacyKm, distanceSource: "haversine" }),
    ]);
  });
});
