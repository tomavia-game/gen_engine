import OpenAI, { toFile } from "openai";
import { realClock, type Clock } from "../util/clock";
import { RefusalError, SchemaRejectedError } from "../util/retry";
import { readStream, type StreamEvent, type StreamLimit } from "./stream";
import { instructedJsonSuffix, looksLikeSchemaRejection, parseJsonText } from "./json";
import type { Effort, ImageInput, ImageRequest, ImageResult, JsonRequest, Moderation, Usage } from "./types";

export interface TextResult {
  value: unknown;
  usage: Usage;
  stop: string;
}

export interface ResponsesQuirks {
  fullAllowanceIsTruncated?: boolean;
  plainRefusals?: boolean;
  retryUnusableReplies?: boolean;
  stream?: boolean;
}

interface ResponseLike {
  status?: string;
  output_text?: string;
  output?: { type: string; content?: { type: string; refusal?: string; text?: string }[] }[];
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } };
  incomplete_details?: { reason?: string } | null;
}

export class OpenAIProvider {
  readonly client: OpenAI;
  readonly quirks: ResponsesQuirks;
  constructor(apiKey: string | undefined, opts: { baseURL?: string; quirks?: ResponsesQuirks } = {}) {
    this.client = new OpenAI({ apiKey: apiKey || "proxy-injected", maxRetries: 0, ...(opts.baseURL ? { baseURL: opts.baseURL } : {}) });
    this.quirks = opts.quirks ?? {};
  }

  async json(model: string, req: JsonRequest, opts: { instructed?: boolean; images?: ImageInput[]; limit?: StreamLimit; clock?: Clock } = {}): Promise<TextResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    const content: OpenAI.Responses.ResponseInputContent[] = [];
    if (req.context) content.push({ type: "input_text", text: req.context });
    for (const im of opts.images ?? []) {
      content.push({ type: "input_image", image_url: `data:${im.mediaType};base64,${im.base64}`, detail: "low" });
    }
    content.push({ type: "input_text", text: opts.instructed ? req.user + instructedJsonSuffix(req.schema) : req.user });
    const maxOut = req.maxTokens ?? 16000;
    const q = this.quirks;
    const body = {
      model,
      instructions: req.system,
      input: [{ role: "user" as const, content }],
      reasoning: { effort: mapEffort(req.effort) },
      max_output_tokens: maxOut,
      prompt_cache_key: `gen-${req.label}`,
      ...(opts.instructed
        ? {}
        : { text: { format: { type: "json_schema" as const, name: req.schemaName, strict: true, schema: req.schema as unknown as Record<string, unknown> } } }),
    };
    try {
      let r: ResponseLike;
      if (q.stream) {
        const limit: StreamLimit = opts.limit ?? { thinkMs: () => req.timeoutMs, idleMs: req.timeoutMs, ceilingMs: () => req.timeoutMs };
        const events = (await this.client.responses.create({ ...body, stream: true }, { signal: controller.signal })) as unknown;
        clearTimeout(timer);
        r = await this.readStreamed(events, req.label, limit, opts.clock ?? realClock, () => controller.abort());
      } else {
        r = (await this.client.responses.create(body, { signal: controller.signal })) as unknown as ResponseLike;
      }
      const usage: Usage = {
        tokensIn: r.usage?.input_tokens ?? 0,
        tokensOut: r.usage?.output_tokens ?? 0,
        cachedIn: r.usage?.input_tokens_details?.cached_tokens ?? 0,
        cacheWrite: 0,
        images: 0,
      };
      for (const item of r.output ?? []) {
        if (item.type === "message") {
          for (const c of item.content ?? []) if (c.type === "refusal") throw Object.assign(new RefusalError(c.refusal || "declined"), { usage, stop: "refusal" });
        }
      }
      const cut = q.fullAllowanceIsTruncated && r.status === "completed" && usage.tokensOut >= maxOut;
      const retry = q.retryUnusableReplies ? { retryable: true } : {};
      if (r.status === "incomplete" || cut) {
        const why = cut ? "max_output_tokens" : (r.incomplete_details?.reason ?? "incomplete");
        throw Object.assign(new Error(`${req.label}: response incomplete (${why})`), { usage, stop: `incomplete:${why}`, raw: r.output_text?.slice(0, 6000), ...retry });
      }
      if (q.plainRefusals && looksLikePlainRefusal(r.output_text ?? "")) {
        throw Object.assign(new RefusalError((r.output_text ?? "").trim().slice(0, 300)), { usage, stop: "refusal" });
      }
      try {
        return { value: parseJsonText(r.output_text ?? ""), usage, stop: String(r.status ?? "") };
      } catch {
        const why = (r.output_text ?? "").trim() ? "reply was not valid JSON" : "reply was empty";
        throw Object.assign(new Error(`${req.label}: ${why}`), { usage, stop: String(r.status ?? ""), raw: r.output_text?.slice(0, 6000), ...retry });
      }
    } catch (err) {
      if (!opts.instructed && looksLikeSchemaRejection(err)) throw new SchemaRejectedError(String((err as Error).message));
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  private async readStreamed(events: unknown, label: string, limit: StreamLimit, clock: Clock, abort: () => void): Promise<ResponseLike> {
    if (!events || typeof (events as AsyncIterable<unknown>)[Symbol.asyncIterator] !== "function") return events as ResponseLike;
    const s = await readStream(events as AsyncIterable<StreamEvent>, { label, limit, clock, abort });
    const r = (s.response ?? {}) as ResponseLike;
    return { ...r, output_text: r.output_text || s.text || textOf(r) };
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
      const r = req.images?.length
        ? await this.client.images.edit({
            ...(params as unknown as OpenAI.Images.ImageEditParamsNonStreaming),
            image: await Promise.all(req.images.map((im, i) => toFile(Buffer.from(im.base64, "base64"), `input${i}.${im.mediaType.split("/")[1] ?? "png"}`, { type: im.mediaType }))),
          } as unknown as OpenAI.Images.ImageEditParamsNonStreaming, { signal: controller.signal })
        : await this.client.images.generate(params, { signal: controller.signal });
      const b64 = r.data?.[0]?.b64_json;
      const u = r.usage as { input_tokens?: number; output_tokens?: number; input_tokens_details?: { text_tokens?: number; image_tokens?: number } } | undefined;
      const usage: Usage = {
        tokensIn: u?.input_tokens_details?.text_tokens ?? u?.input_tokens ?? 0,
        tokensOut: u?.output_tokens ?? 0,
        imageTokensOut: u?.output_tokens ?? 0,
        ...(req.images?.length ? { imageTokensIn: u?.input_tokens_details?.image_tokens ?? 0 } : {}),
        cachedIn: 0,
        cacheWrite: 0,
        images: 1,
      };
      if (!b64) throw Object.assign(new Error(`${req.label}: image response had no data`), u ? { usage } : {});
      return { result: { bytes: new Uint8Array(Buffer.from(b64, "base64")), mime: `image/${req.format}` }, usage };
    } finally {
      clearTimeout(timer);
    }
  }
}

export function looksLikePlainRefusal(text: string): boolean {
  const t = text.trim();
  if (!t || t.includes("{") || t.length > 1500) return false;
  return /^(i'?m sorry|i am sorry|sorry|i can(?:no|')t|i cannot|i won'?t|i will not|i am unable|i'?m unable|i'?m not able|i am not able)\b/i.test(t);
}

function textOf(r: ResponseLike): string {
  return (r.output ?? []).flatMap((i) => (i.type === "message" ? (i.content ?? []).filter((c) => c.type === "output_text").map((c) => c.text ?? "") : [])).join("");
}

function mapEffort(e: Effort | undefined): "low" | "medium" | "high" {
  return e ?? "low";
}
