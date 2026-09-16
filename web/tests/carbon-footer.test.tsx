import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CarbonFooter } from "@/src/features/calculator/components/CarbonFooter";

afterEach(cleanup);

describe("CarbonFooter", () => {
  it("shows a one-decimal footprint and exposes an accessible forward action", () => {
    const onNext = vi.fn();
    render(<CarbonFooter totalKg={4.24} onNext={onNext} />);

    expect(screen.getByText("Your Carbon Footprint")).toBeDefined();
    expect(screen.getByText("4.2")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("does not allow the forward action while disabled", () => {
    const onNext = vi.fn();
    render(<CarbonFooter totalKg={0} onNext={onNext} disabled />);

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onNext).not.toHaveBeenCalled();
  });
});
