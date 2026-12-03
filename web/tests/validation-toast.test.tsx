import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryModal } from "@/src/features/calculator/components/CategoryModal";
import { ToastProvider, ToastViewport } from "@/src/features/calculator/components/Toast";
import { About } from "@/src/features/calculator/screens/About";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Validation toast pop-up", () => {
  it("menampilkan toast ringkas saat beberapa field belum diisi dan spesifik saat 1 field invalid", () => {
    const { rerender } = render(
      <ToastProvider>
        <ToastViewport />
        <About
          value={{ name: "", email: "", phoneNumber: "", organization: "" }}
          onChange={() => {}}
          onNext={() => {}}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const multiToast = screen.getByRole("button", {
      name: /Dismiss notification: Please complete 4 required fields/i,
    });
    expect(multiToast.className).toContain("toast-pop-enter");

    rerender(
      <ToastProvider>
        <ToastViewport />
        <About
          value={{
            name: "Budi Santoso",
            email: "budi@example.com",
            phoneNumber: "+6281234567890",
            organization: "",
          }}
          onChange={() => {}}
          onNext={() => {}}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      screen.getByRole("button", { name: /Dismiss notification: Please complete 1 required field/i }),
    ).toBeDefined();
  });

  it("menutup toast saat diklik atau setelah timer selesai", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastViewport />
        <CategoryModal
          value={{ ground: false, flight: false, hotel: false }}
          onSave={() => {}}
          onClose={() => {}}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const toastBtn = screen.getByRole("button", {
      name: /Dismiss notification: Please select at least one category/i,
    });
    expect(toastBtn).toBeDefined();

    fireEvent.click(toastBtn);
    expect(screen.queryByRole("button", { name: /Dismiss notification:/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      screen.getByRole("button", {
        name: /Dismiss notification: Please select at least one category/i,
      }),
    ).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(screen.queryByRole("button", { name: /Dismiss notification:/i })).toBeNull();
  });
});
