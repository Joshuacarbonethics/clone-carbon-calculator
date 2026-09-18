import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LiveTotal } from "@/src/features/calculator/components/LiveTotal";

describe("LiveTotal", () => {
  it("menampilkan total sejauh ini begitu ada angka > 0", () => {
    render(<LiveTotal totalKg={12.3} />);
    expect(screen.getByText(/12\.3 kg CO2e so far/i)).toBeDefined();
  });

  it("tidak menampilkan apa pun kalau totalnya masih 0 (belum ada trip diisi)", () => {
    render(<LiveTotal totalKg={0} />);
    expect(screen.queryByText(/kg CO2e/i)).toBeNull();
  });
});
