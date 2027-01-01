import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { Request, Response } from "express";
const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("../openai", () => ({
  openai: { chat: { completions: { create: read } } },
  getAiConfigStatus: () => ({ configured: true }),
}));
import { visualReading } from "../visual-reading";
const frame = { photo: "data:image/jpeg;base64,/9j/AA==", consent: true, purpose: "label" };
async function submit(body: unknown) {
  const res = { status: vi.fn().mockReturnThis(), set: vi.fn().mockReturnThis(), json: vi.fn() };
  await visualReading({ body } as Request, res as unknown as Response);
  expect(res.set).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  return res;
}
describe("opt-in frame reading", () => {
  beforeEach(() => {
    read.mockReset();
    vi.stubEnv("DWAI_CHAT_LOCAL_ONLY", "0");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it("requires confirmation, a recognized purpose and a bounded JPEG", async () => {
    for (const variant of [
      { consent: false },
      { purpose: "irrelevant" },
      { photo: "https://example.test" },
      { photo: frame.photo + "A".repeat(1600000) },
    ]) {
      const res = await submit({ ...frame, ...variant });
      expect(res.status).toHaveBeenCalledWith(400);
    }
    expect(read).not.toHaveBeenCalled();
  });
  it("does not send a frame in local-only mode", async () => {
    vi.stubEnv("DWAI_CHAT_LOCAL_ONLY", "1");
    expect((await submit(frame)).status).toHaveBeenCalledWith(503);
    expect(read).not.toHaveBeenCalled();
  });
  it("rejects truncated or unreadable results", async () => {
    for (const [finish_reason, content] of [
      ["length", "oats"],
      ["stop", "UNREADABLE"],
    ]) {
      read.mockResolvedValueOnce({ choices: [{ finish_reason, message: { content } }] });
      expect((await submit(frame)).status).toHaveBeenCalledWith(422);
    }
  });
  it("returns just the reviewed reading", async () => {
    read.mockResolvedValue({
      choices: [{ finish_reason: "stop", message: { content: "Oats, water." } }],
    });
    const res = await submit(frame);
    expect(read.mock.calls[0][0].store).toBe(false);
    expect(res.json).toHaveBeenCalledWith({ text: "Oats, water." });
  });
});
