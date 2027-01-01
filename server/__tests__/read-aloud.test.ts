import { EventEmitter } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readScript } from "../lib/read-aloud";

const fixture = vi.hoisted(() => ({ opened: vi.fn(), send: vi.fn(), terminate: vi.fn() }));
vi.mock("ws", async () => {
  const { EventEmitter } = await import("node:events");
  return {
    default: class extends EventEmitter {
      static CLOSED = 3;
      readyState = 1;
      constructor(url: URL, options: unknown) {
        super();
        fixture.opened(this, url.href, options);
      }
      send = fixture.send;
      terminate = fixture.terminate;
    },
  };
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("DWAI_CHAT_LOCAL_ONLY", "0");
  vi.stubEnv("AI_INTEGRATIONS_OPENAI_BASE_URL", "https://gateway.invalid/v1/");
  vi.stubEnv("AI_INTEGRATIONS_OPENAI_API_KEY", "fixture");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const script = "Take one small step.";
function begin(signal?: AbortSignal) {
  const result = readScript(script, { voice: "nova", signal });
  const socket: EventEmitter = fixture.opened.mock.calls[0][0];
  const send = (type: string, extra: object = {}) =>
    socket.emit("message", Buffer.from(JSON.stringify({ type, ...extra })), false);
  const open = () =>
    send("session.created", { session: { type: "realtime", model: "gpt-realtime-2.1-mini" } });
  const header = { response_id: "demo", item_id: "item", content_index: 0, output_index: 0 };
  const start = () => send("response.created", { response: { id: "demo" } });
  const audio = (data = "AQACAA==", id = "demo") =>
    send("response.output_audio.delta", { ...header, response_id: id, delta: data });
  const done = () => send("response.output_audio.done", header);
  const finish = (transcript = script, status = "completed", type = "output_audio") =>
    send("response.done", {
      response: {
        id: "demo",
        status,
        output_modalities: ["audio"],
        output: [
          { id: "item", status, type: "message", role: "assistant", content: [{ type, transcript }] },
        ],
      },
    });
  return { result, socket, open, start, audio, done, finish, send };
}
it("sends a single out-of-conversation reading and returns 24 kHz mono WAV", async () => {
  const p = begin();
  expect(fixture.opened.mock.calls[0][1]).toBe(
    "wss://gateway.invalid/v1/realtime?model=gpt-realtime-2.1-mini"
  );
  expect(fixture.opened.mock.calls[0][2].followRedirects).toBe(false);
  expect(fixture.send).not.toHaveBeenCalled();
  p.open();
  p.start();
  p.audio();
  p.done();
  p.finish();
  const b = await p.result;
  expect(fixture.send).toHaveBeenCalledOnce();
  const { type, response } = JSON.parse(fixture.send.mock.calls[0][0]);
  expect(type).toBe("response.create");
  expect(response).toMatchObject({
    conversation: "none",
    output_modalities: ["audio"],
    tools: [],
    max_output_tokens: 2400,
    audio: { output: { voice: "coral", format: { type: "audio/pcm", rate: 24000 } } },
  });
  expect(response.input).toEqual([
    { type: "message", role: "user", content: [{ type: "input_text", text: script }] },
  ]);
  expect(b.toString("ascii", 0, 4)).toBe("RIFF");
  expect([b.readUInt16LE(22), b.readUInt32LE(24), b.readUInt32LE(40)]).toEqual([1, 24000, 4]);
  expect(b.subarray(44).toString("hex")).toBe("01000200");
  expect(fixture.terminate).toHaveBeenCalledOnce();
});
it("also accepts a matching legacy gateway audio part", async () => {
  const p = begin();
  p.open();
  p.start();
  p.audio();
  p.done();
  p.finish(script, "completed", "audio");
  await expect(p.result).resolves.toHaveLength(48);
  expect(fixture.send).toHaveBeenCalledOnce();
});
it.each([
  "output_text",
  "input_audio",
  "unknown part",
  "changed item",
  "mixed chunks",
  "wrong end",
  "incomplete item",
  "other role",
  "extra content",
  "extra output",
  "wrong modality",
])("refuses %s even with matching words", async (fault) => {
  const p = begin();
  p.open();
  p.start();
  p.audio();
  const other = { response_id: "demo", item_id: "other", output_index: 0, content_index: 0 };
  if (fault === "mixed chunks") p.send("response.output_audio.delta", { ...other, delta: "AQACAA==" });
  if (fault === "wrong end") p.send("response.output_audio.done", other);
  else p.done();
  const part = {
    type: ["output_text", "input_audio", "unknown part"].includes(fault) ? fault : "output_audio",
    transcript: script,
  };
  const item = {
    id: fault === "changed item" ? "other" : "item",
    type: "message",
    role: fault === "other role" ? "user" : "assistant",
    status: fault === "incomplete item" ? "incomplete" : "completed",
    content: fault === "extra content" ? [part, part] : [part],
  };
  p.send("response.done", {
    response: {
      id: "demo",
      status: "completed",
      output_modalities: [fault === "wrong modality" ? "text" : "audio"],
      output: fault === "extra output" ? [item, item] : [item],
    },
  });
  await expect(p.result).rejects.toThrow("incomplete");
  expect(fixture.send).toHaveBeenCalledOnce();
  expect(fixture.terminate).toHaveBeenCalledOnce();
});
it.each([
  "wrong model",
  "repeat",
  "changed words",
  "interrupted",
  "mismatch",
  "bad base64",
  "empty",
  "missing end",
  "close",
  "timeout",
  "abort",
  "error",
])("rejects %s without a second generation", async (issue) => {
  vi.useFakeTimers();
  const c = new AbortController();
  const p = begin(c.signal);
  if (issue === "wrong model") p.send("session.created", { session: { model: "other" } });
  else p.open();
  if (issue === "repeat") p.open();
  if (issue === "abort") c.abort();
  if (issue === "error") p.send("error");
  if (issue === "close") p.socket.emit("close");
  if (issue === "timeout") vi.advanceTimersByTime(14001);
  p.start();
  if (issue !== "empty")
    p.audio(issue === "bad base64" ? "***" : "AQACAA==", issue === "mismatch" ? "other" : "demo");
  if (issue !== "missing end") p.done();
  p.finish(
    issue === "changed words" ? "Take two steps." : script,
    issue === "interrupted" ? "incomplete" : "completed"
  );
  await expect(p.result).rejects.toThrow("incomplete");
  expect(fixture.terminate).toHaveBeenCalledOnce();
  expect(fixture.send.mock.calls).toHaveLength(issue === "wrong model" ? 0 : 1);
});
it("never opens a socket on invalid input, disabled mode, missing authorization or insecure gateway", async () => {
  await expect(readScript("x".repeat(1001))).rejects.toThrow();
  vi.stubEnv("DWAI_CHAT_LOCAL_ONLY", "1");
  await expect(readScript(script)).rejects.toThrow();
  vi.stubEnv("DWAI_CHAT_LOCAL_ONLY", "0");
  vi.stubEnv("AI_INTEGRATIONS_OPENAI_BASE_URL", "http://gateway.invalid");
  await expect(readScript(script)).rejects.toThrow();
  vi.stubEnv("AI_INTEGRATIONS_OPENAI_API_KEY", "");
  vi.stubEnv("OPENAI_API_KEY", "");
  await expect(readScript(script)).rejects.toThrow();
  expect(fixture.opened).not.toHaveBeenCalled();
});
