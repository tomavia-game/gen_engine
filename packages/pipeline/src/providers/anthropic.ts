import Anthropic from "@anthropic-ai/sdk";
import { RefusalError, SchemaRejectedError } from "../util/retry";
import { instructedJsonSuffix, looksLikeSchemaRejection, parseJsonText } from "./json";
import type { ImageInput, JsonRequest, Usage } from "./types";

const FALLBACK_MODELS = /^claude-(opus-5-[56]|sonnet-5-[56]|fable-5)/;
const CACHE_CONTEXT_MIN_CHARS = 4000;

export interface ClaudeResult {
  value: unknown;
  usage: Usage;
  stop: string;
  model: string;
}

export class AnthropicProvider {
  readonly client: Anthropic;
  constructor(apiKey: string | undefined, authToken?: string) {
    this.client = new Anthropic({ apiKey: apiKey ?? null, authToken: authToken ?? null, maxRetries: 0 });
  }

  async json(model: string, req: JsonRequest, opts: { instructed?: boolean; images?: ImageInput[] } = {}): Promise<ClaudeResult> {
    const userContent: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (req.context) {
      userContent.push({
        type: "text",
        text: req.context,
        ...(req.context.length >= CACHE_CONTEXT_MIN_CHARS ? { cache_control: { type: "ephemeral" as const } } : {}),
      });
    }
    for (const im of opts.images ?? []) {
      userContent.push({
        type: "image",
        source: { type: "base64", media_type: im.mediaType as "image/png" | "image/jpeg" | "image/webp" | "image/gif", data: im.base64 },
      });
    }
    userContent.push({ type: "text", text: opts.instructed ? req.user + instructedJsonSuffix(req.schema) : req.user });

    const withFallback = FALLBACK_MODELS.test(model);
    const params: Anthropic.Beta.Messages.MessageCreateParamsStreaming = {
      model,
      max_tokens: req.maxTokens ?? 16000,
      stream: true,
      system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userContent }],
      thinking: { type: "adaptive" },
      output_config: {
        effort: req.effort ?? "medium",
        ...(opts.instructed ? {} : { format: { type: "json_schema", schema: req.schema as unknown as Record<string, unknown> } }),
      },
      ...(withFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    };
    const { stream: _s, ...streamParams } = params;
    void _s;
    const stream = this.client.beta.messages.stream(streamParams);
    const timer = setTimeout(() => stream.abort(), req.timeoutMs);
    let msg: Anthropic.Beta.Messages.BetaMessage;
    try {
      msg = await stream.finalMessage();
    } catch (err) {
      if (!opts.instructed && looksLikeSchemaRejection(err)) throw new SchemaRejectedError(String((err as Error).message));
      throw err;
    } finally {
      clearTimeout(timer);
    }
    const u = msg.usage;
    const usage: Usage = {
      tokensIn: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
      tokensOut: u.output_tokens ?? 0,
      cachedIn: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
      images: 0,
    };
    if (msg.stop_reason === "refusal") {
      const why = msg.stop_details && "explanation" in msg.stop_details ? String(msg.stop_details.explanation ?? "") : "";
      throw Object.assign(new RefusalError(why || "declined"), { usage, stop: "refusal" });
    }
    const text = msg.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const stop = String(msg.stop_reason ?? "");
    if (stop === "schema_enforcement_failed") {
      throw Object.assign(new Error(`${req.label}: reply was not valid JSON for the schema`), { usage, stop, raw: text.slice(0, 6000), retryable: true });
    }
    try {
      return { value: parseJsonText(text), usage, model: msg.model, stop };
    } catch {
      const why = stop === "max_tokens" ? "output hit max_tokens" : "reply was not valid JSON";
      throw Object.assign(new Error(`${req.label}: ${why}`), { usage, stop, raw: text.slice(0, 6000) });
    }
  }
}
