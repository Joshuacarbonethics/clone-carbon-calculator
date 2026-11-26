import { beforeEach, describe, expect, it, vi } from "vitest";
import { callGateway, GatewayError } from "@/src/lib/gateway";

beforeEach(() => {
  process.env.APPS_SCRIPT_URL = "https://example.test/exec";
  process.env.APPS_SCRIPT_SECRET = "rahasia";
  vi.restoreAllMocks();
});

describe("callGateway", () => {
  it("melempar GatewayError ketika ok=false, walau HTTP 200", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify({ ok: false, error: "secret tidak cocok" }), { status: 200 })));
    await expect(callGateway("rateCard")).rejects.toBeInstanceOf(GatewayError);
  });

  it("mengirim secret di body dan mengembalikan data", async () => {
    const spy = vi.fn<(input: RequestInfo | URL, init: RequestInit) => Promise<Response>>(async () =>
      new Response(JSON.stringify({ ok: true, data: { rowCount: 0, rows: [] } }), { status: 200 }));
    vi.stubGlobal("fetch", spy);
    const data = await callGateway<{ rowCount: number }>("rateCard");
    expect(data.rowCount).toBe(0);
    const body = JSON.parse(spy.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ action: "rateCard", secret: "rahasia" });
  });
});
