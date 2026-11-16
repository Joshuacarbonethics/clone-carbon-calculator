import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryModal } from "@/src/features/calculator/components/CategoryModal";

afterEach(cleanup);

describe("CategoryModal", () => {
  const selectedFlight = { ground: false, flight: true, hotel: false };

  it("is an accessible named dialog and focuses its close button", () => {
    render(<CategoryModal value={selectedFlight} onSave={() => {}} onClose={() => {}} />);

    expect(screen.getByRole("dialog", { name: "Choose category" })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close category selection" }));
    expect(screen.getByLabelText("Air Travel")).toHaveProperty("checked", true);
  });

  it("requires at least one saved category", () => {
    const onSave = vi.fn();
    render(<CategoryModal value={{ ground: false, flight: false, hotel: false }} onSave={onSave} onClose={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert").textContent).toContain("Select at least one category");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves its temporary selection only after Save is clicked", () => {
    const onSave = vi.fn();
    render(<CategoryModal value={selectedFlight} onSave={onSave} onClose={() => {}} />);

    fireEvent.click(screen.getByLabelText("Land Travel"));
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith({ ground: true, flight: true, hotel: false });
  });

  it("discards temporary changes when Escape closes", () => {
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(<CategoryModal value={selectedFlight} onSave={onSave} onClose={onClose} />);

    fireEvent.click(screen.getByLabelText("Land Travel"));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("closes without saving from the X button", () => {
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(<CategoryModal value={selectedFlight} onSave={onSave} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close category selection" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("closes from the backdrop but not from the dialog panel", () => {
    const onClose = vi.fn();
    render(<CategoryModal value={selectedFlight} onSave={() => {}} onClose={onClose} />);

    fireEvent.click(screen.getByRole("dialog", { name: "Choose category" }));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("category-modal-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
