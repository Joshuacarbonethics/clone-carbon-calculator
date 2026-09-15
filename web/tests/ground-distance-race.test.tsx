import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Ground } from "@/src/features/calculator/screens/Ground";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

interface Deferred { promise: Promise<Response>; resolve: (r: Response) => void }
function deferred(): Deferred {
  let resolve!: (r: Response) => void;
  const promise = new Promise<Response>((res) => { resolve = res; });
  return { promise, resolve };
}

function geocodeResponse(label: string, lat: number, lng: number) {
  return Promise.resolve(new Response(JSON.stringify({ candidates: [{ label, lat, lng }] }), { status: 200 }));
}

// Ketik query, klik Search DI DALAM baris field yang benar (bukan sembarang tombol "Search" di
// layar -- From dan To bisa sama-sama dalam mode edit), lalu pilih kandidat yang muncul.
async function pickPlace(fieldLabel: string, query: string, candidateLabel: string) {
  const input = screen.getByLabelText(fieldLabel);
  fireEvent.change(input, { target: { value: query } });
  const row = input.parentElement!;
  fireEvent.click(within(row).getByRole("button", { name: "Search" }));
  const radio = await screen.findByLabelText(candidateLabel);
  fireEvent.click(radio);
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
    await screen.findByText("≈ 50 km each way");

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
