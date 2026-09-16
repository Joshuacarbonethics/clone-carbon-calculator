import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

interface ClickEvent { latlng: { lat: number; lng: number } }

const state = vi.hoisted(() => ({ onClick: null as null | ((e: ClickEvent) => void) }));

// react-leaflet butuh layout/canvas nyata yang tidak tersedia di jsdom. Kita mock boundary-nya
// dan verifikasi WIRING kita sendiri (handler klik terdaftar, marker muncul, onPick dipanggil
// dengan lat/lng yang benar) -- bukan matematika proyeksi Leaflet, yang bukan tanggung jawab kita.
vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TileLayer: () => null,
  Marker: ({ position }: { position: [number, number] }) => (
    <div data-testid="marker">{position.join(",")}</div>
  ),
  useMapEvents: (handlers: { click: (e: ClickEvent) => void }) => {
    state.onClick = handlers.click;
    return null;
  },
  useMap: () => ({ invalidateSize: () => {} }),
}));

import { MapPicker } from "@/src/features/calculator/components/MapPicker";

afterEach(() => {
  cleanup();
  state.onClick = null;
});

describe("MapPicker", () => {
  it("tombol konfirmasi disabled sebelum ada titik yang diklik", () => {
    render(<MapPicker onPick={() => {}} onClose={() => {}} />);
    const button = screen.getByRole("button", { name: "Use this location" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("klik di peta menampilkan marker dan mengaktifkan tombol konfirmasi", () => {
    render(<MapPicker onPick={() => {}} onClose={() => {}} />);
    act(() => state.onClick!({ latlng: { lat: -6.2, lng: 106.8 } }));
    expect(screen.getByTestId("marker")).toBeDefined();
    const button = screen.getByRole("button", { name: "Use this location" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });

  it("konfirmasi memanggil onPick dengan lat/lng PERSIS yang diklik", () => {
    const onPick = vi.fn();
    render(<MapPicker onPick={onPick} onClose={() => {}} />);
    act(() => state.onClick!({ latlng: { lat: -6.2024081, lng: 106.8234493 } }));
    fireEvent.click(screen.getByRole("button", { name: "Use this location" }));
    expect(onPick).toHaveBeenCalledWith(-6.2024081, 106.8234493);
  });

  it("tombol Close memanggil onClose tanpa memanggil onPick", () => {
    const onClose = vi.fn();
    const onPick = vi.fn();
    render(<MapPicker onPick={onPick} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close map" }));
    expect(onClose).toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();
  });
});
