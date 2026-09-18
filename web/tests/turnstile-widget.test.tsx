import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { TurnstileWidget } from "@/src/features/calculator/components/TurnstileWidget";

/**
 * Skenario nyata yang diaudit sebelum event: challenges.cloudflare.com diblok firewall WiFi
 * venue (atau Cloudflare sedang bermasalah). Skripnya tidak pernah termuat, jadi widget tidak
 * pernah mengirim token -- dan tanpa sinyal apa pun, tamu cuma melihat kotak kosong lalu mentok
 * di layar terakhir dengan pesan "try again" yang tidak akan pernah berhasil.
 */
beforeEach(() => {
  vi.useFakeTimers();
  delete (window as { turnstile?: unknown }).turnstile;
  document.querySelectorAll("script").forEach((s) => s.remove());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TurnstileWidget saat skrip Cloudflare tidak bisa dimuat", () => {
  it("melapor lewat onUnavailable setelah menunggu, bukan diam selamanya", async () => {
    const onUnavailable = vi.fn();
    render(<TurnstileWidget onVerify={() => {}} onUnavailable={onUnavailable} />);

    expect(onUnavailable).not.toHaveBeenCalled(); // belum -- masih dalam masa tunggu wajar
    await vi.advanceTimersByTimeAsync(10_000);

    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });

  it("widget yang berhasil dirender TIDAK dilaporkan tidak tersedia", async () => {
    const onUnavailable = vi.fn();
    (window as unknown as { turnstile: unknown }).turnstile = {
      render: () => "widget-1",
      reset: () => {},
    };

    render(<TurnstileWidget onVerify={() => {}} onUnavailable={onUnavailable} />);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(onUnavailable).not.toHaveBeenCalled();
  });
});
