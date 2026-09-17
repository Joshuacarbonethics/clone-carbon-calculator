import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JourneyProgress } from "@/src/features/calculator/components/JourneyProgress";

afterEach(cleanup);

describe("JourneyProgress", () => {
  it("shows only the selected travel categories without About You", () => {
    render(
      <JourneyProgress
        modes={{ ground: false, flight: true, hotel: true }}
        active="flight"
        completed={new Set()}
        onNavigate={() => {}}
      />,
    );

    expect(screen.queryByText("About You")).toBeNull();
    expect(screen.queryByText("Ground Trips")).toBeNull();
    expect(screen.getByText("Flight")).toBeDefined();
    expect(screen.getByText("Hotel Stays")).toBeDefined();
  });

  it("allows direct navigation to every selected category", () => {
    const onNavigate = vi.fn();
    render(
      <JourneyProgress
        modes={{ ground: true, flight: true, hotel: false }}
        active="ground"
        completed={new Set()}
        onNavigate={onNavigate}
      />,
    );

    const flight = screen.getByRole("button", { name: "Flight" }) as HTMLButtonElement;
    expect(flight.disabled).toBe(false);
    fireEvent.click(flight);
    expect(onNavigate).toHaveBeenCalledWith("flight");
  });

  it("keeps the completion check visible on the active completed category", () => {
    render(
      <JourneyProgress
        modes={{ ground: true, flight: true, hotel: true }}
        active="hotel"
        completed={new Set(["ground", "hotel"])}
        onNavigate={() => {}}
      />,
    );

    const hotel = screen.getByRole("button", { name: "Hotel Stays" });
    expect(hotel.getAttribute("aria-current")).toBe("step");
    const hotelStatusId = hotel.getAttribute("aria-describedby");
    expect(hotelStatusId).toBeTruthy();
    expect(document.getElementById(hotelStatusId ?? "")?.textContent).toBe("Completed");
    expect(within(hotel).getByText("Completed")).toBeDefined();
    expect(within(screen.getByRole("button", { name: "Ground Trips" })).getByText("Completed")).toBeDefined();
    expect(within(screen.getByRole("button", { name: "Flight" })).queryByText("Completed")).toBeNull();
  });
});
