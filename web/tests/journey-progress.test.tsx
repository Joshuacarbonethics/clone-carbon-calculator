import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JourneyProgress } from "@/src/features/calculator/components/JourneyProgress";

afterEach(cleanup);

describe("JourneyProgress", () => {
  it("shows About and only the selected travel categories", () => {
    render(
      <JourneyProgress
        modes={{ ground: false, flight: true, hotel: true }}
        active="flight"
        visited={new Set(["about", "flight"])}
        onNavigate={() => {}}
      />,
    );

    expect(screen.getByText("About You")).toBeDefined();
    expect(screen.queryByText("Ground Trips")).toBeNull();
    expect(screen.getByText("Flight")).toBeDefined();
    expect(screen.getByText("Hotel Stays")).toBeDefined();
  });

  it("allows navigation to visited steps", () => {
    const onNavigate = vi.fn();
    render(
      <JourneyProgress
        modes={{ ground: true, flight: true, hotel: false }}
        active="flight"
        visited={new Set(["about", "ground", "flight"])}
        onNavigate={onNavigate}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ground Trips" }));
    expect(onNavigate).toHaveBeenCalledWith("ground");
    fireEvent.click(screen.getByRole("button", { name: "About You" }));
    expect(onNavigate).toHaveBeenCalledWith("about");
  });

  it("shows but disables selected future steps", () => {
    const onNavigate = vi.fn();
    render(
      <JourneyProgress
        modes={{ ground: true, flight: false, hotel: true }}
        active="ground"
        visited={new Set(["about", "ground"])}
        onNavigate={onNavigate}
      />,
    );

    const future = screen.getByRole("button", { name: "Hotel Stays" }) as HTMLButtonElement;
    expect(future.disabled).toBe(true);
    fireEvent.click(future);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("marks the active category as the current step", () => {
    render(
      <JourneyProgress
        modes={{ ground: true, flight: true, hotel: true }}
        active="hotel"
        visited={new Set(["about", "ground", "flight", "hotel"])}
        onNavigate={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Hotel Stays" }).getAttribute("aria-current")).toBe("step");
  });
});
