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
  it("tidak ada field nama hotel", () => {
    render(<Hotel rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
    expect(screen.queryByLabelText(/hotel name/i)).toBeNull();
    expect(screen.getByLabelText("City")).toBeDefined();
  });
});
