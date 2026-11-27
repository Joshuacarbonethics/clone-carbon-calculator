import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Result } from "@/src/features/calculator/screens/Result";

afterEach(() => cleanup());

const result = { groundKg: 5.5, flightKg: 360.2, hotelKg: 57.1, totalKg: 422.8 };

function renderResult(showFlight = true) {
  render(<Result result={result} showFlight={showFlight} onRestart={() => {}} />);
}

describe("Result — catatan sumber faktor emisi", () => {
  it("tidak menampilkan singkatan DESNZ kepada tamu", () => {
    renderResult();
    expect(screen.queryByText(/DESNZ/)).toBeNull();
  });

  it("tetap menyebut ketiga penerbit faktor beserta tahunnya", () => {
    renderResult();
    const note = screen.getByText(/^Factors:/);
    expect(note.textContent).toContain("UK Government 2026");
    expect(note.textContent).toContain("NZ Ministry for the Environment 2026");
    expect(note.textContent).toContain("Greenview 2026");
  });
});

describe("Result — redesigned footprint and absorption flow", () => {
  it("shows the total and category breakdown with the Figma labels", () => {
    renderResult();

    expect(screen.getByRole("heading", { name: "Your total carbon footprint" })).toBeDefined();
    expect(screen.getByText("422.8")).toBeDefined();
    expect(screen.getByText("Land Travel")).toBeDefined();
    expect(screen.getByText("Air Travel")).toBeDefined();
    expect(screen.getByText("Hotel Stays")).toBeDefined();
  });

  it("exposes the visual emissions breakdown to assistive technology", () => {
    renderResult();

    expect(screen.getByRole("img", { name: "Emissions breakdown chart" })).toBeDefined();
  });

  it("fills the donut from the actual category sum even below one kilogram", () => {
    render(<Result result={{ groundKg: 0.2, flightKg: 0, hotelKg: 0, totalKg: 0.2 }} showFlight={false} onRestart={() => {}} />);

    const chart = screen.getByRole("img", { name: "Emissions breakdown chart" });
    expect(chart.style.background).toContain("100%");
  });

  it("uses a neutral donut when a restored result contains no emissions", () => {
    render(<Result result={{ groundKg: 0, flightKg: 0, hotelKg: 0, totalKg: 0 }} showFlight={false} onRestart={() => {}} />);

    const chart = screen.getByRole("img", { name: "Emissions breakdown chart" });
    expect(chart.style.background).toBe("rgb(234, 246, 253)");
    expect(screen.getByText("No emissions recorded")).toBeDefined();
  });

  it("exposes a touch-sized active carousel page and announces comparison changes", () => {
    renderResult();

    const carousel = screen.getByRole("region", { name: "Daily Activities Comparison" });
    const pages = within(carousel).getAllByRole("button", { name: /Go to comparison/ });
    const track = within(carousel).getByTestId("comparison-track");
    expect(pages[0].getAttribute("aria-current")).toBe("true");
    expect(pages[0].className).toContain("h-6");
    expect(track.style.transform).toBe("translate3d(-0%, 0, 0)");
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");

    fireEvent.click(within(carousel).getByRole("button", { name: "Next comparison" }));
    expect(pages[0].getAttribute("aria-current")).toBeNull();
    expect(pages[1].getAttribute("aria-current")).toBe("true");
    expect(track.style.transform).toBe("translate3d(-100%, 0, 0)");
  });

  it("keeps Absorb Now sticky and links it directly to the Blue Carbon Package page", () => {
    renderResult();
    const actionBar = screen.getByRole("complementary", { name: "Absorption action" });
    expect(actionBar.className).toContain("sticky");

    const absorbLink = within(actionBar).getByRole("link", { name: "Absorb Now" });
    expect(absorbLink.getAttribute("href")).toBe("https://www.carbonethics.co/blue-carbon-package");
    expect(absorbLink.getAttribute("target")).toBe("_blank");
    expect(absorbLink.getAttribute("rel")).toContain("noopener");
    expect(screen.queryByRole("link", { name: "View Detail" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Blue Carbon Package" })).toBeDefined();
  });

  it("derives the mangrove quantity and renders Start over as a borderless centered action", () => {
    renderResult();

    expect(screen.getAllByText("4 mangroves")).toHaveLength(2);
    expect(screen.getByText(/Rp125\.000/)).toBeDefined();
    expect(screen.getByText("1 mangrove seedling and e-certificate")).toBeDefined();
    expect(screen.getByText("Shoreline protection for local communities")).toBeDefined();
    expect(screen.getByText("3 years monitoring through Digital Monitoring Dashboard")).toBeDefined();
    expect(screen.queryByText(/Seagrass research/i)).toBeNull();
    const startOver = screen.getByRole("button", { name: "Start over" });
    expect(startOver.className).toContain("bg-transparent");
    expect(startOver.className).toContain("border-0");
  });
});
