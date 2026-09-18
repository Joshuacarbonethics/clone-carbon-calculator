import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Hotel } from "@/src/features/calculator/screens/Hotel";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(() => cleanup());

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

describe("Hotel memanggil previewTotal dengan stay yang SEDANG diisi, sebelum Continue ditekan", () => {
  it("previewTotal dipanggil dengan array kosong lalu dengan stay lengkap begitu semua field terisi", () => {
    const previewTotal = vi.fn().mockReturnValue(0);
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} previewTotal={previewTotal} />);

    expect(previewTotal).toHaveBeenCalledWith({ hotels: [] });

    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Jakarta" } });
    fireEvent.click(screen.getByLabelText("4 ★"));
    fireEvent.change(screen.getByLabelText("Rooms"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Nights"), { target: { value: "3" } });

    expect(previewTotal).toHaveBeenCalledWith({
      hotels: [{ city: "Jakarta", star: 4, rooms: 2, nights: 3 }],
    });
  });

  it("menampilkan angka yang dikembalikan previewTotal di layar", () => {
    const previewTotal = vi.fn().mockReturnValue(45.6);
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} previewTotal={previewTotal} />);
    expect(screen.getByText(/45\.6 kg CO2e so far/i)).toBeDefined();
  });
});
