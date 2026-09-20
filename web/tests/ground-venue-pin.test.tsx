import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Ground, EVENT_VENUE } from "@/src/features/calculator/screens/Ground";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(() => cleanup());

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

function renderGround() {
  render(<Ground rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);
}

/**
 * Tamu datang KE venue, bukan dari sana. Menawarkannya di "To" menghemat pengetikan sekaligus
 * membuat titik tujuan semua tamu identik -- kalau masing-masing memilih hasil pencarian yang
 * sedikit berbeda, jaraknya jadi tidak konsisten antar kiriman untuk perjalanan yang sama.
 */
describe("Ground — venue acara dipin di field To", () => {
  it("field To menawarkan venue begitu diklik", () => {
    renderGround();
    fireEvent.focus(screen.getByLabelText("To"));
    expect(screen.getByText(EVENT_VENUE.label)).toBeDefined();
  });

  it("field From TIDAK menawarkannya -- tamu berangkat dari tempatnya masing-masing", () => {
    renderGround();
    fireEvent.focus(screen.getByLabelText("From"));
    expect(screen.queryByText(EVENT_VENUE.label)).toBeNull();
  });

  it("venue punya koordinat asli, bukan placeholder nol", () => {
    expect(EVENT_VENUE.lat).toBeLessThan(0); // Jakarta ada di selatan khatulistiwa
    expect(EVENT_VENUE.lng).toBeGreaterThan(100);
    expect(EVENT_VENUE.label).toMatch(/Kempinski/i);
  });
});
