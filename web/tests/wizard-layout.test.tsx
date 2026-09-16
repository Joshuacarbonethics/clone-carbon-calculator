import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Wizard } from "@/src/features/calculator/Wizard";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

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
});
