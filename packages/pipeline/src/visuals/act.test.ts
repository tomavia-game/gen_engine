/**
 * The visual plan acting on a real asset stage (fake image provider, the real library): sprites made for the
 * game get their earned poses as image edits, written into the bundle as frames of the base asset; the
 * allowance and the switch are honoured; the report says what was made, what was poor and why.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle, GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import type { ImageRequest } from "../providers/types";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { libraryManifest } from "../testing/stateArt";
import { AssetJob } from "../assets/resolve";
import { actOnPlan, planReport, startStateImages } from "./act";
import { earnedStateImages, frameShare } from "./stateImages";
import { planVisuals } from "./plan";

const side = FIXTURES.side_emberwake!;
/** A hero and a final boss no library art fits: the asset stage makes sprites for both. */
const odd: GameSpec = {
  ...side,
  player: { ...side.player, look: { tags: "zorblax quinthorpe glimmerwump" } },
  bosses: side.bosses.map((b) => ({ ...b, look: { tags: "vormuldrax ploonquist" } })),
};

async function stage(env: Record<string, string>, refuse = "") {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(odd, clock, meter);
  const requests: ImageRequest[] = [];
  const image = models.image.bind(models);
  models.image = async (req) => {
    requests.push(req);
    if (req.label === refuse) {
      meter.record({ label: req.label, model: "gpt-image-2.6-sunburst", kind: "image", usage: { tokensIn: 0, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 0 }, ms: 1, ok: false, note: "rejected by the safety system" });
      throw new Error("400 Your request was rejected by the safety system");
    }
    return image(req);
  };
  const { host, stored } = fakeHost({ manifest: libraryManifest, env });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  const job = new AssetJob(run);
  job.startEarly(odd);
  const ready = startStateImages(run, job, odd);
  const fin = await job.finish(odd);
  const bundle: GameBundle = { spec: fin.spec, assets: fin.resolved, balance: {} };
  const acts = await actOnPlan(run, job, bundle, ready);
  const report = planReport(run, job, bundle, acts, []);
  return { bundle, acts, report, requests, stored, run, ready };
}

describe("the rule's inputs", () => {
  it("the library's characters carry a hurt pose, its enemies and bosses a wind-up, and nobody a dead pose", () => {
    expect(frameShare(libraryManifest, "character", "hurt")).toBeGreaterThanOrEqual(0.9);
    expect(frameShare(libraryManifest, "boss", "tell")).toBeGreaterThanOrEqual(0.9);
    expect(frameShare(libraryManifest, "enemy", "tell")).toBeGreaterThanOrEqual(0.9);
    expect(frameShare(libraryManifest, "boss", "dead")).toBe(0);
  });
});

describe("acting on the visual plan", () => {
  it("switched off: lists what it would make, calls no image model for it, changes no art", async () => {
    const { acts, report, requests, bundle } = await stage({});
    expect(requests.some((r) => r.label.startsWith("state:"))).toBe(false);
    expect(requests.every((r) => !r.images)).toBe(true);
    expect(acts.spent).toEqual([]);
    expect(acts.stateImages.length).toBeGreaterThan(0);
    expect(acts.stateImages.every((s) => s.how === "off")).toBe(true);
    expect(acts.stateImages.map((s) => `${s.state} ${s.subject}`)).toContain("player.hurt player");
    expect(bundle.assets.assets["gen:player"]?.frames.hurt).toBeUndefined();
    // The owner's question: yes, art is needed and was not made.
    expect(report.visuals.needsNewArt).toBeGreaterThanOrEqual(acts.stateImages.length);
    expect(report.visuals.madeNewArt).toBe(report.visuals.base!.generated);
    expect(report.visuals.items.find((i) => i.state === "player.hurt")?.how).toBe("derived");
  });

  it("switched on with room: edits the sprite into its earned poses and writes them as frames of the base asset", async () => {
    const { acts, report, requests, bundle, stored, ready } = await stage({ PIPELINE_STATE_IMAGES: "1", MAX_IMAGES_PER_GAME: "10", MAX_USD_PER_GAME: "5" });
    const made = acts.stateImages.filter((s) => s.how === "made");
    expect(made.map((s) => `${s.state} ${s.subject}`)).toContain("player.hurt player");
    // An edit of the sprite: the request carries the base image.
    // Asked once, right after the early sprites, and used at the end.
    expect(requests.filter((r) => r.label === "state:player#hurt")).toHaveLength(1);
    expect(ready.has("player|hurt")).toBe(true);
    const edit = requests.find((r) => r.label === "state:player#hurt")!;
    expect(edit.images?.[0]?.mediaType).toBe("image/webp");
    expect(edit.prompt).toMatch(/same character/i);
    const hero = bundle.assets.assets["gen:player"]!;
    expect(hero.frames.hurt?.[0]!.x).toBeGreaterThan(hero.frames.idle![0]!.x);
    expect(hero.w).toBeGreaterThan(hero.frames.idle![0]!.w);
    expect(bundle.assets.slots.player!.url).toBe(hero.file);
    expect(stored).toContain("player-states.webp");
    const item = report.visuals.items.find((i) => i.state === "player.hurt")!;
    expect(item).toMatchObject({ how: "generated", slot: "player" });
    expect(report.visuals.madeNewArt).toBe(report.visuals.base!.generated + made.length);
    // The final boss gets its hurt and wind-up poses in one atlas.
    const boss = side.bosses[side.bosses.length - 1]!;
    if (made.some((s) => s.subject === boss.id)) expect(Object.keys(bundle.assets.assets[`gen:boss:${boss.id}`]!.frames).sort()).toEqual(expect.arrayContaining(["idle", "hurt"]));
  });

  it("never asks again for a sprite the provider refused", async () => {
    const { requests, report } = await stage({ PIPELINE_STATE_IMAGES: "1", MAX_IMAGES_PER_GAME: "10", MAX_USD_PER_GAME: "5" }, "sprite:player");
    expect(requests.filter((r) => r.label === "sprite:player")).toHaveLength(1);
    expect(report.visuals.base!.items.find((i) => i.slot === "player")?.why).toMatch(/failed or was refused/);
  });

  it("switched on with no room: reports the budget, makes nothing", async () => {
    const { acts, requests } = await stage({ PIPELINE_STATE_IMAGES: "1", MAX_IMAGES_PER_GAME: "2" });
    expect(requests.some((r) => r.label.startsWith("state:"))).toBe(false);
    expect(acts.stateImages.length).toBeGreaterThan(0);
    expect(acts.stateImages.every((s) => s.how === "budget")).toBe(true);
  });

  it("a game whose enemy art is unresolved ships with the issue in its report", async () => {
    const { bundle, acts, run } = await stage({});
    const enemy = odd.enemies.find((e) => bundle.assets.slots[`enemy:${e.id}`]?.asset && !bundle.assets.slots[`enemy:${e.id}`]!.asset.startsWith("gen:"))!;
    delete bundle.assets.slots[`enemy:${enemy.id}`];
    const job = { planView: () => ({ fits: new Map(), generated: new Map(), files: new Map(), manifest: libraryManifest, canGenerate: false }) } as unknown as AssetJob;
    const { visuals, issues } = planReport(run, job, bundle, acts, []);
    expect(visuals.missing).toBeGreaterThan(0);
    expect(visuals.base!.none).toBe(1);
    expect(issues.find((i) => i.code === "visual.state_uncovered" && i.path === `visuals.enemy.hurt.${enemy.id}`)).toBeDefined();
  });

  it("never earns a pose for library art, which carries its own", () => {
    const r = { base: "", slots: {}, assets: {} } as unknown as GameBundle["assets"];
    for (const a of libraryManifest.assets.filter((x) => x.kind === "character").slice(0, 1)) {
      r.slots.player = { asset: a.id };
      r.assets[a.id] = a;
    }
    const c = planVisuals(side, r, libraryManifest);
    expect(earnedStateImages(side, c, r, libraryManifest)).toEqual([]);
  });
});
