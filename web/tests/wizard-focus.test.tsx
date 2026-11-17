import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildRateCard } from "@/src/lib/ratecard";
import { Wizard } from "@/src/features/calculator/Wizard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const rateCard = buildRateCard(RATE_CARD_ROWS);

describe("Wizard step-transition focus", () => {
  it("memindahkan fokus ke <h1> screen baru setelah transisi step, dan h1 itu tabIndex={-1}", () => {
    render(<Wizard rateCard={rateCard} event="Test Event" />);

    // Step awal: "intro". Pindah ke "about" lewat tombol Start Calculate.
    fireEvent.click(screen.getByRole("button", { name: "Start Calculate" }));

    const aboutHeading = screen.getByRole("heading", { level: 1, name: "Participant Details" });
    // tabIndex={-1} dibutuhkan supaya <h1> ini bisa jadi target .focus() -- lihat komentar di Wizard.tsx.
    expect(aboutHeading.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(aboutHeading);

    // Isi semua field wajib supaya validasi "About" lolos, lalu buka modal kategori.
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Budi" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "budi@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+62 812 3456" } });
    fireEvent.change(screen.getByLabelText("Organization"), { target: { value: "CarbonEthics" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByRole("dialog", { name: "Choose category" })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close category selection" }));
  });
});
