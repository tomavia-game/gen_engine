import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameBundle, type GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { beforeCultureArt } from "../testing/stateArt";
import { decompile } from "../compile/decompile";
import { compile } from "../compile/compile";
import { finishGame } from "../finish";
import { runPipelineDetailed } from "../run";
import { intake } from "../stages/intake";
import { artSpec, NO_FIGHTING } from "../stages/promises";
import { entityNeeds } from "./offline";
import { AssetJob } from "./resolve";
import { ineligible, onScreen } from "./onscreen";
import { madeSlots, SPRITE_UNSEEN, unseenReport, unseenSprites } from "./placed";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const bundle = JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-23/bundles/pharaoh-tiles.json"), "utf8")) as GameBundle;
const shipped = parseSpec(bundle.spec);

const written = (): GameSpec => {
  const s = parseSpec(bundle.spec);
  s.brief.checklist = s.brief.checklist.filter((c) => c.check !== "uses_weapon_kind" && c.check !== "uses_archetype");
  s.regions[0]!.enemies = [{ enemy: "sand_beetle", weight: 2 }];
  s.regions[1]!.enemies = [{ enemy: "jackal_statue", weight: 2 }, { enemy: "dart_mask", weight: 2 }];
  s.regions[2]!.enemies = [{ enemy: "watching_eye", weight: 3 }];
  return s;
};

const lost = ["enemy:sand_beetle", "enemy:dart_mask", "enemy:watching_eye"];

async function build(preview: GameSpec, final: GameSpec, cap: number, settled?: Promise<GameSpec>) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(preview, clock, meter);
  const json = models.json.bind(models);
  models.json = (async (req: { label: string }) => (req.label === "asset_match" ? { picks: [{ slot: "player", asset: "chr_archive_librarian", fit: "good", hue: -10 }] } : json(req as never))) as typeof models.json;
  const { host } = fakeHost({ manifest: beforeCultureArt, env: { MAX_IMAGES_PER_GAME: String(cap) } });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  const job = new AssetJob(run);
  job.startEarly(preview, settled ? { settled } : {});
  await job.earlyPass();
  const early = [...models.images];
  const fin = await job.finish(final);
  const done = await finishGame({ run, report: { ok: true, issues: [] } as never, assets: { spec: fin.spec, resolved: fin.resolved }, assetJob: job });
  return { early, images: models.images, done };
}

describe("images are spent on what the game will show (#61, pharaoh-tiles)", () => {
  it("creatures and items nothing places are never candidates", () => {
    const needs = new Map(entityNeeds(shipped).map((n) => [n.key, n]));
    for (const k of [...lost, "item:date_snack"]) expect(ineligible(shipped, needs.get(k)!), k).toBeDefined();
    for (const k of ["enemy:jackal_statue", "item:golden_scarab", "item:jackal_key", "npc:tia"]) expect(ineligible(shipped, needs.get(k)!), k).toBeUndefined();
    const before = written();
    for (const k of lost) expect(onScreen(before, k), k).toBeGreaterThanOrEqual(30);
  });

  it("a promise that arrives after the preview removes the creatures before the first image", async () => {
    const preview = written();
    const d = decompile(preview);
    const settle = artSpec(preview, { ...d.brief, checklist: [NO_FIGHTING] }, {}, (brief) => compile({ seed: preview.meta.seed, axes: d.axes, brief, skeleton: d.skeleton, encounters: d.encounters }).spec);
    expect(settle.regions.flatMap((r) => r.enemies.map((e) => e.enemy)).filter((e) => lost.includes(`enemy:${e}`))).toEqual([]);
    const { early, done } = await build(preview, shipped, 8, Promise.resolve(settle));
    expect(early[0]).toBe("sprite:player");
    expect(early.filter((l) => lost.includes(l.slice("sprite:".length)) || l === "sprite:item:date_snack")).toEqual([]);
    expect(done.changes).toEqual([]);
    expect(unseenSprites(done.bundle.spec, madeSlots(done.bundle.assets))).toEqual([]);
  });

  it("the run hands the settled game to the images when the checklist comes after the skeleton", async () => {
    const preview = written();
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(preview, clock, meter, { latency: { brief_extras: 25 }, answers: { brief_extras: () => ({ checklist: [NO_FIGHTING], designNotes: [], titleCard: "A scene." }) } });
    const { host } = fakeHost({ manifest: beforeCultureArt, env: { MAX_IMAGES_PER_GAME: "8", PIPELINE_CONCEPT: "0" } });
    const i = await intake("a test game", host, { models, meter, clock });
    await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, host, { models, meter, clock, stopAfter: "static" });
    for (let n = 0; n < 200 && !models.images.includes("sprite:player"); n++) await new Promise((r) => setTimeout(r, 25));
    expect(models.images).toContain("sprite:player");
    expect(models.images.filter((l) => lost.includes(l.slice("sprite:".length)) || l === "sprite:item:date_snack")).toEqual([]);
  }, 60_000);

  it("the sheet's answer alone is enough, and a game with fights keeps its preview", () => {
    const preview = written();
    const d = decompile(preview);
    const rebuild = (brief: typeof d.brief) => compile({ seed: preview.meta.seed, axes: d.axes, brief, skeleton: d.skeleton, encounters: d.encounters }).spec;
    const settled = artSpec(preview, { ...d.brief, checklist: [] }, { combat: "none" }, rebuild);
    for (const k of lost) expect(onScreen(settled, k), k).toBe(0);
    expect(artSpec(preview, { ...d.brief, checklist: [] }, {}, rebuild)).toBe(preview);
  });

  it("the hero is asked for first though the match model calls its pick good", async () => {
    const { early } = await build(written(), shipped, 1);
    expect(early).toEqual(["sprite:player"]);
  });

  it("the finish names a picture of something the shipped game lost", async () => {
    const { early, done } = await build(written(), shipped, 8);
    expect(early).toContain("sprite:enemy:watching_eye");
    expect(done.changes).toHaveLength(1);
    expect(done.changes[0]).toContain("the finished game does not show");
    expect(done.changes[0]).toContain("Watching Eye");
  });

  it("the stored game's three pictures are all reported", () => {
    const made = madeSlots(bundle.assets);
    expect(made.sort()).toEqual(["enemy:dart_mask", "enemy:watching_eye", "item:date_snack"]);
    const r = unseenReport(shipped, made);
    expect(r.issues.map((i) => i.code)).toEqual([SPRITE_UNSEEN, SPRITE_UNSEEN, SPRITE_UNSEEN]);
    expect(r.changes).toEqual(["3 pictures were made for Dart Mask, Watching Eye and Date Snack, but the finished game does not show them."]);
  });

  it("a thing that left the spec counts, and what the game shows does not", () => {
    expect(unseenSprites(shipped, ["enemy:gone", "player", "titlecard", "enemy:jackal_statue", "item:golden_scarab", "item:oil_lamp", "npc:miu"])).toEqual(["enemy:gone"]);
  });
});
