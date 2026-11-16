import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Ground } from "@/src/features/calculator/screens/Ground";
import { haversineKm } from "@/src/lib/calc";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};
const WAIT = { timeout: 3_000 };

interface Deferred { promise: Promise<Response>; resolve: (r: Response) => void }
function deferred(): Deferred {
  let resolve!: (r: Response) => void;
  const promise = new Promise<Response>((res) => { resolve = res; });
  return { promise, resolve };
}

function geocodeResponse(label: string, lat: number, lng: number) {
  return Promise.resolve(new Response(JSON.stringify({ candidates: [{ label, lat, lng }] }), { status: 200 }));
}

// Ketik query, tunggu live suggestion, lalu pilih kandidat yang muncul.
async function pickPlace(fieldLabel: string, query: string, candidateLabel: string) {
  const input = screen.getByLabelText(fieldLabel);
  fireEvent.change(input, { target: { value: query } });
  fireEvent.click(await screen.findByRole("button", { name: candidateLabel }, WAIT));
}

// Klik "Change" pada field yang SAAT INI menampilkan `displayedLabel` (bukan field lain yang
// kebetulan juga sedang menampilkan tombol "Change").
function clickChange(displayedLabel: string) {
  const row = screen.getByText(displayedLabel).closest("div")!;
  fireEvent.click(within(row).getByRole("button", { name: "Change" }));
}

describe("Ground /api/distance stale-response race (Fix 1)", () => {
  it("menerapkan km dari pasangan from/to TERKINI, bukan respons basi dari pasangan lama yang sudah ditinggalkan", async () => {
    const distanceCalls: { to: { lat: number; lng: number }; d: Deferred }[] = [];

    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        query?: string;
        to?: { lat: number; lng: number };
      };
      if (url.startsWith("/api/geocode")) {
        if (body.query === "Origin") return geocodeResponse("Origin HQ", 1, 1);
        if (body.query === "Dest A") return geocodeResponse("Destination A", 2, 2);
        if (body.query === "Dest B") return geocodeResponse("Destination B", 3, 3);
        return geocodeResponse("Unknown", 0, 0);
      }
      if (url.startsWith("/api/distance")) {
        const d = deferred();
        distanceCalls.push({ to: body.to!, d });
        return d.promise;
      }
      throw new Error(`fetch tidak terduga di tes: ${url}`);
    }));

    render(<Ground rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} />);

    // Pilih From sekali, lalu To pertama kali -> memicu request /api/distance PERTAMA
    // (Origin -> Destination A), sengaja belum di-resolve.
    await pickPlace("From", "Origin", "Origin HQ");
    await pickPlace("To", "Dest A", "Destination A");
    await waitFor(() => expect(distanceCalls).toHaveLength(1));
    expect(distanceCalls[0].to).toMatchObject({ lat: 2, lng: 2 });

    // Guest klik "Change" pada To SEBELUM respons pertama datang, lalu pilih tujuan LAIN --
    // ini memicu request /api/distance KEDUA (Origin -> Destination B).
    clickChange("Destination A");
    await pickPlace("To", "Dest B", "Destination B");
    await waitFor(() => expect(distanceCalls).toHaveLength(2));
    expect(distanceCalls[1].to).toMatchObject({ lat: 3, lng: 3 });

    // Respons untuk pasangan SAAT INI (Destination B) datang duluan.
    distanceCalls[1].d.resolve(new Response(JSON.stringify({ km: 50 }), { status: 200 }));
    await screen.findByText("≈ 50 km each way", {}, WAIT);

    // Respons BASI untuk pasangan yang sudah ditinggalkan (Destination A) baru datang belakangan.
    distanceCalls[0].d.resolve(new Response(JSON.stringify({ km: 999 }), { status: 200 }));
    // Beri waktu seluruh rantai microtask respons basi itu (fetch -> res.json() -> setTrips)
    // untuk benar-benar jalan, supaya kalau bug-nya masih ada, ia sempat menimpa state.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    // km yang benar (dari pasangan yang sebenarnya dipilih guest) harus tetap bertahan.
    expect(screen.getByText("≈ 50 km each way")).toBeDefined();
    expect(screen.queryByText(/999/)).toBeNull();
  });
});

/**
 * Menekan Continue selagi /api/distance untuk sebuah trip MASIH berjalan: km-nya null dan
 * distanceFailed masih false, jadi sebelum perbaikan tidak ada satu pun cabang validasi yang
 * menangkapnya. Validasi lolos tanpa error, lalu toTrip() mengembalikan null karena km falsy
 * dan trip itu tersaring keluar dari array -- trip tamu lenyap dari submission tanpa tanda.
 */
describe("Ground menekan Continue selagi jarak belum selesai dihitung", () => {
  function stubFetch(onDistance: (d: Deferred) => void) {
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body ?? "{}")) as { query?: string };
      if (url.startsWith("/api/geocode")) {
        if (body.query === "Origin") return geocodeResponse("Origin HQ", 1, 1);
        return geocodeResponse("Destination A", 2, 2);
      }
      if (url.startsWith("/api/distance")) {
        const d = deferred();
        onDistance(d);
        return d.promise;
      }
      throw new Error(`fetch tidak terduga di tes: ${url}`);
    }));
  }

  async function fillTripWithPendingDistance() {
    const calls: Deferred[] = [];
    stubFetch((d) => calls.push(d));
    const onNext = vi.fn();
    const onChange = vi.fn();
    render(<Ground rateCard={rc} value={[]} onChange={onChange} onNext={onNext} onBack={noop} />);
    // Moda dan bahan bakar diisi lengkap supaya satu-satunya hal yang belum siap adalah jarak --
    // kalau Continue tertahan, itu karena jarak, bukan karena field lain yang kosong.
    fireEvent.click(screen.getByLabelText("Car"));
    fireEvent.click(screen.getByLabelText("Petrol"));
    await pickPlace("From", "Origin", "Origin HQ");
    await pickPlace("To", "Dest A", "Destination A");
    await waitFor(() => expect(calls).toHaveLength(1));
    return { calls, onNext, onChange, submit: () => fireEvent.click(screen.getByRole("button", { name: "Continue" })) };
  }

  it("menahan Continue dan menampilkan pesan, bukan membuang trip diam-diam", async () => {
    const { onNext, onChange, submit } = await fillTripWithPendingDistance();

    submit();

    expect(screen.getByText("Still working out the distance — try again in a moment")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
    // Yang paling berbahaya: lolos ke langkah berikutnya dengan array KOSONG.
    expect(onChange).not.toHaveBeenCalled();
  });

  it("removes the stale pending message as soon as distance resolves", async () => {
    const { calls, submit } = await fillTripWithPendingDistance();
    submit();
    expect(screen.getByText(/Still working out the distance/)).toBeDefined();

    calls[0].resolve(new Response(JSON.stringify({ km: 17.1 }), { status: 200 }));
    await screen.findByText(/17\.1 km each way/, {}, WAIT);
    expect(screen.queryByText(/Still working out the distance/)).toBeNull();
  });

  it("begitu jarak selesai, Continue jalan normal dan trip ikut terkirim", async () => {
    const { calls, onNext, onChange, submit } = await fillTripWithPendingDistance();

    calls[0].resolve(new Response(JSON.stringify({ km: 42 }), { status: 200 }));
    await screen.findByText("≈ 42 km each way", {}, WAIT);

    submit();

    expect(onNext).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({ mode: "car", choice: "petrol", oneWayKm: 42, distanceSource: "maps" }),
    ]);
  });

  it("uses a haversine estimate automatically when route lookup fails", async () => {
    const { calls, onNext, onChange, submit } = await fillTripWithPendingDistance();

    calls[0].resolve(new Response("{}", { status: 502 }));
    const expectedKm = Math.round(haversineKm({ lat: 1, lng: 1 }, { lat: 2, lng: 2 }) * 10) / 10;
    await screen.findByText(new RegExp(`${expectedKm} km each way.*estimated`), {}, WAIT);
    expect(screen.queryByLabelText("Estimated distance (km, one way)")).toBeNull();

    submit();

    expect(screen.queryByText("Still working out the distance — try again in a moment")).toBeNull();
    expect(onNext).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({ oneWayKm: expectedKm, distanceSource: "haversine" }),
    ]);
  });

  it("keeps a very short haversine fallback positive instead of dropping the trip", async () => {
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body ?? "{}")) as { query?: string };
      if (url.startsWith("/api/geocode")) {
        if (body.query === "Origin") return geocodeResponse("Origin HQ", 0, 0);
        return geocodeResponse("Nearby destination", 0, 0.0002);
      }
      if (url.startsWith("/api/distance")) {
        return Promise.resolve(new Response("{}", { status: 502 }));
      }
      throw new Error(`fetch tidak terduga di tes: ${url}`);
    }));

    const onNext = vi.fn();
    const onChange = vi.fn();
    render(<Ground rateCard={rc} value={[]} onChange={onChange} onNext={onNext} onBack={noop} />);
    fireEvent.click(screen.getByLabelText("Car"));
    fireEvent.click(screen.getByLabelText("Petrol"));
    await pickPlace("From", "Origin", "Origin HQ");
    await pickPlace("To", "Nearby", "Nearby destination");

    await screen.findByText("≈ 0.1 km each way (estimated)", {}, WAIT);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(onNext).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({ oneWayKm: 0.1, distanceSource: "haversine" }),
    ]);
  });
});
