import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Ground } from "@/src/features/calculator/screens/Ground";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rc = buildRateCard(RATE_CARD_ROWS);
const noop = () => {};

function geocodeResponse(label: string, lat: number, lng: number) {
  return Promise.resolve(new Response(JSON.stringify({ candidates: [{ label, lat, lng }] }), { status: 200 }));
}

async function pickPlace(fieldLabel: string, query: string, candidateLabel: string) {
  const input = screen.getByLabelText(fieldLabel);
  fireEvent.change(input, { target: { value: query } });
  const option = await screen.findByRole("button", { name: candidateLabel });
  fireEvent.click(option);
}

describe("Ground memanggil previewTotal dengan trip yang SEDANG diisi, sebelum Continue ditekan", () => {
  it("previewTotal dipanggil dengan array KOSONG sebelum trip lengkap, lalu dengan trip lengkap begitu semua field terisi -- tanpa menekan Continue", async () => {
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body ?? "{}")) as { query?: string };
      if (url.startsWith("/api/geocode")) {
        if (body.query === "Origin") return geocodeResponse("Origin HQ", 1, 1);
        return geocodeResponse("Destination A", 2, 2);
      }
      if (url.startsWith("/api/distance")) return Promise.resolve(new Response(JSON.stringify({ km: 17.1 }), { status: 200 }));
      throw new Error(`fetch tidak terduga: ${url}`);
    }));

    const previewTotal = vi.fn().mockReturnValue(0);
    render(<Ground rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} previewTotal={previewTotal} />);

    // Belum ada apa-apa diisi -> previewTotal dipanggil dengan ground kosong.
    expect(previewTotal).toHaveBeenCalledWith({ ground: [] });

    fireEvent.click(screen.getByLabelText("Car"));
    fireEvent.click(screen.getByLabelText("Petrol"));
    await pickPlace("From", "Origin", "Origin HQ");
    await pickPlace("To", "Dest A", "Destination A");
    await screen.findByText("≈ 17.1 km each way");

    // Trip sudah lengkap SECARA LOKAL -- previewTotal harus sudah dipanggil dengan trip itu,
    // padahal Continue belum pernah ditekan dan onChange (ke parent) belum pernah dipanggil.
    expect(previewTotal).toHaveBeenCalledWith({
      ground: [expect.objectContaining({ mode: "car", choice: "petrol", oneWayKm: 17.1 })],
    });
  });

  it("menampilkan angka yang dikembalikan previewTotal di layar (bukan cuma memanggilnya)", () => {
    const previewTotal = vi.fn().mockReturnValue(12.3);
    render(<Ground rateCard={rc} value={[]} onChange={noop} onNext={noop} onBack={noop} previewTotal={previewTotal} />);
    expect(screen.getByText("12.3")).toBeDefined();
    expect(screen.getByText("kg CO₂e")).toBeDefined();
  });
});
