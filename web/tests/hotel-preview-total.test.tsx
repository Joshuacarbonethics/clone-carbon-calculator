import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Hotel } from "@/src/features/calculator/screens/Hotel";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(() => cleanup());

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

describe("Hotel memanggil previewTotal dengan stay yang sedang diisi", () => {
  it("mengirim stay lengkap setelah bintang, kamar, dan malam valid tanpa membutuhkan kota", () => {
    const previewTotal = vi.fn().mockReturnValue(0);
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} previewTotal={previewTotal} />);

    expect(previewTotal).toHaveBeenCalledWith({ hotels: [] });

    fireEvent.click(screen.getByLabelText("4 ★"));
    fireEvent.change(screen.getByLabelText("Rooms"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Nights"), { target: { value: "3" } });

    expect(previewTotal).toHaveBeenCalledWith({
      hotels: [{ star: 4, rooms: 2, nights: 3 }],
    });
  });
});
