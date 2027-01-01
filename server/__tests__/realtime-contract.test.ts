import { afterEach, beforeEach, expect, it, vi } from "vitest";
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { registerRealtimeRoutes } from "../routes/realtime";
const fixture = vi.hoisted(() => ({
  snapshot: vi.fn(async () => ({ identity: { firstName: "Fiction" } })),
  quota: vi.fn(),
}));
vi.mock("../routes/_shared", () => ({
  requireAuth: (req: any, res: any, next: () => void) => {
    req.session = { userId: "test-owner" };
    next();
  },
  requirePaidOrQuota: () => (_req: any, _res: any, next: () => void) => {
    fixture.quota();
    next();
  },
}));
vi.mock("../storage", () => ({ storage: {} }));
vi.mock("../lib/dw-role-pick-log", () => ({ logDwRolePick: vi.fn() }));
vi.mock("../lib/user-context", () => ({
  getUserContextSnapshot: fixture.snapshot,
  toPromptString: () => "FICTIONAL_CONTEXT",
}));
import { once } from "node:events";
const transport = fetch;
let server: Server;
const upstream = vi.fn();
beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("DWAI_CHAT_LOCAL_ONLY", "0");
  vi.stubEnv("AI_INTEGRATIONS_OPENAI_API_KEY", "fixture-key");
  vi.stubEnv("AI_INTEGRATIONS_OPENAI_BASE_URL", "http://127.0.0.1:1/v1");
  vi.stubGlobal("fetch", upstream);
  const app = express();
  app.use(express.json());
  registerRealtimeRoutes(app);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
});
afterEach(() => {
  server.close();
  server.closeAllConnections();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const post = (body: object) =>
  transport(
    "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api/realtime/session",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
  );
it("rejects stale account and disabled voice before quota and AI", async () => {
  expect((await post({ expectedOwner: "old-owner" })).status).toBe(409);
  vi.stubEnv("DWAI_CHAT_LOCAL_ONLY", "1");
  expect((await post({ includeContext: true })).status).toBe(503);
  expect(fixture.snapshot).not.toHaveBeenCalled();
  expect(fixture.quota).not.toHaveBeenCalled();
  expect(upstream).not.toHaveBeenCalled();
});
it.each([true, false])(
  "uses current audio session contract, personal context opted in = %s",
  async (includeContext) => {
    upstream.mockResolvedValueOnce(
      Response.json({
        value: "temporary",
        expires_at: Math.ceil(Date.now() / 1000) + 60,
        session: { id: "sample" },
      })
    );
    const res = await post({
      expectedOwner: "test-owner",
      mode: "coach",
      includeContext,
      userContextSummary: "PRIVATE_TURN",
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(body.clientSecret).toBe("temporary");
    expect(JSON.stringify(body)).not.toContain("fixture-key");
    const [url, request] = upstream.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:1/v1/realtime/client_secrets");
    const { session } = JSON.parse(request.body);
    expect(session).toMatchObject({
      type: "realtime",
      model: "gpt-realtime-2.1-mini",
      reasoning: { effort: "low" },
      output_modalities: ["audio"],
      audio: {
        input: { transcription: { model: "gpt-transcribe" }, turn_detection: { interrupt_response: true } },
        output: { voice: expect.any(String) },
      },
    });
    expect(fixture.snapshot).toHaveBeenCalledTimes(Number(includeContext));
    for (const s of ["PRIVATE_TURN", "FICTIONAL_CONTEXT"])
      expect(session.instructions.includes(s)).toBe(includeContext);
  }
);
it.each([{ value: "bad-model", expires_at: 4000000000, session: { model: "different" } }, { value: "expired", expires_at: 1 }, { client_secret: { value: "legacy" } }, {}])(
  "refuses invalid or expired token",
  async (payload) => {
    upstream.mockResolvedValueOnce(Response.json(payload));
    const response = await post({});
    expect(response.status).toBe(502);
    expect(await response.text()).not.toMatch(/expired|legacy/);
  }
);
