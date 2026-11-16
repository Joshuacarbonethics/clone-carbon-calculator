import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Intro } from "@/src/features/calculator/screens/Intro";

describe("Intro", () => {
  it("menampilkan identitas CarbonEthics dan panduan persiapan perjalanan", () => {
    render(<Intro event="Indonesia International Sustainability Forum" onStart={() => {}} />);

    const logo = screen.getByAltText("CarbonEthics");
    expect(logo.getAttribute("src")).toContain("Logo_Horizontal_White.png");
    expect(screen.getByRole("heading", { name: /Carbon Footprint Calculator/ })).toBeDefined();
    expect(screen.getAllByText(/Indonesia International Sustainability Forum/).length).toBeGreaterThan(0);
    expect(screen.getByText("Where you travelled from")).toBeDefined();
    expect(screen.getByText("Your airports, if you flew")).toBeDefined();
    expect(screen.getByText("Your hotel and number of nights")).toBeDefined();
    expect(screen.getByText(/We assume round trip travel/)).toBeDefined();
  });

  it("memulai wizard dari tombol Start Calculate", () => {
    const onStart = vi.fn();
    render(<Intro event="" onStart={onStart} />);

    fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
