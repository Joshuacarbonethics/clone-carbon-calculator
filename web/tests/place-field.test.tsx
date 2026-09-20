import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// MapPicker sendiri (Leaflet) sudah ditest terpisah di map-picker.test.tsx. Di sini kita cuma
// perlu memverifikasi PlaceField MENYAMBUNGKAN MapPicker dengan benar (props onPick/onClose),
// jadi MapPicker diganti stub yang gampang dipicu dari test.
vi.mock("@/src/features/calculator/components/MapPicker", () => ({
  MapPicker: ({ onPick, onClose }: { onPick: (lat: number, lng: number) => void; onClose: () => void }) => (
    <div>
      <button type="button" onClick={() => onPick(-6.2024081, 106.8234493)}>fake-map-confirm</button>
      <button type="button" onClick={onClose}>fake-map-close</button>
    </div>
  ),
}));

import { PlaceField } from "@/src/features/calculator/components/PlaceField";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

// Signature eksplisit (bukan `() => ...`) supaya TS tidak menyimpulkan tipe parameter mock jadi
// tuple kosong -- tanpa ini `fetchMock.mock.calls[0][1]` gagal type-check.
function fetchMockReturning(body: unknown, status = 200) {
  return vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse(body, status));
}

describe("PlaceField — live suggestion", () => {
  it("hasil muncul otomatis begitu >=3 karakter, tanpa tombol Search", async () => {
    const fetchMock = fetchMockReturning({ candidates: [{ label: "Monas, Jakarta", lat: -6.2, lng: 106.8 }] });
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "Monas" } });

    await screen.findByRole("button", { name: "Monas, Jakarta" });
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body).toEqual({ query: "Monas" });
  });

  it("mengetik lagi sebelum jeda debounce selesai cuma menembak 1 request (query terakhir)", async () => {
    const fetchMock = fetchMockReturning({ candidates: [{ label: "Jakarta Selatan", lat: -6.3, lng: 106.8 }] });
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    const input = screen.getByLabelText("From");
    fireEvent.change(input, { target: { value: "Jak" } });
    fireEvent.change(input, { target: { value: "Jakarta Se" } });

    await screen.findByRole("button", { name: "Jakarta Selatan" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.query).toBe("Jakarta Se");
  });

  it("memilih salah satu hasil memanggil onChange dengan Place yang benar", async () => {
    vi.stubGlobal("fetch", vi.fn(() => jsonResponse({ candidates: [{ label: "Monas, Jakarta", lat: -6.2, lng: 106.8 }] })));
    const onChange = vi.fn();
    render(<PlaceField label="From" value={null} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "Monas" } });

    fireEvent.click(await screen.findByRole("button", { name: "Monas, Jakarta" }));
    expect(onChange).toHaveBeenCalledWith({ typed: "Monas", label: "Monas, Jakarta", lat: -6.2, lng: 106.8 });
  });

  it("kalau Photon DAN eskalasi Google sama-sama nggak nemu, 'Not found' tetap tampil tanpa tombol Search more lagi", async () => {
    vi.stubGlobal("fetch", vi.fn(() => jsonResponse({ candidates: [] })));
    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "Alamat aneh" } });

    await screen.findByText("Not found, try a more specific address");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Search more" })).toBeNull());
  });
});

describe("PlaceField — Photon 0 hasil otomatis eskalasi ke Google (tanpa klik)", () => {
  it("Photon 0 hasil -> otomatis nembak provider google tanpa perlu klik Search more", async () => {
    const fetchMock = vi.fn()
      .mockReturnValueOnce(jsonResponse({ candidates: [] }))
      .mockReturnValueOnce(jsonResponse({ candidates: [{ label: "Hasil Google", lat: -6.21, lng: 106.81 }] }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "Alamat aneh" } });

    await screen.findByRole("button", { name: "Hasil Google" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondCallBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(secondCallBody).toEqual({ query: "Alamat aneh", provider: "google" });
    expect(screen.queryByRole("button", { name: "Search more" })).toBeNull();
  });

  it("Photon ADA hasil -> Google TIDAK otomatis ditembak (Search more tetap manual)", async () => {
    const fetchMock = vi.fn(() => jsonResponse({ candidates: [{ label: "Monas, Jakarta", lat: -6.2, lng: 106.8 }] }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "Monas" } });

    await screen.findByRole("button", { name: "Monas, Jakarta" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Search more" })).toBeDefined();
  });
});

describe("PlaceField — Photon ERROR (bukan cuma 0 hasil) juga otomatis eskalasi ke Google", () => {
  it("Photon balas error (503) -> otomatis coba Google, bukan langsung nampilin pesan buntu", async () => {
    const fetchMock = vi.fn()
      .mockReturnValueOnce(jsonResponse({ candidates: [], error: "Lookup unavailable" }, 503))
      .mockReturnValueOnce(jsonResponse({ candidates: [{ label: "Hasil Google", lat: -6.21, lng: 106.81 }] }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "halte summitmas" } });

    await screen.findByRole("button", { name: "Hasil Google" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("exception jaringan (fetch throw) juga tetap eskalasi ke Google", async () => {
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => Promise.reject(new Error("network down")))
      .mockReturnValueOnce(jsonResponse({ candidates: [{ label: "Hasil Google", lat: -6.21, lng: 106.81 }] }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "halte summitmas" } });

    await screen.findByRole("button", { name: "Hasil Google" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("kalau Photon DAN Google dua-duanya gagal, pesannya ngarahin ke 'Search on map' -- bukan istilah teknis", async () => {
    vi.stubGlobal("fetch", vi.fn(() => jsonResponse({ candidates: [], error: "Lookup unavailable" }, 503)));

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "halte summitmas" } });

    await screen.findByText("Couldn't search automatically — try \"Search on map\" instead");
    expect(screen.queryByText("Lookup unavailable")).toBeNull();
  });
});

describe("PlaceField — Search more (fallback Google lewat Apps Script)", () => {
  it("klik Search more MENAMBAH hasil Google di bawah -- bukan mengganti/reset hasil Photon yang sudah ada", async () => {
    const fetchMock = vi.fn()
      .mockReturnValueOnce(jsonResponse({ candidates: [{ label: "Hasil Photon", lat: -6.2, lng: 106.8 }] }))
      .mockReturnValueOnce(jsonResponse({ candidates: [{ label: "Hasil Google", lat: -6.21, lng: 106.81 }] }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "SME Tower" } });
    await screen.findByRole("button", { name: "Hasil Photon" });

    fireEvent.click(screen.getByRole("button", { name: "Search more" }));
    await screen.findByRole("button", { name: "Hasil Google" });

    // Hasil Photon yang sudah tampil TETAP ada -- Google numpuk di bawahnya, kelihatan satu list.
    expect(screen.getByRole("button", { name: "Hasil Photon" })).toBeDefined();
    const secondCallBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(secondCallBody).toEqual({ query: "SME Tower", provider: "google" });
  });

  it("tombol Search more hilang setelah dipakai sekali", async () => {
    const fetchMock = vi.fn()
      .mockReturnValueOnce(jsonResponse({ candidates: [{ label: "Hasil Photon", lat: -6.2, lng: 106.8 }] }))
      .mockReturnValueOnce(jsonResponse({ candidates: [{ label: "Hasil Google", lat: -6.21, lng: 106.81 }] }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "SME Tower" } });
    await screen.findByRole("button", { name: "Hasil Photon" });
    fireEvent.click(screen.getByRole("button", { name: "Search more" }));

    await screen.findByRole("button", { name: "Hasil Google" });
    expect(screen.queryByRole("button", { name: "Search more" })).toBeNull();
  });
});

describe("PlaceField — Search on map", () => {
  it("konfirmasi di MapPicker mereverse-geocode lalu memanggil onChange dengan koordinat yang diklik", async () => {
    const fetchMock = fetchMockReturning({ candidate: { label: "Dekat Monas", lat: -6.2024081, lng: 106.8234493 } });
    vi.stubGlobal("fetch", fetchMock);
    const onChange = vi.fn();

    render(<PlaceField label="From" value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Search on map" }));
    fireEvent.click(await screen.findByText("fake-map-confirm"));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith({
      typed: "", label: "Dekat Monas", lat: -6.2024081, lng: 106.8234493,
    }));
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body).toEqual({ lat: -6.2024081, lng: 106.8234493 });
  });

  it("kalau reverse-geocode tidak ketemu label, tetap jalan dengan label fallback koordinat", async () => {
    vi.stubGlobal("fetch", vi.fn(() => jsonResponse({ candidate: null })));
    const onChange = vi.fn();

    render(<PlaceField label="From" value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Search on map" }));
    fireEvent.click(await screen.findByText("fake-map-confirm"));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith({
      typed: "", label: "Map point (-6.2024, 106.8234)", lat: -6.2024081, lng: 106.8234493,
    }));
  });

  it("kalau reverse-geocode gagal (mis. rate limit), tetap fallback TAPI log alasannya ke console", async () => {
    vi.stubGlobal("fetch", vi.fn(() => jsonResponse({ candidate: null, error: "Too many requests" }, 429)));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onChange = vi.fn();

    render(<PlaceField label="From" value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Search on map" }));
    fireEvent.click(await screen.findByText("fake-map-confirm"));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith({
      typed: "", label: "Map point (-6.2024, 106.8234)", lat: -6.2024081, lng: 106.8234493,
    }));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Too many requests"));
    warn.mockRestore();
  });

  it("tombol Close di MapPicker menutup modal tanpa memanggil onChange", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const onChange = vi.fn();
    render(<PlaceField label="From" value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Search on map" }));
    fireEvent.click(await screen.findByText("fake-map-close"));

    expect(screen.queryByText("fake-map-confirm")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});

/**
 * Venue acara dipin di field "To": hampir semua tamu menuju tempat yang sama, jadi menyuruh
 * mereka mengetik dan memilih alamat yang identik itu kerja sia-sia -- dan tiap tamu bisa
 * memilih titik yang sedikit berbeda, membuat jaraknya tidak konsisten antar kiriman.
 * Pola yang sama sudah dipakai untuk CGK di field penerbangan.
 */
describe("PlaceField — venue yang dipin", () => {
  const VENUE = { label: "Hotel Indonesia Kempinski, Jalan M.H. Thamrin, Jakarta", lat: -6.1952375, lng: 106.8221687 };

  it("muncul sebagai satu-satunya saran begitu field diklik dan masih kosong", () => {
    render(<PlaceField label="To" value={null} onChange={() => {}} pinnedPlace={VENUE} />);

    expect(screen.queryByText(VENUE.label)).toBeNull(); // belum diklik -- belum muncul
    fireEvent.focus(screen.getByLabelText("To"));

    expect(screen.getByText(VENUE.label)).toBeDefined();
  });

  it("dipilih -> mengirim label dan koordinat venue apa adanya", () => {
    const onChange = vi.fn();
    render(<PlaceField label="To" value={null} onChange={onChange} pinnedPlace={VENUE} />);
    fireEvent.focus(screen.getByLabelText("To"));

    fireEvent.click(screen.getByText(VENUE.label));

    expect(onChange).toHaveBeenCalledWith({ typed: "", label: VENUE.label, lat: VENUE.lat, lng: VENUE.lng });
  });

  it("begitu tamu mulai mengetik, venue tidak lagi ditampilkan", () => {
    vi.stubGlobal("fetch", fetchMockReturning({ candidates: [] }));
    render(<PlaceField label="To" value={null} onChange={() => {}} pinnedPlace={VENUE} />);
    fireEvent.focus(screen.getByLabelText("To"));

    fireEvent.change(screen.getByLabelText("To"), { target: { value: "Mo" } });

    expect(screen.queryByText(VENUE.label)).toBeNull();
  });

  it("field tanpa venue (mis. From) tetap kosong saat diklik", () => {
    render(<PlaceField label="From" value={null} onChange={() => {}} />);
    fireEvent.focus(screen.getByLabelText("From"));
    expect(screen.queryByText(VENUE.label)).toBeNull();
  });
});
