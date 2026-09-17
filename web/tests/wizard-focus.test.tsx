import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildRateCard } from "@/src/lib/ratecard";
import { Wizard } from "@/src/features/calculator/Wizard";
import { RATE_CARD_ROWS } from "./fixtures/ratecard";

afterEach(cleanup);

const rateCard = buildRateCard(RATE_CARD_ROWS);

describe("Wizard step-transition focus", () => {
  it("memindahkan fokus ke <h1> screen baru setelah transisi step, dan h1 itu tabIndex={-1}", () => {
    render(<Wizard rateCard={rateCard} event="Test Event" />);

    // Step awal: "intro". Pindah ke "about" lewat tombol Start.
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    const aboutHeading = screen.getByRole("heading", { level: 1, name: "About you" });
    // tabIndex={-1} dibutuhkan supaya <h1> ini bisa jadi target .focus() -- lihat komentar di Wizard.tsx.
    expect(aboutHeading.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(aboutHeading);

    // Isi form minimal supaya validasi "About" lolos, lalu lanjut ke "modes".
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Budi" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "budi@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+62 812-345-678" } });
    fireEvent.change(screen.getByLabelText("Organization"), { target: { value: "CarbonEthics" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    const modesHeading = screen.getByRole("heading", { level: 1, name: "How did you travel to this event?" });
    expect(modesHeading.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(modesHeading);
  });
});
