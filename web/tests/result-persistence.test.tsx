import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Wizard } from "@/src/features/calculator/Wizard";
import { clearResult, loadResult, saveResult } from "@/src/features/calculator/state";
import { buildRateCard } from "@/src/lib/ratecard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

const rc = buildRateCard(RATE_CARD_ROWS);
const saved = {
  result: { groundKg: 5.5, flightKg: 360.2, hotelKg: 57.1, totalKg: 422.8 },
  showFlight: true,
};

beforeEach(() => {
  clearResult();
  localStorage.clear();
});

afterEach(() => cleanup());

/**
 * Tanpa ini, satu refresh di layar hasil menghapus jerih payah tamu sepenuhnya: draft memang
 * sengaja dibuang setelah submit, dan step "result" tidak pernah ikut disimpan -- jadi tamu
 * kembali ke layar pembuka tanpa cara apa pun melihat angkanya lagi.
 */
describe("hasil bertahan setelah halaman dimuat ulang", () => {
  it("hasil tersimpan -> langsung membuka layar hasil, bukan layar pembuka", () => {
    saveResult(saved);

    render(<Wizard rateCard={rc} event="" />);

    expect(screen.getByText(/Your travel footprint/i)).toBeDefined();
    expect(screen.getByText(/422\.8/)).toBeDefined();
  });

  it("tanpa hasil tersimpan -> tetap mulai dari layar pembuka", () => {
    render(<Wizard rateCard={rc} event="" />);
    expect(screen.queryByText(/Your travel footprint/i)).toBeNull();
  });

  it("Start over membuang hasil tersimpan, bukan cuma memindah layar", () => {
    saveResult(saved);
    render(<Wizard rateCard={rc} event="" />);

    fireEvent.click(screen.getByText("Start over"));

    expect(loadResult()).toBeNull();
    expect(screen.queryByText(/Your travel footprint/i)).toBeNull();
  });

  it("menyimpan apakah ada penerbangan, supaya catatan radiative forcing tidak hilang saat dipulihkan", () => {
    saveResult(saved);
    render(<Wizard rateCard={rc} event="" />);
    expect(screen.getByText(/radiative forcing/i)).toBeDefined();
  });
});
