import { useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

interface ClickEvent { latlng: { lat: number; lng: number } }

const state = vi.hoisted(() => ({ onClick: null as null | ((event: ClickEvent) => void) }));

vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TileLayer: () => null,
  Marker: ({ position }: { position: [number, number] }) => <div data-testid="marker">{position.join(",")}</div>,
  useMapEvents: (handlers: { click: (event: ClickEvent) => void }) => {
    state.onClick = handlers.click;
    return null;
  },
  useMap: () => ({ invalidateSize: () => {}, getCenter: () => ({ lat: -2.5, lng: 118 }) }),
}));

import { MapPicker } from "@/src/features/calculator/components/MapPicker";

afterEach(() => {
  cleanup();
  state.onClick = null;
});

describe("MapPicker", () => {
  it("keeps confirmation disabled until the user chooses a point", () => {
    render(<MapPicker onPick={() => {}} onClose={() => {}} />);
    expect((screen.getByRole("button", { name: "Use this location" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows a marker and returns the exact selected point", async () => {
    const onPick = vi.fn();
    render(<MapPicker onPick={onPick} onClose={() => {}} />);
    act(() => state.onClick?.({ latlng: { lat: -6.2024081, lng: 106.8234493 } }));

    expect(screen.getByTestId("marker")).toBeDefined();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use this location" }));
    });
    expect(onPick).toHaveBeenCalledWith(-6.2024081, 106.8234493);
  });

  it("closes with the close button without selecting a point", () => {
    const onClose = vi.fn();
    const onPick = vi.fn();
    render(<MapPicker onPick={onPick} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close map" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onPick).not.toHaveBeenCalled();
  });

  it("traps keyboard focus inside the modal", () => {
    render(<MapPicker onPick={() => {}} onClose={() => {}} />);
    const close = screen.getByRole("button", { name: "Close map" });
    const mapCenter = screen.getByRole("button", { name: "Use map center" });

    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(mapCenter);
  });

  it("restores focus to the opener after Escape closes the modal", () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Open map</button>
          {open && <MapPicker onPick={() => {}} onClose={() => setOpen(false)} />}
        </>
      );
    }

    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open map" });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog", { name: "Pick location on map" })).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("lets keyboard users select the current map center", () => {
    render(<MapPicker onPick={() => {}} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Use map center" }));

    expect(screen.getByTestId("marker").textContent).toBe("-2.5,118");
    expect((screen.getByRole("button", { name: "Use this location" }) as HTMLButtonElement).disabled).toBe(false);
  });
});
