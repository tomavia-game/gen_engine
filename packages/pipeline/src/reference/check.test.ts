import { describe, expect, it, vi } from "vitest";
import { referenceCheckNote, type ReferenceCard, type ReferenceCheckSummary } from "@gen/spec";
import { referenceCheck } from "./check";
import { REFERENCE_TUNING } from "./similarity";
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

describe("the check always says what it did, and a library that could not be read is told apart from one with nothing close", () => {
  const input = FIXTURE_REQUESTS.side_emberwake!;
  const noFetch = (async () => Promise.reject(new Error("no"))) as unknown as typeof fetch;
  type Told = Omit<ReferenceCheckSummary, "mode">;
  const check = async (load: () => Promise<ReferenceCard[]>, more: { loadTimeoutMs?: number; log?: (s: string) => void } = {}) => {
    const told: Told[] = [];
    const pack = await referenceCheck({ host: referenceHost(load), ...input, fetch: noFetch, report: (s) => told.push(s), ...more });
    return { pack, told };
  };

  it("a host that throws: no pack, the caller is told the error's class name and never its message", async () => {
    const err = Object.assign(new Error("User: arn:aws:sts::000000000000:assumed-role/some-role is not authorized to perform: dynamodb:Query"), { name: "AccessDeniedException" });
    const logs: string[] = [];
    const { pack, told } = await check(() => Promise.reject(err), { log: (s) => logs.push(s) });
    expect(pack).toBeNull();
    expect(told).toEqual([{ state: "unread", why: "AccessDeniedException", cards: 0, compared: 0, bar: REFERENCE_TUNING.useAt }]);
    expect(logs.join("\n") + JSON.stringify(told)).not.toMatch(/arn:|000000000000|some-role/);
    expect(referenceCheckNote({ mode: "art", ...told[0]! })).toBe("references: the library of published games could not be read (AccessDeniedException); the game was made without references");
  });

  it("an error whose name is not a plain identifier is told as \"error\"", async () => {
    const { told } = await check(() => Promise.reject(Object.assign(new Error("x"), { name: "bad name: secret" })));
    expect(told).toMatchObject([{ state: "unread", why: "error" }]);
  });

  it("a host that does not answer in time", async () => {
    const { told } = await check(() => new Promise<ReferenceCard[]>(() => {}), { loadTimeoutMs: 20 });
    // Slow is not broken: its own state, on the record and in the log, and the creator is not told.
    expect(told).toEqual([{ state: "late", cards: 0, compared: 0, bar: REFERENCE_TUNING.useAt }]);
    expect(referenceCheckNote({ mode: "art", ...told[0]! })).toBe("references: mode art; the library did not answer in time; the game was made without references");
  });

  it("an empty library is read and empty, not a fault", async () => {
    const { told } = await check(async () => []);
    expect(told).toEqual([{ state: "empty", cards: 0, compared: 0, bar: REFERENCE_TUNING.useAt }]);
    expect(referenceCheckNote({ mode: "art", ...told[0]! })).toBe("references: mode art; 0 cards read, 0 compared; the library is empty");
  });

  it("a library of another kind of game: read, none compared, nothing close", async () => {
    const { pack, told } = await check(async () => [fixtureCard("open_saltmarrow")]);
    expect(pack).toBeNull();
    expect(told).toEqual([{ state: "none_close", cards: 1, compared: 0, bar: REFERENCE_TUNING.useAt }]);
    expect(referenceCheckNote({ mode: "art", ...told[0]! })).toBe("references: mode art; 1 card read, 0 compared; nothing was close enough");
  });

  it("a close game: the cards read and compared, the closest with its score and the bar, and the sources", async () => {
    const { pack, told } = await check(async () => [fixtureCard("side_emberwake"), fixtureCard("open_saltmarrow")]);
    expect(pack).not.toBeNull();
    expect(told).toHaveLength(1);
    const s = told[0]!;
    expect(s).toMatchObject({ state: "used", cards: 2, compared: 1, bar: REFERENCE_TUNING.useAt, embedded: false, closest: { gameId: "side_emberwake" } });
    expect(s.closest!.score).toBeGreaterThanOrEqual(REFERENCE_TUNING.useAt);
    expect(s.sources).toEqual([s.closest]);
    expect(referenceCheckNote({ mode: "all", ...s })).toMatch(/^references: mode all; 2 cards read, 1 compared; closest side_emberwake \d\.\d\d \(bar 0\.62, no embedding\); close enough: side_emberwake \d\.\d\d$/);
    expect(referenceCheckNote({ mode: "all", ...s, took: { art: 3, world: 2, sprites: 1, setups: 4 } })).toMatch(/; took art 3, world 2, sprites 1, set-ups 4$/);
  });

  it("the switch off has its own line", () => {
    expect(referenceCheckNote({ mode: "off", state: "off", cards: 0, compared: 0, bar: REFERENCE_TUNING.useAt })).toBe("references: mode off; the library was not read");
  });
});
