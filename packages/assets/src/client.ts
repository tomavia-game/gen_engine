/**
 * OpenAI image generation client with a concurrency limit, retry with
 * backoff, cost accounting from the API's own `usage`, and a hard spend cap.
 *
 * Node's fetch only uses the workspace proxy with NODE_USE_ENV_PROXY=1; the
 * proxy injects the real key, so the bearer token is a placeholder.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

export type ImageModel = "gpt-image-2.6-sunburst" | "gpt-image-2.6-flare" | (string & {});
export type ImageSize = "1024x1024" | "1536x1024" | "1024x1536";
export type ImageQuality = "low" | "medium" | "high";

export interface ImageRequest {
  model: ImageModel;
  prompt: string;
  size: ImageSize;
  quality: ImageQuality;
  transparent?: boolean;
}

export interface ImageUsage {
  input_tokens?: number;
  output_tokens?: number;
  input_tokens_details?: { text_tokens?: number; image_tokens?: number };
  output_tokens_details?: { text_tokens?: number; image_tokens?: number };
}

export interface ImageResult {
  png: Uint8Array;
  usage: ImageUsage;
  cost: number;
  seconds: number;
}

/** Prices in dollars per token. Image output $30 per million, text input $5 per million. */
export const PRICES = { imageOut: 30e-6, textIn: 5e-6, imageIn: 10e-6, textOut: 10e-6 };

export function usageCost(u: ImageUsage): number {
  const outImg = u.output_tokens_details?.image_tokens ?? u.output_tokens ?? 0;
  const outText = u.output_tokens_details?.text_tokens ?? 0;
  const inText = u.input_tokens_details?.text_tokens ?? u.input_tokens ?? 0;
  const inImg = u.input_tokens_details?.image_tokens ?? 0;
  return outImg * PRICES.imageOut + outText * PRICES.textOut + inText * PRICES.textIn + inImg * PRICES.imageIn;
}

/** Append-only spend ledger (JSON lines). The running total survives restarts. */
export class SpendLedger {
  total = 0;
  constructor(readonly path: string) {
    if (existsSync(path)) {
      for (const line of readFileSync(path, "utf8").split("\n")) {
        if (!line.trim()) continue;
        try {
          this.total += (JSON.parse(line) as { cost: number }).cost ?? 0;
        } catch {
          /* torn last line after a crash: ignore */
        }
      }
    } else mkdirSync(dirname(path), { recursive: true });
  }
  record(entry: { job: string; model: string; size: string; quality: string; usage: ImageUsage; cost: number; seconds: number; ok: boolean }) {
    this.total += entry.cost;
    appendFileSync(this.path, JSON.stringify({ t: new Date().toISOString(), ...entry, total: +this.total.toFixed(4) }) + "\n");
  }
}

export class BudgetExceeded extends Error {}

/** Simple counting semaphore. */
export class Limiter {
  private active = 0;
  private queue: (() => void)[] = [];
  constructor(public limit: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    while (this.active >= this.limit) await new Promise<void>((r) => this.queue.push(r));
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      this.queue.shift()?.();
    }
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ImageClientOptions {
  ledger: SpendLedger;
  /** Hard cap in dollars, checked before every request against ledger total plus in-flight estimates. */
  cap: number;
  /** Requests per minute per model (default 19). */
  perMinute?: number;
  concurrency?: number;
  retries?: number;
  endpoint?: string;
  apiKey?: string;
  log?: (msg: string) => void;
}

/** Rough cost of one request, used to reserve budget for in-flight calls. */
export function estimateCost(size: ImageSize, quality: ImageQuality): number {
  const base = { low: 0.025, medium: 0.045, high: 0.18 }[quality];
  return size === "1024x1024" ? base : base * 1.5;
}

/** Sliding-window request rate limit (the image API limits images per minute per model). */
export class RateWindow {
  private starts: number[] = [];
  constructor(public perMinute: number) {}
  async take(): Promise<void> {
    for (;;) {
      const now = Date.now();
      this.starts = this.starts.filter((t) => now - t < 60_000);
      if (this.starts.length < this.perMinute) {
        this.starts.push(now);
        return;
      }
      await sleep(60_000 - (now - this.starts[0]) + 50);
    }
  }
}

export class ImageClient {
  readonly limiter: Limiter;
  private readonly windows = new Map<string, RateWindow>();
  private inflight = 0;
  private readonly opts: Required<Omit<ImageClientOptions, "log">> & { log: (m: string) => void };
  constructor(opts: ImageClientOptions) {
    this.opts = {
      concurrency: 6,
      perMinute: 19,
      retries: 4,
      endpoint: "https://api.openai.com/v1/images/generations",
      apiKey: process.env.OPENAI_API_KEY ?? "proxy-injected",
      log: () => {},
      ...opts,
    };
    this.limiter = new Limiter(this.opts.concurrency);
  }

  get spent() {
    return this.opts.ledger.total;
  }

  async generate(req: ImageRequest, jobId: string): Promise<ImageResult> {
    return this.limiter.run(async () => {
      let lastErr: unknown;
      for (let attempt = 0; attempt <= this.opts.retries; attempt++) {
        const est = estimateCost(req.size, req.quality);
        if (this.opts.ledger.total + this.inflight + est > this.opts.cap) throw new BudgetExceeded(`budget cap $${this.opts.cap} reached ($${this.opts.ledger.total.toFixed(2)} spent)`);
        let win = this.windows.get(req.model);
        if (!win) this.windows.set(req.model, (win = new RateWindow(this.opts.perMinute)));
        await win.take();
        this.inflight += est;
        const t0 = Date.now();
        try {
          const res = await fetch(this.opts.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.opts.apiKey}` },
            body: JSON.stringify({
              model: req.model,
              prompt: req.prompt,
              size: req.size,
              quality: req.quality,
              n: 1,
              output_format: "png",
              ...(req.transparent === false ? {} : { background: "transparent" }),
            }),
            signal: AbortSignal.timeout(240_000),
          });
          const text = await res.text();
          const seconds = (Date.now() - t0) / 1000;
          let json: { data?: { b64_json: string }[]; usage?: ImageUsage; error?: { message: string } } = {};
          try {
            json = JSON.parse(text);
          } catch {
            /* non-JSON error page */
          }
          const usage = json.usage ?? {};
          const cost = usageCost(usage);
          this.opts.ledger.record({ job: jobId, model: req.model, size: req.size, quality: req.quality, usage, cost, seconds, ok: res.ok && !!json.data });
          if (res.ok && json.data?.[0]?.b64_json) {
            return { png: new Uint8Array(Buffer.from(json.data[0].b64_json, "base64")), usage, cost, seconds };
          }
          lastErr = new Error(`HTTP ${res.status}: ${json.error?.message ?? text.slice(0, 200)}`);
          // Content-policy and bad-request errors will not fix themselves.
          if (res.status === 400) throw lastErr;
          const wait = res.status === 429 ? 15_000 * (attempt + 1) : 4_000 * 2 ** attempt;
          this.opts.log(`${jobId}: ${String(lastErr)}; retry in ${wait / 1000}s`);
          await sleep(wait);
        } catch (e) {
          if (e instanceof BudgetExceeded) throw e;
          if ((e as Error).message?.startsWith("HTTP 400")) throw e;
          lastErr = e;
          this.opts.log(`${jobId}: ${String(e)}; retry`);
          await sleep(4_000 * 2 ** attempt);
        } finally {
          this.inflight -= est;
        }
      }
      throw lastErr;
    });
  }
}
