import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Wizard } from "@/src/features/calculator/Wizard";
import { EMBED_MESSAGE_SOURCE, isInIframe, postEmbedMessage } from "@/src/features/calculator/embed";
import { saveResult } from "@/src/features/calculator/state";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rateCard = buildRateCard(RATE_CARD_ROWS);

const originalTopDescriptor = Object.getOwnPropertyDescriptor(window, "top");
const originalParentDescriptor = Object.getOwnPropertyDescriptor(window, "parent");

function mockWindowRelation(opts: { top?: unknown; parent?: unknown; throwOnTop?: boolean }) {
  if (opts.throwOnTop) {
    Object.defineProperty(window, "top", {
      configurable: true,
      get() {
        throw new DOMException("Blocked a frame with origin", "SecurityError");
      },
    });
  } else if ("top" in opts) {
    Object.defineProperty(window, "top", {
      configurable: true,
      value: opts.top,
    });
  }
  if ("parent" in opts) {
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: opts.parent,
    });
  }
}

function restoreWindowRelation() {
  if (originalTopDescriptor) Object.defineProperty(window, "top", originalTopDescriptor);
  if (originalParentDescriptor) Object.defineProperty(window, "parent", originalParentDescriptor);
}

beforeEach(() => {
  localStorage.clear();
  restoreWindowRelation();
});

afterEach(() => {
  cleanup();
  restoreWindowRelation();
  vi.restoreAllMocks();
});

describe("embed helpers", () => {
  it("detects standalone vs iframe (including cross-origin SecurityError)", () => {
    expect(isInIframe()).toBe(false);

    mockWindowRelation({ top: {} });
    expect(isInIframe()).toBe(true);

    mockWindowRelation({ throwOnTop: true });
    expect(isInIframe()).toBe(true);
  });

  it("posts messages only when inside an iframe", () => {
    const postMessage = vi.fn();
    mockWindowRelation({ parent: { postMessage } });
    postEmbedMessage({ type: "ready" });
    expect(postMessage).not.toHaveBeenCalled();

    mockWindowRelation({ top: {}, parent: { postMessage } });
    postEmbedMessage({ type: "step", step: "about" });
    expect(postMessage).toHaveBeenCalledWith(
      { source: EMBED_MESSAGE_SOURCE, type: "step", step: "about" },
      "*",
    );
  });
});

describe("Wizard iframe / embed mode", () => {
  it("fills landscape iframe width without decorative borders and does not pollute browser history when embedded", () => {
    const pushSpy = vi.spyOn(window.history, "pushState");
    const replaceSpy = vi.spyOn(window.history, "replaceState");

    const { container } = render(<Wizard rateCard={rateCard} event="CDC 2026" embedded />);
    const shellFrame = container.querySelector("main")?.firstElementChild?.firstElementChild;

    expect(shellFrame?.className).toContain("w-full");
    expect(shellFrame?.className).toContain("max-w-none");
    expect(shellFrame?.className).not.toContain("max-w-[430px]");
    expect(shellFrame?.className).not.toContain("md:border-x");

    fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));
    expect(screen.getByRole("heading", { name: "Participant Details" })).toBeDefined();
    expect(replaceSpy).not.toHaveBeenCalled();
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it("auto-activates landscape layout in wide iframes, hides the layout toggle, and respects initialView", () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });

    try {
      const first = render(<Wizard rateCard={rateCard} event="CDC 2026" embedded />);
      expect(first.container.querySelector("main")?.getAttribute("data-layout")).toBe("landscape");
      expect(screen.queryByRole("group", { name: "Layout view" })).toBeNull();
      first.unmount();

      const second = render(
        <Wizard rateCard={rateCard} event="CDC 2026" embedded initialView="mobile" />,
      );
      expect(second.container.querySelector("main")?.getAttribute("data-layout")).toBe("mobile");
      expect(screen.queryByRole("group", { name: "Layout view" })).toBeNull();
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it("emits ready, step, and restart lifecycle events to parent when running inside an iframe", () => {
    const postMessage = vi.fn();
    mockWindowRelation({ top: {}, parent: { postMessage } });

    saveResult({
      event: "CDC 2026",
      result: { groundKg: 10, flightKg: 0, hotelKg: 0, totalKg: 10 },
      showFlight: false,
    });

    render(<Wizard rateCard={rateCard} event="CDC 2026" />);

    expect(postMessage).toHaveBeenCalledWith(
      { source: EMBED_MESSAGE_SOURCE, type: "ready" },
      "*",
    );
    expect(postMessage).toHaveBeenCalledWith(
      { source: EMBED_MESSAGE_SOURCE, type: "step", step: "result" },
      "*",
    );

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(postMessage).toHaveBeenCalledWith(
      { source: EMBED_MESSAGE_SOURCE, type: "restart" },
      "*",
    );
    expect(postMessage).toHaveBeenCalledWith(
      { source: EMBED_MESSAGE_SOURCE, type: "step", step: "intro" },
      "*",
    );
  });
});
