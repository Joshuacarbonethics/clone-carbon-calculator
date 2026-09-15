import { beforeEach, describe, expect, it, vi } from "vitest";

const { geocode } = vi.hoisted(() => ({ geocode: vi.fn() }));
vi.mock("@/src/lib/distance", () => ({ geocode }));

const { allow } = vi.hoisted(() => ({ allow: vi.fn(() => true) }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "test-ip" }));

import { POST } from "@/app/api/geocode/route";

beforeEach(() => {
  geocode.mockReset();
  allow.mockReset();
  allow.mockReturnValue(true);
});

describe("POST /api/geocode — body cacat", () => {
  it("body JSON null tidak melempar dan mengembalikan 400", async () => {
    const req = new Request("http://localhost/api/geocode", { method: "POST", body: "null" });
    const res = await POST(req);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(geocode).not.toHaveBeenCalled();
  });

  it("query berupa angka (bukan string) tidak melempar dan mengembalikan 400", async () => {
    const req = new Request("http://localhost/api/geocode", {
      method: "POST",
      body: JSON.stringify({ query: 123 }),
    });
    const res = await POST(req);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(geocode).not.toHaveBeenCalled();
  });
});
