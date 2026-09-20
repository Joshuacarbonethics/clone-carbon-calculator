import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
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
  it("tidak ada field nama hotel maupun kota -- cuma bintang, kamar, dan malam", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.queryByLabelText(/hotel name/i)).toBeNull();
    expect(screen.queryByLabelText("City")).toBeNull();
    expect(screen.getByLabelText("Rooms")).toBeDefined();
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
    const submit = () => fireEvent.click(screen.getByText("Continue"));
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

  // Permintaan ESG: tamu tidak lagi ditanya kota. Bintang sudah menentukan faktor emisinya
  // sendiri (lihat rows.ts), jadi kota memang tidak pernah memengaruhi hitungan.
  it("tidak ada lagi isian City, dan bintang saja sudah cukup untuk lanjut", () => {
    const { submit, onNext } = renderHotel();
    expect(screen.queryByLabelText("City")).toBeNull();
    submit();
    expect(onNext).toHaveBeenCalled();
  });
});

describe("Ground memulihkan trip lama (distanceSource legacy), tanpa isian km manual", () => {
  // Draft lama (sebelum manual-entry dihapus) atau hasil fallback haversine -- keduanya
  // sudah PUNYA angka km, jadi langsung ditampilkan seperti hasil Maps, tanpa kotak isian.
  const savedLegacyManualTrip = {
    mode: "car", choice: "petrol",
    originTyped: "a", originLabel: "A", originLatLng: { lat: -6.2, lng: 106.8 },
    destinationTyped: "b", destinationLabel: "B", destinationLatLng: { lat: -6.3, lng: 106.8 },
    oneWayKm: 12, distanceSource: "manual" as const,
  };
  const savedHaversineTrip = { ...savedLegacyManualTrip, oneWayKm: 15, distanceSource: "haversine" as const };

  it.each([
    ["manual (draft lama)", savedLegacyManualTrip],
    ["haversine (fallback otomatis)", savedHaversineTrip],
  ])("trip tersimpan dengan distanceSource %s tampil langsung sebagai estimasi, tidak ada kotak isian", (_label, trip) => {
    render(<Ground rateCard={rc} value={[trip]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.getByText(`≈ ${trip.oneWayKm} km each way (estimated)`)).toBeDefined();
    expect(screen.queryByLabelText("Estimated distance (km, one way)")).toBeNull();
  });

  it("trip tersimpan lolos Continue apa adanya, tetap dikirim sebagai haversine (bukan manual lagi)", () => {
    const onNext = vi.fn();
    const onChange = vi.fn();
    render(<Ground rateCard={rc} value={[savedLegacyManualTrip]} onChange={onChange} onNext={onNext} onBack={noop} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(onNext).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({ oneWayKm: 12, distanceSource: "haversine" }),
    ]);
  });
});
