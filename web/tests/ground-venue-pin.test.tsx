import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EVENT_VENUE, Ground } from "@/src/features/calculator/screens/Ground";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(() => cleanup());

const rateCard = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

describe("Ground — venue acara dipin di field To", () => {
  it("menawarkan venue pada To, bukan From", () => {
    render(<Ground rateCard={rateCard} value={[]} onChange={noop} onNext={noop} />);

    fireEvent.focus(screen.getByLabelText("From"));
    expect(screen.queryByText(EVENT_VENUE.label)).toBeNull();

    fireEvent.focus(screen.getByLabelText("To"));
    expect(screen.getByRole("button", { name: EVENT_VENUE.label })).toBeDefined();
  });

  it("menggunakan koordinat venue yang nyata", () => {
    expect(EVENT_VENUE.label).toMatch(/Kempinski/i);
    expect(EVENT_VENUE.lat).toBeLessThan(0);
    expect(EVENT_VENUE.lng).toBeGreaterThan(100);
  });
});
