import { describe, expect, it } from "vitest";
import { allow } from "@/src/lib/ratelimit";

describe("allow", () => {
  it("mengizinkan sampai batas lalu menolak", () => {
    const k = `t-${Math.random()}`;
    expect(allow(k, 3, 60_000, 1000)).toBe(true);
    expect(allow(k, 3, 60_000, 1001)).toBe(true);
    expect(allow(k, 3, 60_000, 1002)).toBe(true);
    expect(allow(k, 3, 60_000, 1003)).toBe(false);
  });
  it("jendela lama tidak dihitung lagi", () => {
    const k = `t-${Math.random()}`;
    for (let i = 0; i < 3; i++) allow(k, 3, 60_000, 0);
    expect(allow(k, 3, 60_000, 60_001)).toBe(true);
  });
});
