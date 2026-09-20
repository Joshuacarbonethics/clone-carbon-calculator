import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Wizard } from "@/src/features/calculator/Wizard";
import { initialState } from "@/src/features/calculator/state";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rateCard = buildRateCard(RATE_CARD_ROWS);

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openAbout() {
  render(<Wizard rateCard={rateCard} event="Test Event" />);
  fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));
}

function completeProfile() {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Budi" } });
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "budi@example.com" } });
  fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+62 812 3456" } });
  fireEvent.change(screen.getByLabelText("Organization"), { target: { value: "CarbonEthics" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

function openReviewWithCompletedFlight() {
  const draft = initialState("Test Event").draft;
  draft.modes = { ground: false, flight: true, hotel: false };
  draft.data = {
    ...draft.data,
    name: "Budi",
    email: "budi@example.com",
    phoneNumber: "+62 812 3456",
    organization: "CarbonEthics",
    flights: [{ from: "UPG", to: "CGK", cabinClass: "Economy" }],
  };
  localStorage.setItem("ecc-draft-v1", JSON.stringify(draft));

  openAbout();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("heading", { name: "Review" })).toBeDefined();
}

function openReviewWithCompletedGround() {
  const draft = initialState("Test Event").draft;
  draft.modes = { ground: true, flight: false, hotel: false };
  draft.data = {
    ...draft.data,
    name: "Budi",
    email: "budi@example.com",
    phoneNumber: "+62 812 3456",
    organization: "CarbonEthics",
    ground: [{
      mode: "car",
      choice: "petrol",
      originTyped: "Jakarta",
      originLabel: "Jakarta",
      originLatLng: { lat: -6.2, lng: 106.8 },
      destinationTyped: "Bogor",
      destinationLabel: "Bogor",
      destinationLatLng: { lat: -6.6, lng: 106.8 },
      oneWayKm: 50,
      distanceSource: "maps",
    }],
  };
  localStorage.setItem("ecc-draft-v1", JSON.stringify(draft));

  openAbout();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("heading", { name: "Review" })).toBeDefined();
}

describe("Wizard redesigned profile flow", () => {
  it("opens categories as a modal and renders only saved categories", () => {
    openAbout();
    completeProfile();

    expect(screen.getByRole("dialog", { name: "Add category" })).toBeDefined();
    fireEvent.click(screen.getByLabelText("Air Travel"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("heading", { name: "Air Travel" })).toBeDefined();
    expect(screen.queryByText("About You")).toBeNull();
    expect(screen.getByText("Flight")).toBeDefined();
    expect(screen.queryByText("Ground Trips")).toBeNull();
    expect(screen.queryByText("Hotel Stays")).toBeNull();
  });

  it("closes the modal without saving and returns focus to Continue", async () => {
    openAbout();
    completeProfile();
    fireEvent.click(screen.getByLabelText("Land Travel"));
    fireEvent.click(screen.getByRole("button", { name: "Close category selection" }));

    expect(screen.queryByRole("dialog", { name: "Add category" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Continue" })));

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect((screen.getByLabelText("Land Travel") as HTMLInputElement).checked).toBe(false);
  });

  it("lets users switch directly between selected categories and keeps partial input", () => {
    openAbout();
    completeProfile();
    fireEvent.click(screen.getByLabelText("Land Travel"));
    fireEvent.click(screen.getByLabelText("Air Travel"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    fireEvent.click(screen.getByRole("radio", { name: "Car" }));
    fireEvent.click(screen.getByRole("button", { name: "Flight" }));
    expect(screen.getByRole("heading", { name: "Air Travel" })).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Ground Trips" }));
    expect((screen.getByRole("radio", { name: "Car" }) as HTMLInputElement).checked).toBe(true);
  });

  it("routes Continue to an incomplete selected category before Review", () => {
    openAbout();
    completeProfile();
    fireEvent.click(screen.getByLabelText("Land Travel"));
    fireEvent.click(screen.getByLabelText("Hotel Stays"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    fireEvent.click(screen.getByRole("button", { name: "Hotel Stays" }));
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Jakarta" } });
    fireEvent.click(screen.getByRole("radio", { name: /^3/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByRole("heading", { name: "Land Travel" })).toBeDefined();
  });

  it("marks and unmarks a category automatically as its fields become valid", async () => {
    openAbout();
    completeProfile();
    fireEvent.click(screen.getByLabelText("Hotel Stays"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const hotelTab = screen.getByRole("button", { name: "Hotel Stays" });
    expect(within(hotelTab).queryByText("Completed")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Enter the city")).toBeDefined();
    expect(screen.getByText("Choose a star rating")).toBeDefined();

    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Jakarta" } });
    fireEvent.click(screen.getByRole("radio", { name: /^3/ }));

    await waitFor(() => expect(within(hotelTab).getByText("Completed")).toBeDefined());
    expect(screen.queryByText("Enter the city")).toBeNull();
    expect(screen.queryByText("Choose a star rating")).toBeNull();

    fireEvent.change(screen.getByLabelText("City"), { target: { value: "" } });
    await waitFor(() => expect(within(hotelTab).queryByText("Completed")).toBeNull());
  });

  it("clears stored items only when a category deselection is saved", async () => {
    const draft = initialState("Test Event").draft;
    draft.modes = { ground: true, flight: true, hotel: false };
    draft.data = {
      ...draft.data,
      name: "Budi",
      email: "budi@example.com",
      phoneNumber: "+62 812 3456",
      organization: "CarbonEthics",
      ground: [{
        mode: "car", choice: "petrol",
        originTyped: "Jakarta", originLabel: "Jakarta", originLatLng: { lat: -6.2, lng: 106.8 },
        destinationTyped: "Bogor", destinationLabel: "Bogor", destinationLatLng: { lat: -6.6, lng: 106.8 },
        oneWayKm: 50, distanceSource: "maps",
      }],
    };
    localStorage.setItem("ecc-draft-v1", JSON.stringify(draft));

    openAbout();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByLabelText("Land Travel"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("heading", { name: "Air Travel" })).toBeDefined();
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("ecc-draft-v1") ?? "{}") as typeof draft;
      expect(stored.data.ground).toEqual([]);
    });
  });

  it("opens Add new from Review and routes a newly selected category to its form", () => {
    openReviewWithCompletedFlight();

    fireEvent.click(screen.getByRole("button", { name: "+ Add new" }));
    expect(screen.getByRole("dialog", { name: "Add category" })).toBeDefined();
    fireEvent.click(screen.getByLabelText("Hotel Stays"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("heading", { name: "Hotel Stays" })).toBeDefined();
  });

  it("returns directly to Review after editing About you", () => {
    openReviewWithCompletedFlight();

    fireEvent.click(screen.getByRole("button", { name: "Edit About you" }));
    expect(screen.getByRole("heading", { name: "About You" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByRole("heading", { name: "Review" })).toBeDefined();
  });

  it("visits every newly selected category before returning to Review", async () => {
    const upg = { iata: "UPG", name: "Sultan Hasanuddin International Airport", city: "Makassar", country: "Indonesia", lat: -5.0616, lng: 119.554, type: "large_airport" };
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({ results: [upg] }), { status: 200 }))));
    openReviewWithCompletedGround();

    fireEvent.click(screen.getByRole("button", { name: "+ Add new" }));
    fireEvent.click(screen.getByLabelText("Air Travel"));
    fireEvent.click(screen.getByLabelText("Hotel Stays"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("heading", { name: "Air Travel" })).toBeDefined();

    fireEvent.focus(screen.getByRole("combobox", { name: "From" }));
    fireEvent.click(await screen.findByRole("option", { name: /Makassar \(UPG\)/ }));
    fireEvent.focus(screen.getByRole("combobox", { name: "To" }));
    fireEvent.click(screen.getByRole("option", { name: /Jakarta \(CGK\)/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Economy" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "Hotel Stays" })).toBeDefined();

    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Jakarta" } });
    fireEvent.click(screen.getByRole("radio", { name: /^3/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "Review" })).toBeDefined();
  });
});
