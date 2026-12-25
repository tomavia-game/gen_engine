import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { APIConnectionError, APIUserAbortError } from "openai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseSpec, type GameBundle, type GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { OpenAIProvider } from "../providers/openai";
import { createModels } from "../providers/router";
import type { ImageRequest } from "../providers/types";
import { REGIONAL_DEADLINE_MS } from "../run";
import { Deadline } from "../util/clock";
import { RefusalError, TimeoutError } from "../util/retry";
import { FakeModels, VirtualClock, fakeHost, fakePng } from "../testing/fake";
import { beforeCultureArt } from "../testing/stateArt";
import { actOnPlan, planReport } from "../visuals/act";
import { AssetJob, IMAGE_CALLS_AT_ONCE } from "./resolve";
import { endedUnanswered } from "./secondTry";

afterEach(() => vi.restoreAllMocks());

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const stored = parseSpec((JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-23/bundles/pharaoh-tiles.json"), "utf8")) as GameBundle).spec);
const odd = { tags: "vormuldrax ploonquist" };
const crowded: GameSpec = {
  ...stored,
  npcs: stored.npcs.map((n) => ({ ...n, look: odd })),
  items: stored.items.map((i) => ({ ...i, look: odd })),
  enemies: stored.enemies.map((e) => ({ ...e, look: odd })),
  regions: stored.regions.map((r, i) => (i ? r : { ...r, enemies: stored.enemies.map((e) => ({ enemy: e.id, weight: 2 })) })),
};
const HERO = "sprite:player";
const usage = { tokensIn: 100, tokensOut: 1450, imageTokensOut: 1450, cachedIn: 0, cacheWrite: 0, images: 1 };

const cut = () => new APIUserAbortError();
const dropped = () => new APIConnectionError({ message: "Connection error." });
const refused = () => Object.assign(new Error("400 Your request was rejected by the safety system"), { status: 400 });

interface Case {
  cap: number;
  spec?: GameSpec;
  fail: Record<string, (() => Error)[]>;
  usd?: string;
  deadlineMs?: number;
  startAtMs?: number;
  otherMs?: number;
}

async function play(c: Case) {
  const spec = c.spec ?? stored;
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const requests: ImageRequest[] = [];
  let open = 0;
  let mostOpen = 0;
  vi.spyOn(OpenAIProvider.prototype, "image").mockImplementation(async (_model, req) => {
    requests.push(req);
    const err = c.fail[req.label]?.[requests.filter((r) => r.label === req.label).length - 1]?.();
    mostOpen = Math.max(mostOpen, ++open);
    await clock.sleep(err instanceof APIUserAbortError ? req.timeoutMs : err ? 1_000 : (c.otherMs ?? 23_000));
    open--;
    if (err) throw err;
    return { result: { bytes: fakePng(64, 64), mime: "image/png" }, usage };
  });
  const deadline = new Deadline(clock, c.deadlineMs ?? 600_000);
  const models = new FakeModels(spec, clock, meter);
  models.image = createModels({ env: {}, meter, clock, canRetry: () => deadline.has(25_000), warn: () => {} }).image;
  const { host } = fakeHost({ manifest: beforeCultureArt, env: { MAX_IMAGES_PER_GAME: String(c.cap), MAX_USD_PER_GAME: c.usd ?? "5" } });
  const logs: string[] = [];
  const run = {
    host, models, meter, clock, deadline, prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: (l: string) => logs.push(l), progress: async () => {},
  } as unknown as Run;
  if (c.startAtMs) await clock.sleep(c.startAtMs);
  const job = new AssetJob(run);
  job.startEarly(spec);
  const fin = await job.finish(spec);
  const bundle: GameBundle = { spec: fin.spec, assets: fin.resolved, balance: {} };
  const acts = await actOnPlan(run, job, bundle);
  const base = planReport(run, job, bundle, acts, []).visuals.base!;
  const hero = requests.filter((r) => r.label === HERO);
  return { requests, hero, meter, job, run, logs, bundle, base, mostOpen, row: base.items.find((x) => x.slot === "player") };
}

const retried = (r: { logs: string[] }) => r.logs.filter((l) => /asked once more/.test(l)).length;

describe("the hero's image, when its call ends without an answer, is asked for once more", () => {
  it("cut by our time limit, then made: the hero is generated, both calls are booked and counted", async () => {
    const r = await play({ cap: 8, fail: { [HERO]: [cut] } });
    expect(r.hero).toHaveLength(2);
    expect(r.hero[1]!.prompt).toBe(r.hero[0]!.prompt);
    expect(r.bundle.assets.slots.player!.asset).toBe("gen:player");
    expect(r.job.planView().outcomes.get("player")!.outcome).toBe("generated");
    expect(r.row).toBeUndefined();
    expect(r.base.made!.some((x) => x.slot === "player")).toBe(true);
    expect(r.job.imagesUsed).toBe(r.requests.length);
    expect(r.requests.length).toBeLessThanOrEqual(8);
    expect(r.meter.total().images).toBe(r.requests.length + r.meter.calls.filter((x) => x.label.startsWith("judge:")).length);
    expect(r.meter.reserved).toBe(0);
    expect(retried(r)).toBe(1);
    expect(r.run.notes).toContain("the hero's image call got no answer and was made once more");
  });

  it("a dropped connection counts as no answer", async () => {
    const r = await play({ cap: 8, fail: { [HERO]: [dropped] } });
    expect(r.hero).toHaveLength(2);
    expect(r.bundle.assets.slots.player!.asset).toBe("gen:player");
  });

  it("with the allowance taken, the last picture not yet started gives up its place", async () => {
    const plain = await play({ cap: 6, spec: crowded, fail: {} });
    vi.restoreAllMocks();
    const asked = plain.requests.map((r) => r.label);
    expect(asked).toHaveLength(6);
    expect(asked.length).toBeGreaterThan(IMAGE_CALLS_AT_ONCE);
    const r = await play({ cap: 6, spec: crowded, fail: { [HERO]: [cut] }, otherMs: 80_000 });
    expect(r.requests).toHaveLength(6);
    expect(r.job.imagesUsed).toBe(6);
    expect(r.hero).toHaveLength(2);
    expect(r.bundle.assets.slots.player!.asset).toBe("gen:player");
    const last = asked.at(-1)!;
    expect(new Set(r.requests.map((x) => x.label))).toEqual(new Set(asked.filter((l) => l !== last)));
    expect(r.base.items.find((x) => `sprite:${x.slot}` === last)).toMatchObject({ outcome: "allowance", why: expect.stringMatching(/allowance \(6\) went to slots ranked above it/) });
    expect(r.mostOpen).toBeLessThanOrEqual(IMAGE_CALLS_AT_ONCE);
    expect(r.meter.reserved).toBe(0);
  });

  it("fails twice: asked twice in all, and the record says it failed", async () => {
    const r = await play({ cap: 8, fail: { [HERO]: [dropped, cut, cut] } });
    expect(r.hero).toHaveLength(2);
    expect(r.row).toMatchObject({ outcome: "failed", why: expect.stringMatching(/its image failed or was refused/) });
    expect(r.bundle.assets.slots.player!.asset.startsWith("gen:")).toBe(false);
    expect(r.job.imagesUsed).toBeLessThanOrEqual(8);
    expect(r.meter.reserved).toBe(0);
    expect(retried(r)).toBe(1);
  });

  it("a refusal on the second try ends it", async () => {
    const r = await play({ cap: 8, fail: { [HERO]: [cut, refused] } });
    expect(r.hero).toHaveLength(2);
    expect(r.row!.outcome).toBe("failed");
  });
});

describe("no second try", () => {
  const once = async (c: Case) => {
    const r = await play(c);
    expect(r.hero).toHaveLength(1);
    expect(r.row!.outcome).toBe("failed");
    expect(r.requests.length).toBeLessThanOrEqual(c.cap);
    expect(r.job.imagesUsed).toBeLessThanOrEqual(c.cap);
    expect(r.meter.reserved).toBe(0);
    expect(retried(r)).toBe(0);
    return r;
  };

  it("after a refusal", async () => {
    await once({ cap: 8, fail: { [HERO]: [refused] } });
    await once({ cap: 8, fail: { [HERO]: [() => new RefusalError("declined")] } });
  });

  it("when a refusal cannot be ruled out: an answer with no picture, any HTTP status, an error of no known class", () => {
    expect(endedUnanswered(cut())).toBe(true);
    expect(endedUnanswered(dropped())).toBe(true);
    expect(endedUnanswered(new TimeoutError("sprite", 70_000))).toBe(true);
    expect(endedUnanswered(new RefusalError("request aborted"))).toBe(false);
    expect(endedUnanswered(refused())).toBe(false);
    expect(endedUnanswered(Object.assign(new Error("Request timed out"), { status: 504 }))).toBe(false);
    expect(endedUnanswered(Object.assign(new Error("Request aborted"), { error: { code: "moderation_blocked" } }))).toBe(false);
    expect(endedUnanswered(Object.assign(new Error("image response had no data"), { usage }))).toBe(false);
    expect(endedUnanswered(new Error("image response had no data"))).toBe(false);
    expect(endedUnanswered(new Error("something else"))).toBe(false);
  });

  it("when the allowance is spent and every other picture has started", async () => {
    await once({ cap: 1, fail: { [HERO]: [cut] } });
    await once({ cap: 6, spec: crowded, fail: { [HERO]: [cut] } });
  });

  it("when the spend cap has no room", async () => {
    const r = await once({ cap: 8, usd: "0.06", fail: { [HERO]: [cut] } });
    expect(r.meter.usd).toBeLessThanOrEqual(0.06);
  });

  it("when less time is left than one image call may take, as after a cut call in a regional game", async () => {
    await once({ cap: 3, deadlineMs: 159_000, fail: { [HERO]: [cut] } });
    await once({ cap: 3, deadlineMs: REGIONAL_DEADLINE_MS, startAtMs: 60_000, fail: { [HERO]: [cut] } });
  });

  it("after the model layer already asked twice", async () => {
    const reset = () => new Error("read ECONNRESET");
    const r = await play({ cap: 8, fail: { [HERO]: [reset, reset, reset] } });
    expect(r.hero).toHaveLength(2);
    expect(r.row!.outcome).toBe("failed");
    expect(retried(r)).toBe(0);
  });

  it("for any slot but the hero", async () => {
    const plain = await play({ cap: 6, spec: crowded, fail: {} });
    vi.restoreAllMocks();
    const other = plain.requests.map((x) => x.label).find((l) => l !== HERO)!;
    const r = await play({ cap: 8, spec: crowded, fail: { [other]: [cut] } });
    expect(r.requests.filter((x) => x.label === other)).toHaveLength(1);
    expect(r.job.planView().outcomes.get(other.slice("sprite:".length))!.outcome).toBe("failed");
    expect(retried(r)).toBe(0);
  });
});
