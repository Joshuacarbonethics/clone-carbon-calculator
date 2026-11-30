import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Intro } from "@/src/features/calculator/screens/Intro";

describe("Intro", () => {
  it("menampilkan identitas CarbonEthics dan panduan persiapan perjalanan", () => {
    render(<Intro event="Indonesia International Sustainability Forum" onStart={() => {}} />);

    const logo = screen.getByAltText("CarbonEthics Carbon Calculator");
    expect(logo.getAttribute("src")).toContain("ce-calculator-logo.png");
    const cdcLogo = screen.getByAltText("Carbon Digital Conference 2026");
    expect(cdcLogo.getAttribute("src")).toContain("cdc-2026-logo.png");
    expect(screen.getByRole("heading", { name: /Carbon Footprint Calculator/ })).toBeDefined();
    expect(screen.getAllByText(/Indonesia International Sustainability Forum/).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Please Have the Following Details Ready" })).toBeDefined();
    expect(screen.getByText("Departure city or location")).toBeDefined();
    expect(screen.getByText("Departure and arrival airports (for air travel)")).toBeDefined();
    expect(screen.getByText("Accommodation and length of stay")).toBeDefined();
    expect(screen.queryByText(/We assume round trip travel/)).toBeNull();
  });

  it("memulai wizard dari tombol Start Calculate", () => {
    const onStart = vi.fn();
    render(<Intro event="" onStart={onStart} />);

    fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
