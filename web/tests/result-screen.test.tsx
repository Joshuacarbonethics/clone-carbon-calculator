import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Result } from "@/src/features/calculator/screens/Result";

afterEach(() => cleanup());

const result = { groundKg: 5.5, flightKg: 360.2, hotelKg: 57.1, totalKg: 422.8 };

function renderResult(showFlight = true) {
  render(<Result result={result} showFlight={showFlight} onRestart={() => {}} />);
}

describe("Result — catatan sumber faktor emisi", () => {
  // Permintaan ESG (Kak Divine): singkatan lembaganya tidak perlu tampil ke tamu. Ini MURNI teks
  // tampilan -- kolom `source` di rate card (yang ikut tertulis ke sheet untuk audit) tetap
  // menyebut BEIS/DEFRA/DESNZ lengkap dan sengaja tidak disentuh.
  it("tidak lagi menampilkan singkatan DESNZ ke tamu", () => {
    renderResult();
    expect(screen.queryByText(/DESNZ/)).toBeNull();
  });

  it("tetap menyebut ketiga penerbit faktor beserta tahunnya", () => {
    renderResult();
    const note = screen.getByText(/^Factors:/);
    expect(note.textContent).toContain("UK Government 2026");
    expect(note.textContent).toContain("NZ Ministry for the Environment 2026");
    expect(note.textContent).toContain("Greenview 2026");
  });
});
