import { createServer } from "node:http";
import { once } from "node:events";
import { afterEach, expect, it, vi } from "vitest";
import { chatOptions, forOpenAI } from "../lib/openai-models";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("keeps alternate providers and existing request objects intact", () => {
  const original = { model: "other", messages: [], temperature: 0.45, max_tokens: 30 };
  expect(forOpenAI(original)).toBe(original);
  expect(chatOptions("claude-sonnet-4-5", 0.4)).toEqual({ temperature: 0.4 });
  const luna = { ...original, model: "gpt-6-luna", top_p: 0.7 };
  expect(forOpenAI(luna)).toEqual({
    model: luna.model,
    messages: [],
    reasoning_effort: "none",
    max_completion_tokens: 30,
  });
  expect(luna.temperature).toBe(0.45);
});

it("sends real SDK chat, tools, streaming, lightweight, visual and override requests only to the local fixture", async () => {
  const requests: any[] = [];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const buf of req) raw += buf;
    const body = JSON.parse(raw);
    requests.push({ path: req.url, ...body });
    if (body.stream) {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end(
        'data: {"choices":[{"index":0,"delta":{"content":"Fixture output."},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'
      );
    } else {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          model: body.model,
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: "Fixture output." },
              finish_reason: "stop",
            },
          ],
        })
      );
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw Error("No port");
    for (const env of [
      "DW_AI_MODEL_CHAT",
      "DW_AI_CHAT_BASE_URL",
      "DW_AI_CHAT_API_KEY",
      "DW_AI_MODEL_LIGHTWEIGHT",
      "DW_AI_MODEL_CHECK",
      "OPENAI_API_KEY",
      "PERPLEXITY_API_KEY",
      "AI_INTEGRATIONS_PERPLEXITY_API_KEY",
    ])
      vi.stubEnv(env, "");
    vi.stubEnv("AI_INTEGRATIONS_OPENAI_BASE_URL", "http://127.0.0.1:" + address.port + "/v1");
    vi.stubEnv("AI_INTEGRATIONS_OPENAI_API_KEY", "local-fixture");
    const chat = await import("../openai");
    const engine = await import("../ai-engine");
    const text = "Give a fictional walker one small step.";
    expect(await chat.generateChatResponse(text, [])).toBe("Fixture output.");
    const write = vi.fn();
    const stream = await chat.detectIntentAndRespondStreaming(text, [], undefined, { write });
    expect(stream.response).toBe("Fixture output.");
    expect(write).toHaveBeenCalled();
    await engine.chatComplete([{ role: "user", content: text }], {
      task: "check",
      maxTokens: 95,
      jsonMode: true,
    });
    await chat.openai.chat.completions.create({
      model: "gpt-6-luna",
      temperature: 0.6,
      max_tokens: 60,
      messages: [
        {
          role: "user",
          content: [{ type: "image_url", image_url: { url: "data:image/png;base64,AA==" } }],
        },
      ],
    });
    await engine.chatComplete([{ role: "user", content: text }], {
      task: "check",
      model: "alternate",
      maxTokens: 30,
      temperature: 0.1,
    });
    expect(requests).toHaveLength(5);
    for (const [index, req] of requests.slice(0, 4).entries()) {
      expect(req).toMatchObject({
        path: "/v1/chat/completions",
        model: "gpt-6-luna",
        reasoning_effort: "none",
        max_completion_tokens: [1200, 1200, 95, 60][index],
      });
      expect(req).not.toHaveProperty("temperature");
      expect(req).not.toHaveProperty("max_tokens");
    }
    expect(requests[0].tools.length).toBeGreaterThan(0);
    expect(requests[1]).toMatchObject({ stream: true, tool_choice: "auto" });
    expect(requests[2].response_format).toEqual({ type: "json_object" });
    expect(requests[3].messages[0].content[0].type).toBe("image_url");
    expect(requests[4]).toMatchObject({ model: "alternate", temperature: 0.1, max_tokens: 30 });
    expect(requests[4]).not.toHaveProperty("reasoning_effort");
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
