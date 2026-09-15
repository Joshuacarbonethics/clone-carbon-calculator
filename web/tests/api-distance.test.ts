import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDistanceKm } = vi.hoisted(() => ({ getDistanceKm: vi.fn() }));
vi.mock("@/src/lib/distance", () => ({ getDistanceKm }));

const { allow } = vi.hoisted(() => ({ allow: vi.fn(() => true) }));
vi.mock("@/src/lib/ratelimit", () => ({ allow, clientIp: () => "test-ip" }));

import { POST } from "@/app/api/distance/route";

beforeEach(() => {
  getDistanceKm.mockReset();
  allow.mockReset();
  allow.mockReturnValue(true);
});

describe("POST /api/distance — body cacat", () => {
  it("body JSON null tidak melempar dan mengembalikan 400", async () => {
    const req = new Request("http://localhost/api/distance", { method: "POST", body: "null" });
    const res = await POST(req);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(getDistanceKm).not.toHaveBeenCalled();
  });
});
