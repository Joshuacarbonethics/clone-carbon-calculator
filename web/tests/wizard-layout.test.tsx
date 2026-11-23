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
    expect(shellFrame?.className).toContain("landscape-ui:max-w-[960px]");
    expect(screen.queryByRole("group", { name: "Layout view" })).toBeNull();
  });

  it("mempertahankan tampilan mobile sebagai default di desktop standalone dan menyediakan toggle ke landscape", () => {
    mockLandscapeMatch(true);
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" />);

    const main = container.querySelector("main");
    expect(main?.getAttribute("data-layout")).toBe("mobile");
    expect(document.documentElement.dataset.layout).toBe("mobile");

    const mobileBtn = screen.getByRole("button", { name: "Mobile" });
    const landscapeBtn = screen.getByRole("button", { name: "Landscape" });
    const iframeBtn = screen.getByRole("button", { name: "Iframe" });
    expect(mobileBtn.getAttribute("aria-pressed")).toBe("true");
    expect(landscapeBtn.getAttribute("aria-pressed")).toBe("false");
    expect(iframeBtn.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(landscapeBtn);
    expect(main?.getAttribute("data-layout")).toBe("landscape");
    expect(document.documentElement.dataset.layout).toBe("landscape");
    expect(landscapeBtn.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(iframeBtn);
    expect(iframeBtn.getAttribute("aria-pressed")).toBe("true");
    const iframes = container.querySelectorAll("iframe");
    expect(iframes.length).toBe(1);
    expect(iframes[0].getAttribute("src")).toBe(
      "http://localhost:3000/embed?event=Carbon%20Digital%20Conference%202026",
    );
    expect(screen.getByLabelText("Width ruler 800 px")).toBeDefined();
    expect(screen.getByLabelText("Height ruler 430 px")).toBeDefined();

    const resizeWidthHandle = screen.getByRole("separator", { name: "Drag to resize width" });
    fireEvent.pointerDown(resizeWidthHandle, { clientX: 800, clientY: 100 });
    fireEvent.pointerMove(window, { clientX: 900, clientY: 100 });
    fireEvent.pointerUp(window);
    expect(screen.getByLabelText("Width ruler 900 px")).toBeDefined();

    const resizeHeightHandle = screen.getByRole("separator", { name: "Drag to resize height" });
    fireEvent.pointerDown(resizeHeightHandle, { clientX: 800, clientY: 430 });
    fireEvent.pointerMove(window, { clientX: 800, clientY: 600 });
    fireEvent.pointerUp(window);
    expect(screen.getByLabelText("Height ruler 600 px")).toBeDefined();

    const widthInput = screen.getByLabelText("Iframe width (px)") as HTMLInputElement;
    const heightInput = screen.getByLabelText("Iframe height (px)") as HTMLInputElement;
    fireEvent.focus(widthInput);
    fireEvent.change(widthInput, { target: { value: "520" } });
    fireEvent.blur(widthInput);
    fireEvent.focus(heightInput);
    fireEvent.change(heightInput, { target: { value: "740" } });
    fireEvent.keyDown(heightInput, { key: "Enter" });
    expect(screen.getByLabelText("Width ruler 520 px")).toBeDefined();
    expect(screen.getByLabelText("Height ruler 740 px")).toBeDefined();

    fireEvent.click(mobileBtn);
    expect(main?.getAttribute("data-layout")).toBe("mobile");
    expect(mobileBtn.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelectorAll("iframe").length).toBe(0);
  });

  it("mempertahankan frame responsif yang sama setelah opening", () => {
    const { container } = render(<Wizard rateCard={rateCard} event="Test Event" />);
    fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));

    const main = container.querySelector("main");
    const shellFrame = main?.firstElementChild?.firstElementChild;
    expect(main?.className).toContain("bg-white");
    expect(shellFrame?.className).toContain("max-w-[430px]");
    expect(shellFrame?.className).toContain("landscape-ui:max-w-[960px]");
    expect(shellFrame?.className).not.toContain("border-navy");
    expect(screen.getByAltText("CarbonEthics Carbon Calculator")).toBeDefined();
  });
});
