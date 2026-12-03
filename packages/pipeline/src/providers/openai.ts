import OpenAI from "openai";
import { RefusalError, SchemaRejectedError } from "../util/retry";
import { instructedJsonSuffix, looksLikeSchemaRejection, parseJsonText } from "./json";
import type { Effort, ImageInput, ImageRequest, ImageResult, JsonRequest, Moderation, Usage } from "./types";

export interface TextResult {
  value: unknown;
  usage: Usage;
  stop: string;
}

/**
 * OpenAI Responses API with strict json_schema output, plus moderation and images.
 * With `baseURL` the same client serves an API that speaks the Responses protocol
 * (SubQ, see subq.ts); moderation and images exist only on OpenAI itself.
 */
export class OpenAIProvider {
  readonly client: OpenAI;
  constructor(apiKey: string | undefined, opts: { baseURL?: string } = {}) {
    // The workspace proxy injects the real key; the SDK insists on a non-empty value.
    this.client = new OpenAI({ apiKey: apiKey || "proxy-injected", maxRetries: 0, ...(opts.baseURL ? { baseURL: opts.baseURL } : {}) });
  }

  async json(model: string, req: JsonRequest, opts: { instructed?: boolean; images?: ImageInput[] } = {}): Promise<TextResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    const content: OpenAI.Responses.ResponseInputContent[] = [];
    if (req.context) content.push({ type: "input_text", text: req.context });
    for (const im of opts.images ?? []) {
      content.push({ type: "input_image", image_url: `data:${im.mediaType};base64,${im.base64}`, detail: "low" });
    }
    content.push({ type: "input_text", text: opts.instructed ? req.user + instructedJsonSuffix(req.schema) : req.user });
    try {
      const r = await this.client.responses.create(
        {
          model,
          instructions: req.system,
          input: [{ role: "user", content }],
          reasoning: { effort: mapEffort(req.effort) },
          max_output_tokens: req.maxTokens ?? 16000,
          prompt_cache_key: `gen-${req.label}`,
          ...(opts.instructed
            ? {}
            : { text: { format: { type: "json_schema" as const, name: req.schemaName, strict: true, schema: req.schema as unknown as Record<string, unknown> } } }),
        },
        { signal: controller.signal },
      );
      const usage: Usage = {
        tokensIn: r.usage?.input_tokens ?? 0,
        tokensOut: r.usage?.output_tokens ?? 0,
        cachedIn: r.usage?.input_tokens_details?.cached_tokens ?? 0,
        cacheWrite: 0,
        images: 0,
      };
      for (const item of r.output ?? []) {
        if (item.type === "message") {
          for (const c of item.content) if (c.type === "refusal") throw Object.assign(new RefusalError(c.refusal || "declined"), { usage, stop: "refusal" });
        }
      }
      if (r.status === "incomplete") {
        const why = r.incomplete_details?.reason ?? "incomplete";
        throw Object.assign(new Error(`${req.label}: response incomplete (${why})`), { usage, stop: `incomplete:${why}`, raw: r.output_text?.slice(0, 6000) });
      }
      try {
        return { value: parseJsonText(r.output_text), usage, stop: String(r.status ?? "") };
      } catch {
        throw Object.assign(new Error(`${req.label}: reply was not valid JSON`), { usage, stop: String(r.status ?? ""), raw: r.output_text?.slice(0, 6000) });
      }
    } catch (err) {
      if (!opts.instructed && looksLikeSchemaRejection(err)) throw new SchemaRejectedError(String((err as Error).message));
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async moderate(text: string): Promise<Moderation> {
    const r = await this.client.moderations.create({ model: "omni-moderation-latest", input: text.slice(0, 4000) });
    const res = r.results[0];
    const cats = res ? Object.entries(res.categories).filter(([, v]) => v).map(([k]) => k) : [];
    return { flagged: !!res?.flagged, categories: cats };
  }

  async image(model: string, req: ImageRequest): Promise<{ result: ImageResult; usage: Usage }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    try {
      // Cast: the SDK's literal unions lag the image models; the API accepts these fields.
      const params = {
        model,
        prompt: req.prompt,
        size: req.size,
        quality: req.quality,
        output_format: req.format,
        ...(req.compression !== undefined && req.format !== "png" ? { output_compression: req.compression } : {}),
        ...(req.transparent ? { background: "transparent" } : {}),
        n: 1,
      } as unknown as OpenAI.Images.ImageGenerateParamsNonStreaming;
      const r = await this.client.images.generate(params, { signal: controller.signal });
      const b64 = r.data?.[0]?.b64_json;
      if (!b64) throw new Error(`${req.label}: image response had no data`);
      const u = r.usage as { input_tokens?: number; output_tokens?: number; input_tokens_details?: { text_tokens?: number } } | undefined;
      const usage: Usage = {
        tokensIn: u?.input_tokens_details?.text_tokens ?? u?.input_tokens ?? 0,
        tokensOut: u?.output_tokens ?? 0,
        imageTokensOut: u?.output_tokens ?? 0,
        cachedIn: 0,
        cacheWrite: 0,
        images: 1,
      };
      return { result: { bytes: new Uint8Array(Buffer.from(b64, "base64")), mime: `image/${req.format}` }, usage };
    } finally {
      clearTimeout(timer);
    }
  }
}

function mapEffort(e: Effort | undefined): "low" | "medium" | "high" {
  return e ?? "low";
}
