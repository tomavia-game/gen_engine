import { describe, expect, it, vi } from "vitest";
import type { ReferenceCard } from "@gen/spec";
import { referenceCheck } from "./check";
import { EMBED_DIMS, EMBED_MODEL, EMBED_URL, embedText, withEmbedding } from "./embed";
import { FIXTURE_REQUESTS, fixtureCard, referenceHost } from "./testkit";

const vector = (seed: number) => Array.from({ length: EMBED_DIMS }, (_, i) => Math.cos(i * 0.21 + seed));
const embedded = (c: ReferenceCard, seed = 1): ReferenceCard => ({ ...c, what: { ...c.what, embedding: { model: EMBED_MODEL, vector: vector(seed) } } });

/** A fetch that answers like the embeddings endpoint, recording what it was asked. */
function fakeFetch(answer: (body: { model: string; input: string; dimensions: number }) => unknown, status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init! });
    return new Response(JSON.stringify(answer(JSON.parse(String(init!.body)))), { status, headers: { "content-type": "application/json" } });
  });
  return { fetch: fn as unknown as typeof fetch, calls, fn };
}

const SIDE = FIXTURE_REQUESTS.side_emberwake!;
const sideInput = { axes: SIDE.axes, prompt: "A side-scrolling platformer: a little knight climbs a frozen mountain through pine forests to relight a beacon", mature: false };

describe("referenceCheck", () => {
  it("no host method, a throwing one or an empty library: null and no call at all", async () => {
    for (const host of [referenceHost(), referenceHost(async () => { throw new Error("db down"); }), referenceHost(async () => [])]) {
      const f = fakeFetch(() => ({}));
      expect(await referenceCheck({ host, ...sideInput, fetch: f.fetch })).toBeNull();
      expect(f.fn).not.toHaveBeenCalled();
    }
  });

  it("no embedding call when no admissible card has one", async () => {
    const f = fakeFetch(() => ({}));
    const host = referenceHost(async () => [fixtureCard("side_emberwake"), embedded(fixtureCard("open_saltmarrow"))]);
    const pack = await referenceCheck({ host, ...sideInput, fetch: f.fetch });
    expect(pack?.sources.map((s) => s.gameId)).toEqual(["side_emberwake"]);
    expect(f.fn).not.toHaveBeenCalled();
  });

  it("a failing embedding call falls back to axes and keywords", async () => {
    const throwing = vi.fn(async () => { throw new Error("proxy refused"); }) as unknown as typeof fetch;
    const logs: string[] = [];
    const host = referenceHost(async () => [embedded(fixtureCard("side_emberwake")), embedded(fixtureCard("top_lanternfox"))]);
    const pack = await referenceCheck({ host, ...sideInput, fetch: throwing, log: (s) => logs.push(s) });
    expect(throwing).toHaveBeenCalledTimes(1);
    expect(pack?.sources.map((s) => s.gameId)).toEqual(["side_emberwake"]);
    expect(pack!.art.length).toBeGreaterThan(0);
    expect(logs.some((l) => l.includes("embedding failed"))).toBe(true);
  });

  it("embeds the query once and scores with the embedding when it works", async () => {
    const f = fakeFetch(() => ({ data: [{ embedding: vector(1) }], model: EMBED_MODEL }));
    const host = referenceHost(async () => [embedded(fixtureCard("side_emberwake"), 1)]);
    const pack = await referenceCheck({ host, ...sideInput, fetch: f.fetch });
    expect(f.fn).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(f.calls[0]!.init.body)).input).toContain("regional game seen from the side");
    expect(pack!.sources[0]!.score).toBeGreaterThan(0.85);
  });

  it("dissimilar library: null", async () => {
    const host = referenceHost(async () => [fixtureCard("open_saltmarrow"), fixtureCard("top_lanternfox")]);
    expect(await referenceCheck({ host, ...sideInput, fetch: fakeFetch(() => ({})).fetch })).toBeNull();
  });
});

describe("embedText", () => {
  it("posts model, dimensions and input with the key or the proxy placeholder", async () => {
    const f = fakeFetch(() => ({ data: [{ embedding: vector(2).map((x) => x + 0.000012345) }] }));
    const e = await embedText({}, "regional game", { fetch: f.fetch });
    const { url, init } = f.calls[0]!;
    expect(url).toBe(EMBED_URL);
    expect(url).toBe("https://api.openai.com/v1/embeddings");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer proxy-injected");
    expect(JSON.parse(String(init.body))).toEqual({ model: "text-embedding-3-small", input: "regional game", dimensions: 256 });
    expect(e!.model).toBe(EMBED_MODEL);
    expect(e!.vector).toHaveLength(256);
    expect(e!.vector.every((x) => Math.round(x * 10_000) / 10_000 === x)).toBe(true);
    await embedText({ OPENAI_API_KEY: "sk-test" }, "x", { fetch: f.fetch });
    expect((f.calls[1]!.init.headers as Record<string, string>).authorization).toBe("Bearer sk-test");
  });

  it("undefined, never a throw, on any failure", async () => {
    expect(await embedText({}, "x", { fetch: fakeFetch(() => ({ error: "no" }), 401).fetch })).toBeUndefined();
    expect(await embedText({}, "x", { fetch: fakeFetch(() => ({ data: [{ embedding: [1, 2] }] })).fetch })).toBeUndefined();
    expect(await embedText({}, "x", { fetch: fakeFetch(() => "not json").fetch })).toBeUndefined();
    expect(await embedText({}, "x", { fetch: (async () => { throw new Error("down"); }) as unknown as typeof fetch })).toBeUndefined();
    const hang = ((_u: unknown, init: RequestInit) => new Promise((_r, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted"))))) as unknown as typeof fetch;
    expect(await embedText({}, "x", { fetch: hang, timeoutMs: 20 })).toBeUndefined();
    expect(await embedText({}, "  ", { fetch: fakeFetch(() => ({})).fetch })).toBeUndefined();
  });

  it("withEmbedding adds the concept's embedding, or leaves the card as it was", async () => {
    const card = fixtureCard("side_emberwake");
    const ok = await withEmbedding(card, {}, { fetch: fakeFetch(() => ({ data: [{ embedding: vector(3) }] })).fetch });
    expect(ok.what.embedding?.vector).toHaveLength(256);
    expect(await withEmbedding(card, {}, { fetch: fakeFetch(() => ({}), 500).fetch })).toBe(card);
  });
});

describe("a library that does not answer", () => {
  it("is treated as empty after the timeout: no pack, no embedding call", async () => {
    let fetches = 0;
    const host = referenceHost(() => new Promise<ReferenceCard[]>(() => {}));
    const pack = await referenceCheck({ host, ...FIXTURE_REQUESTS.side_emberwake!, loadTimeoutMs: 20, fetch: (async () => (fetches++, Promise.reject(new Error("no")))) as unknown as typeof fetch });
    expect(pack).toBeNull();
    expect(fetches).toBe(0);
  });
});
