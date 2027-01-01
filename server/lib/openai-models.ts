import type { ChatCompletionCreateParamsBase } from "openai/resources/chat/completions";

export const DW_TEXT_MODEL = "gpt-6-luna";
export const DW_TRANSCRIBE_MODEL = "gpt-transcribe";
export const DW_AUDIO_CHAT_MODEL = "gpt-audio-1.5";

// Chat Completions tool calling on Luna requires reasoning to be off. Preserve
// the original parameters for configured alternate providers and fallbacks.
export function chatOptions(model: string, temperature: number) {
  return model === DW_TEXT_MODEL || model.startsWith(DW_TEXT_MODEL + "-")
    ? { reasoning_effort: "none" as const }
    : { temperature };
}

export function taskOptions(model: string, maxTokens: number, temperature: number) {
  const options = chatOptions(model, temperature);
  return options.reasoning_effort === "none"
    ? { ...options, max_completion_tokens: maxTokens }
    : { ...options, max_tokens: maxTokens };
}

export function forOpenAI(params: ChatCompletionCreateParamsBase): ChatCompletionCreateParamsBase {
  if (chatOptions(params.model, 0).reasoning_effort !== "none") return params;
  const { max_tokens, temperature, top_p, ...rest } = params;
  const limit = rest.max_completion_tokens ?? max_tokens;
  return {
    ...rest,
    ...(limit != null && { max_completion_tokens: limit }),
    reasoning_effort: "none",
  };
}
