import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Wizard } from "@/src/features/calculator/Wizard";
import { clearResult, loadResult, saveResult } from "@/src/features/calculator/state";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rateCard = buildRateCard(RATE_CARD_ROWS);
const saved = {
  event: "event-a",
  result: { groundKg: 5.5, flightKg: 360.2, hotelKg: 57.1, totalKg: 422.8 },
  showFlight: true,
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  clearResult();
});

describe("hasil bertahan setelah halaman dimuat ulang", () => {
  it("membuka layar hasil ketika hasil tersimpan", () => {
    saveResult(saved);

    render(<Wizard rateCard={rateCard} event="event-a" />);

    expect(screen.getByRole("heading", { name: "Your total carbon emissions" })).toBeDefined();
    expect(screen.getAllByText(/422\.8/)).toHaveLength(2);
  });

  it("tetap membuka onboarding ketika tidak ada hasil tersimpan", () => {
    render(<Wizard rateCard={rateCard} event="event-a" />);
    expect(screen.queryByRole("heading", { name: "Your travel footprint" })).toBeNull();
  });

  it("tidak memulihkan hasil milik event lain", () => {
    saveResult(saved);

    render(<Wizard rateCard={rateCard} event="event-b" />);

    expect(screen.queryByRole("heading", { name: "Your travel footprint" })).toBeNull();
  });

  it("Start over menghapus hasil tersimpan", () => {
    saveResult(saved);
    render(<Wizard rateCard={rateCard} event="event-a" />);

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));

    expect(loadResult("event-a")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Your travel footprint" })).toBeNull();
  });

  it("memulihkan status penerbangan untuk catatan radiative forcing", () => {
    saveResult(saved);
    render(<Wizard rateCard={rateCard} event="event-a" />);
    expect(screen.getByText(/radiative forcing/i)).toBeDefined();
  });
});
