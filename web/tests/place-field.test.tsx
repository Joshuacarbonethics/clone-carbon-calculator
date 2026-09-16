import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/src/features/calculator/components/MapPicker", () => ({
  MapPicker: ({ onPick, onClose }: { onPick: (lat: number, lng: number) => void; onClose: () => void }) => (
    <div>
      <button type="button" onClick={() => onPick(-6.2024081, 106.8234493)}>fake-map-confirm</button>
      <button type="button" onClick={onClose}>fake-map-close</button>
    </div>
  ),
}));

import { PlaceField } from "@/src/features/calculator/components/PlaceField";

const WAIT = { timeout: 3_000 };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

function mockFetch(body: unknown) {
  return vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    void input;
    void init;
    return jsonResponse(body);
  });
}

describe("PlaceField live suggestions", () => {
  it("shows suggestions automatically without a Search button", async () => {
    const fetchMock = mockFetch({
      candidates: [{ label: "Monas, Jakarta", lat: -6.2, lng: 106.8 }],
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "Monas" } });

    await screen.findByRole("button", { name: "Monas, Jakarta" }, WAIT);
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ query: "Monas" });
  });

  it("shows the map action above the input and selects a reverse-geocoded map point", async () => {
    const fetchMock = mockFetch({ candidate: { label: "Dekat Monas" } });
    const onChange = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="To" value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Search on map" }));
    fireEvent.click(await screen.findByText("fake-map-confirm"));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith({
      typed: "",
      label: "Dekat Monas",
      lat: -6.2024081,
      lng: 106.8234493,
    }));
  });

  it("debounces typing and searches only the latest query", async () => {
    const fetchMock = mockFetch({
      candidates: [{ label: "Jakarta Selatan", lat: -6.3, lng: 106.8 }],
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    const input = screen.getByLabelText("From");
    fireEvent.change(input, { target: { value: "Jak" } });
    fireEvent.change(input, { target: { value: "Jakarta Se" } });

    await screen.findByRole("button", { name: "Jakarta Selatan" }, WAIT);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ query: "Jakarta Se" });
  });

  it("ignores a suggestion response after the query has changed", async () => {
    let resolveFirst!: (response: Response) => void;
    const first = new Promise<Response>((resolve) => { resolveFirst = resolve; });
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      const body = JSON.parse(String(init?.body)) as { query: string };
      if (body.query === "Monas") return first;
      return jsonResponse({ candidates: [{ label: "Jakarta Selatan", lat: -6.3, lng: 106.8 }] });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    const input = screen.getByLabelText("From");
    fireEvent.change(input, { target: { value: "Monas" } });
    await screen.findByText("Searching…", {}, WAIT);

    fireEvent.change(input, { target: { value: "Jakarta" } });
    await act(async () => {
      resolveFirst(new Response(JSON.stringify({
        candidates: [{ label: "Old Monas result", lat: -6.2, lng: 106.8 }],
      }), { status: 200 }));
      await first;
    });

    expect(screen.queryByRole("button", { name: "Old Monas result" })).toBeNull();
    await screen.findByRole("button", { name: "Jakarta Selatan" }, WAIT);
  });

  it("does not let a delayed map lookup overwrite a newer typed selection", async () => {
    let resolveMap!: (response: Response) => void;
    const mapResponse = new Promise<Response>((resolve) => { resolveMap = resolve; });
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      const body = JSON.parse(String(init?.body)) as { query?: string; lat?: number };
      if (body.lat !== undefined) return mapResponse;
      return jsonResponse({ candidates: [{ label: "Jakarta Selatan", lat: -6.3, lng: 106.8 }] });
    });
    const onChange = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="To" value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Search on map" }));
    fireEvent.click(await screen.findByText("fake-map-confirm"));

    const input = screen.getByLabelText("To");
    fireEvent.change(input, { target: { value: "Jakarta" } });
    fireEvent.click(await screen.findByRole("button", { name: "Jakarta Selatan" }, WAIT));

    await act(async () => {
      resolveMap(new Response(JSON.stringify({ candidate: { label: "Old map point" } }), { status: 200 }));
      await mapResponse;
    });

    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenLastCalledWith({
      typed: "Jakarta",
      label: "Jakarta Selatan",
      lat: -6.3,
      lng: 106.8,
    });
    expect(screen.queryByText("fake-map-confirm")).toBeNull();
  });
});
