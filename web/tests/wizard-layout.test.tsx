import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Wizard } from "@/src/features/calculator/Wizard";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const rateCard = buildRateCard(RATE_CARD_ROWS);

describe("Wizard intro layout", () => {
  it("menampilkan frame portrait di atas kanvas desktop polos tanpa garis tepi layar", () => {
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" />);

    const main = container.querySelector("main");
    const desktopCanvas = main?.firstElementChild;
    const portraitFrame = desktopCanvas?.firstElementChild;

    expect(main).not.toBeNull();
    expect(main?.className).not.toContain("md:p-6");
    expect(desktopCanvas?.className).not.toContain("md:border");
    expect(desktopCanvas?.className).not.toContain("md:rounded");
    expect(portraitFrame?.className).toContain("max-w-[430px]");
  });

  it("mempertahankan frame portrait yang sama setelah opening", () => {
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" />);
    fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));

    const main = container.querySelector("main");
    const portraitFrame = main?.firstElementChild?.firstElementChild;
    expect(main?.className).toContain("bg-white");
    expect(portraitFrame?.className).toContain("max-w-[430px]");
    expect(portraitFrame?.className).not.toContain("border-navy");
    expect(screen.getByAltText("CarbonEthics Carbon Calculator")).toBeDefined();
  });
});
