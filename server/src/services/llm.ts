import { config } from "../config";

export interface LlmOptions {
  apiKey?: string | null; // per-user override; falls back to server env
  model?: string | null; // per-user override; falls back to server env
  temperature?: number;
  maxTokens?: number;
}

export class LlmError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

/**
 * Call OpenRouter's chat completions endpoint.
 * Model is fully configurable: per-user setting > DEFAULT_MODEL env > openrouter/auto.
 */
export async function chatCompletion(
  systemPrompt: string,
  userPrompt: string,
  opts: LlmOptions = {}
): Promise<{ text: string; model: string }> {
  const apiKey = opts.apiKey || config.openrouter.apiKey;
  const model = opts.model || config.openrouter.defaultModel;

  if (!apiKey) {
    throw new LlmError(
      "No OpenRouter API key configured. Add one in Settings, or set OPENROUTER_API_KEY on the server.",
      400
    );
  }

  const res = await fetch(`${config.openrouter.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": config.openrouter.appUrl,
      "X-Title": "Vantage News Tracker",
    },
    body: JSON.stringify({
      model,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens ?? 4000,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    let detail = body.slice(0, 300);
    try {
      detail = JSON.parse(body)?.error?.message || detail;
    } catch {
      /* keep raw */
    }
    throw new LlmError(`OpenRouter error (${res.status}): ${detail}`, res.status === 401 ? 401 : 502);
  }

  const data = (await res.json()) as any;
  const text: string = data?.choices?.[0]?.message?.content ?? "";
  if (!text) throw new LlmError("OpenRouter returned an empty response.", 502);
  return { text, model: data?.model || model };
}

/** Extract a JSON object from an LLM reply that may include code fences or prose. */
export function extractJson(text: string): any {
  const cleaned = text.replace(/```json/gi, "```").trim();
  const fenced = cleaned.match(/```([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : cleaned;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new LlmError("Could not find JSON in the model response. Try a stronger model in Settings.", 502);
  }
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new LlmError("Model returned malformed JSON. Try again or pick a stronger model in Settings.", 502);
  }
}
