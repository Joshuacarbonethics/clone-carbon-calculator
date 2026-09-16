import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { About } from "@/src/features/calculator/screens/About";

afterEach(cleanup);

const EMPTY = { name: "", email: "", phoneNumber: "", organization: "" };

describe("About redesigned profile form", () => {
  it("renders four profile fields and no legacy guest category", () => {
    render(<About value={EMPTY} onChange={() => {}} onNext={() => {}} />);

    for (const label of ["Full name", "Email address", "Phone number", "Organization"]) {
      expect(screen.getByLabelText(label)).toBeDefined();
    }
    expect(screen.queryByText("Guest category")).toBeNull();
  });

  it("requires all fields and focuses the first invalid control", () => {
    const onNext = vi.fn();
    render(<About value={EMPTY} onChange={() => {}} onNext={onNext} />);

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByText("Enter your full name")).toBeDefined();
    expect(screen.getByText("Enter a valid email address")).toBeDefined();
    expect(screen.getByText("Enter your phone number")).toBeDefined();
    expect(screen.getByText("Enter your organization")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("Full name"));
    expect(onNext).not.toHaveBeenCalled();
  });

  it("uses the shared permissive phone validation", () => {
    const onNext = vi.fn();
    render(<About
      value={{ name: "Budi", email: "budi@example.com", phoneNumber: "phone", organization: "CarbonEthics" }}
      onChange={() => {}}
      onNext={onNext}
    />);

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByText("Enter a valid phone number (6-30 characters)")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("Phone number"));
    expect(onNext).not.toHaveBeenCalled();
  });

  it("rejects an organization longer than the shared 120 character limit", () => {
    const onNext = vi.fn();
    render(<About
      value={{ name: "Budi", email: "budi@example.com", phoneNumber: "+62 812 3456", organization: "A".repeat(121) }}
      onChange={() => {}}
      onNext={onNext}
    />);

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByText("Organization must be at most 120 characters")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("Organization"));
    expect(onNext).not.toHaveBeenCalled();
  });

  it("continues when all four fields are valid", () => {
    const onNext = vi.fn();
    render(<About
      value={{ name: "Budi", email: "budi@example.com", phoneNumber: "+62 812 3456", organization: "CarbonEthics" }}
      onChange={() => {}}
      onNext={onNext}
    />);

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
