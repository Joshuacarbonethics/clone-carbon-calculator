import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Wizard } from "@/src/features/calculator/Wizard";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const originalMatchMedia = window.matchMedia;

function mockLandscapeMatch(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  });
});

afterEach(() => {
  cleanup();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  });
});

const rateCard = buildRateCard(RATE_CARD_ROWS);

describe("Wizard intro layout", () => {
  it("menampilkan frame mobile default di atas kanvas polos tanpa tombol toggle saat layar portrait/kecil", () => {
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" />);

    const main = container.querySelector("main");
    const desktopCanvas = main?.firstElementChild;
    const shellFrame = desktopCanvas?.firstElementChild;

    expect(main).not.toBeNull();
    expect(main?.getAttribute("data-layout")).toBe("mobile");
    expect(main?.className).not.toContain("md:p-6");
    expect(desktopCanvas?.className).not.toContain("md:border");
    expect(desktopCanvas?.className).not.toContain("md:rounded");
    expect(shellFrame?.className).toContain("max-w-[430px]");
    expect(shellFrame?.className).toContain("landscape-ui:max-w-none");
    expect(screen.queryByRole("group", { name: "Layout view" })).toBeNull();
  });

  it("otomatis masuk ke mode landscape lebar penuh saat dibuka di desktop", () => {
    mockLandscapeMatch(true);
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" />);

    const main = container.querySelector("main");
    const shellFrame = main?.firstElementChild?.firstElementChild;
    expect(main?.getAttribute("data-layout")).toBe("landscape");
    expect(document.documentElement.dataset.layout).toBe("landscape");
    expect(shellFrame?.className).toContain("landscape-ui:max-w-none");
    expect(shellFrame?.className).toContain("landscape-ui:border-x-0");
    expect(screen.queryByRole("group", { name: "Layout view" })).toBeNull();
  });

  it("menghormati initialView='mobile' meski di layar lebar", () => {
    mockLandscapeMatch(true);
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" initialView="mobile" />);

    const main = container.querySelector("main");
    expect(main?.getAttribute("data-layout")).toBe("mobile");
    expect(document.documentElement.dataset.layout).toBe("mobile");
    expect(screen.queryByRole("group", { name: "Layout view" })).toBeNull();
  });

  it("mempertahankan frame responsif yang sama setelah opening", () => {
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" />);
    fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));

    const main = container.querySelector("main");
    const shellFrame = main?.firstElementChild?.firstElementChild;
    expect(main?.className).toContain("bg-white");
    expect(shellFrame?.className).toContain("max-w-[430px]");
    expect(shellFrame?.className).toContain("landscape-ui:max-w-none");
    expect(shellFrame?.className).not.toContain("border-navy");
    expect(screen.getByAltText("CarbonEthics Carbon Calculator")).toBeDefined();
  });
});
