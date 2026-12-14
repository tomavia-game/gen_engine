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

/**
 * How an API that speaks the Responses protocol differs from OpenAI's (subq.ts).
 * OpenAI itself has none of these set.
 */
export interface ResponsesQuirks {
  /** A reply whose output tokens reach max_output_tokens was cut, even when its status says "completed". */
  fullAllowanceIsTruncated?: boolean;
  /** A short plain-text reply that declines (no JSON in it) is a refusal. */
  plainRefusals?: boolean;
  /** A reply that is not JSON or was cut off is worth the model layer's one retry. */
  retryUnusableReplies?: boolean;
  /**
   * Stream the reply and stop it by `StreamLimit` (providers/stream.ts) instead of one total-time cap:
   * a slow model that is writing is let finish. Without a limit from the caller, the limit is the
   * request's own `timeoutMs` in both phases, which is the total cap again.
   */
  stream?: boolean;
}

/** What the reply handling below reads of a Responses API response, streamed or not. */
interface ResponseLike {
  status?: string;
  output_text?: string;
  output?: { type: string; content?: { type: string; refusal?: string; text?: string }[] }[];
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } };
  incomplete_details?: { reason?: string } | null;
}

/**
 * OpenAI Responses API with strict json_schema output, plus moderation and images.
 * With `baseURL` the same client serves an API that speaks the Responses protocol
 * (SubQ, see subq.ts); moderation and images exist only on OpenAI itself.
 */
export class OpenAIProvider {
  readonly client: OpenAI;
  readonly quirks: ResponsesQuirks;
  constructor(apiKey: string | undefined, opts: { baseURL?: string; quirks?: ResponsesQuirks } = {}) {
    // The workspace proxy injects the real key; the SDK insists on a non-empty value.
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
        // Once the stream is open it has no total-time timer: the stream limit stops it (providers/stream.ts).
        // Until then the call's own cap still runs, so a connection that is accepted and never answers is cut
        // at the cap and not at the SDK's ten-minute default.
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

  /**
   * A streamed reply as one response. A server that ignores `stream: true` and answers whole (or a
   * test's fake client) is taken as it is.
   */
  private async readStreamed(events: unknown, label: string, limit: StreamLimit, clock: Clock, abort: () => void): Promise<ResponseLike> {
    if (!events || typeof (events as AsyncIterable<unknown>)[Symbol.asyncIterator] !== "function") return events as ResponseLike;
    const s = await readStream(events as AsyncIterable<StreamEvent>, { label, limit, clock, abort });
    const r = (s.response ?? {}) as ResponseLike;
    // The final event's response does not always carry output_text (measured on SubQ): the deltas do.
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
      // An edit sends the input picture(s) with the same fields (the visual plan's state images; nothing else sets `images`).
      // No input_fidelity: gpt-image-2.6-sunburst rejects the parameter (400, measured 2026-12-14).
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
      // A response that reports usage but carries no picture was generated and billed: the error carries the usage (router.ts books it).
      if (!b64) throw Object.assign(new Error(`${req.label}: image response had no data`), u ? { usage } : {});
      return { result: { bytes: new Uint8Array(Buffer.from(b64, "base64")), mime: `image/${req.format}` }, usage };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * A reply with no JSON object in it that opens by declining ("I'm sorry, I can't...").
 * Only for providers that answer refusals in plain text instead of a refusal part.
 */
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
