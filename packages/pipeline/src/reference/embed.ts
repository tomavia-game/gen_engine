import type { ReferenceCard } from "@gen/spec";

export const EMBED_MODEL = "text-embedding-3-small";
export const EMBED_DIMS = 256;
export const EMBED_URL = "https://api.openai.com/v1/embeddings";
const DEFAULT_TIMEOUT_MS = 4_000;

const round4 = (x: number) => Math.round(x * 10_000) / 10_000;

export async function embedText(
  env: Record<string, string | undefined>,
  text: string,
  opts: { timeoutMs?: number; fetch?: typeof fetch } = {},
): Promise<{ model: string; vector: number[] } | undefined> {
  if (!text.trim()) return undefined;
  const doFetch = opts.fetch ?? globalThis.fetch;
  if (typeof doFetch !== "function") return undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const res = await doFetch(EMBED_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENAI_API_KEY || "proxy-injected"}` },
      body: JSON.stringify({ model: EMBED_MODEL, input: text, dimensions: EMBED_DIMS }),
      signal: controller.signal,
    });
    if (!res.ok) return undefined;
    const body = (await res.json()) as { data?: { embedding?: unknown }[]; model?: string };
    const v = body?.data?.[0]?.embedding;
    if (!Array.isArray(v) || v.length !== EMBED_DIMS || !v.every((x) => typeof x === "number" && Number.isFinite(x))) return undefined;
    return { model: EMBED_MODEL, vector: (v as number[]).map(round4) };
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

export async function withEmbedding(
  card: ReferenceCard,
  env: Record<string, string | undefined>,
  opts: { timeoutMs?: number; fetch?: typeof fetch } = {},
): Promise<ReferenceCard> {
  const e = await embedText(env, card.what.concept, opts);
  return e ? { ...card, what: { ...card.what, embedding: e } } : card;
}
