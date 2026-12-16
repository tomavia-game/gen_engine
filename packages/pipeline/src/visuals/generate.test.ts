/**
 * Stream B: the plan decides which base sprites are generated, and each generated image is judged when the judge
 * can run (a picture that could not be judged is kept on the measured checks alone and marked so) before it is
 * used (assets/onscreen.ts, assets/spend.ts, visuals/judge.ts, visuals/act.ts).
 *
 *   ordering     one rule, from the plan's classes and how much each thing is on screen; the live 1930s harbour
 *                case (a held revolver drawn by a ray gun, a named woman drawn by a scribe) is made before a third
 *                enemy type, where the rule before this change never made either
 *   eligibility  items, weapons, named people and animals may be generated; vehicles, projectiles, world pieces
 *                and portraits may not, and the record says why
 *   judge        right kind kept; wrong kind dropped once with the library pick kept; the inkpot that grew limbs;
 *                the judge unavailable
 *   record       every slot that needs art has exactly one outcome; madeNewArt counts only images in use
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { blank, encodePng } from "@gen/assets/raster";
import { parseSpec, type Asset, type AssetManifest, type GameBundle, type GameSpec, type VisualBaseOutcome } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import type { ImageRequest, VisionRequest } from "../providers/types";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost, fakePng } from "../testing/fake";
import { libraryManifest } from "../testing/stateArt";
import { AssetJob, imageHold, takeHold } from "../assets/resolve";
import { TimeoutError } from "../util/retry";
import { entitySlots, type SlotNeed } from "../assets/slots";
import { resolveAssetsOffline } from "../assets/offline";
import { ineligible, onScreen, SPEND_FLOOR } from "../assets/onscreen";
import { spendQueue, spriteQueue } from "../assets/spend";
import { kindContext, wrongKind } from "./kind";
import { baseCoverage, baseNeeds } from "./base";
import { JUDGE_HOLD_USD, judgeLook, judgeSprite, seenAsset, unjudgedLine, type JudgeSkip, type SpriteLook } from "./judge";
import { kindOf } from "../assets/kind";
import { actOnPlan, planReport, startStateImages, warnUnjudged } from "./act";
import { checkBaseSprite } from "./imageCheck";

type Fit = "good" | "ok" | "poor" | "wrong_kind" | "none";

/**
 * The rule before this change (assets/spend.ts at the parent commit), kept here only to show the ordering test
 * fails on it: candidates were only slots with `genPriority` > 0 (the hero, bosses, three signature enemies),
 * ordered by that priority, then by how wrong.
 */
function oldSpriteQueue(spec: GameSpec, needs: SlotNeed[], pickOf: (key: string) => { asset?: string; fit: Fit } | undefined, manifest: AssetManifest): SlotNeed[] {
  const byId = new Map<string, Asset>(manifest.assets.map((a) => [a.id, a]));
  const ctx = kindContext(spec);
  const wrongness = (n: SlotNeed): number => {
    const p = pickOf(n.key);
    if (!p || !p.asset || p.fit === "none") return 3;
    if (p.fit === "wrong_kind" || wrongKind(n, byId.get(p.asset), ctx)) return 2;
    return p.fit === "poor" ? 1 : 0;
  };
  return needs.filter((n) => n.genPriority > 0).map((n) => ({ n, w: wrongness(n) })).filter((x) => x.w > 0)
    .sort((a, b) => b.n.genPriority - a.n.genPriority || b.w - a.w || a.n.key.localeCompare(b.n.key)).map((x) => x.n);
}

const city = OPEN_FIXTURES.open_saltmarrow!;

/** The live case, on the city reference game: a held revolver, a named woman of the 1930s, three enemy types. */
const harbour: GameSpec = {
  ...city,
  player: { ...city.player, primary: "pistol" },
  weapons: city.weapons.map((w) => (w.id === "pistol" ? { ...w, name: "Revolver", look: { tags: "black six-shot revolver" } } : w)),
  npcs: city.npcs.map((n) => (n.id === "ines_larkspur" ? { ...n, name: "Mrs. Ines Larkspur", look: { tags: "young woman in a 1930s cloche hat and a long wool coat" } } : n)),
  enemies: city.enemies.filter((e) => ["watch_officer", "gull_deckhand", "nightjar_thug"].includes(e.id)),
  bosses: [],
};

/** Picks as the asset job left them: the revolver by a ray gun and the woman by a scribe (wrong kind), three enemies poor, the rest fine. */
const harbourPick = (k: string): { asset: string; fit: Fit } =>
  k === "weapon:pistol" ? { asset: "wpn_ray_gun", fit: "wrong_kind" }
  : k === "npc:ines_larkspur" ? { asset: "npc_scribe", fit: "wrong_kind" }
  : k.startsWith("enemy:") ? { asset: "lib:poor", fit: "poor" }
  : { asset: "lib:fine", fit: "ok" };

describe("ordering: one rule, from the plan's classes and how much a thing is on screen", () => {
  it("the live case: the held revolver and the named woman are made before a third enemy type (allowance 4)", () => {
    const needs = entitySlots(harbour);
    const q = spendQueue(harbour, needs, harbourPick, libraryManifest);
    const first4 = q.slice(0, 4).map((x) => x.need.key);
    expect(first4.slice(0, 2)).toEqual(["weapon:pistol", "npc:ines_larkspur"]);
    expect(q.slice(0, 2).map((x) => x.how)).toEqual(["wrong_kind", "wrong_kind"]);
    const enemies = q.filter((x) => x.need.key.startsWith("enemy:")).map((x) => x.need.key);
    expect(enemies).toHaveLength(3);
    // The third enemy is not reached with four images.
    expect(first4).not.toContain(enemies[2]);
    expect(spriteQueue(harbour, needs, harbourPick, libraryManifest)).toEqual(q.map((x) => x.need));
    // The rule before: neither the revolver nor the woman was ever a candidate; the three enemies took the images.
    const old = oldSpriteQueue(harbour, needs, harbourPick, libraryManifest).slice(0, 4).map((n) => n.key);
    expect(old).not.toContain("weapon:pistol");
    expect(old).not.toContain("npc:ines_larkspur");
    expect(old).toEqual(enemies.slice(0, 3).sort((a, b) => onScreen(harbour, b) - onScreen(harbour, a)));
  });

  it("the hero and the bosses keep the top when they are wrong, poor or unresolved", () => {
    const boss = city.bosses[0]!;
    const spec: GameSpec = { ...harbour, bosses: [boss] };
    const pick = (k: string) => (k === "player" ? { asset: "lib:x", fit: "poor" as const } : k === `boss:${boss.id}` ? { asset: "", fit: "none" as const } : harbourPick(k));
    expect(spendQueue(spec, entitySlots(spec), pick, libraryManifest).slice(0, 4).map((x) => x.need.key)).toEqual(["player", `boss:${boss.id}`, "weapon:pistol", "npc:ines_larkspur"]);
  });

  const stored = (() => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const j = JSON.parse(readFileSync(path.resolve(here, "../../smoke-results/feedback-d-openworlds/make_gta.json"), "utf8")) as { spec?: unknown; bundle?: { spec?: unknown } };
    return parseSpec(j.spec ?? j.bundle?.spec);
  })();

  for (const [name, spec] of [...Object.entries({ ...FIXTURES, ...OPEN_FIXTURES }), ["stored make_gta", stored] as const]) {
    it(`${name}: the scores come from the spec and order as the rule says`, () => {
      const s = (k: string) => onScreen(spec, k);
      expect(s("player")).toBe(100);
      const enemies = spec.enemies.map((e) => s(`enemy:${e.id}`));
      const maxEnemy = Math.max(0, ...enemies);
      expect(maxEnemy).toBeLessThanOrEqual(60);
      // The most common enemy scores highest: the summed spawn weight decides.
      if (spec.player.primary && spec.weapons.some((w) => w.id === spec.player.primary)) expect(s(`weapon:${spec.player.primary}`)).toBeGreaterThan(maxEnemy);
      if (spec.progression.currency && spec.items.some((i) => i.id === spec.progression.currency)) expect(s(`item:${spec.progression.currency}`)).toBeGreaterThan(maxEnemy);
      for (const b of spec.bosses) expect(s(`boss:${b.id}`)).toBeGreaterThanOrEqual(70);
      const givers = new Set(spec.quests.map((q) => q.mission?.giver).filter(Boolean));
      for (const n of spec.npcs) if (givers.has(n.id)) expect(s(`npc:${n.id}`)).toBe(55);
      // With every pick poor: the hero and the bosses first, then by on-screen score.
      const all = entitySlots(spec);
      const q = spendQueue(spec, all, () => ({ asset: "lib:x", fit: "poor" }), libraryManifest);
      const keys = q.map((x) => x.need.key);
      expect(keys[0]).toBe("player");
      const tops = keys.filter((k) => k === "player" || k.startsWith("boss:")).length;
      expect(keys.slice(0, tops).every((k) => k === "player" || k.startsWith("boss:"))).toBe(true);
      for (let i = tops + 1; i < q.length; i++) expect(q[i - 1]!.score).toBeGreaterThanOrEqual(q[i]!.score);
      expect(q.every((x) => x.score >= SPEND_FLOOR)).toBe(true);
      expect(keys.some((k) => k.startsWith("proj:") || k.startsWith("vehicle:") || k.startsWith("portrait:"))).toBe(false);
    });
  }
});

describe("eligibility", () => {
  it("items, weapons, named people, passers-by and animals may be generated; vehicles, projectiles, world pieces and portraits not, with the reason", () => {
    const vale = OPEN_FIXTURES.open_sundered_vale!;
    const needs = [...baseNeeds(city), ...baseNeeds(vale), ...entitySlots(city)];
    const of = (head: string) => needs.filter((n) => n.key.startsWith(`${head}:`));
    for (const head of ["weapon", "npc", "ped"]) expect(of(head).some((n) => !ineligible(city, n)), head).toBe(true);
    expect(baseNeeds(vale).some((n) => n.key.startsWith("creature:") && !ineligible(vale, n))).toBe(true);
    expect(entitySlots(city).some((n) => n.key.startsWith("item:") && !ineligible(city, n))).toBe(true);
    for (const n of of("vehicle")) expect(ineligible(city, n)).toMatch(/directional views/);
    for (const n of of("proj")) expect(ineligible(city, n)).toMatch(/projectile/);
    for (const n of of("portrait")) expect(ineligible(city, n)).toMatch(/follows/);
    expect(ineligible(city, { key: "terrain:city:ground", kind: "texture", world: true })).toMatch(/world piece/);
    // An item nothing places, gives, sells or asks for is seen too little.
    const lonely: GameSpec = { ...city, items: [...city.items, { ...city.items[0]!, id: "never_seen", name: "Odd Spoon" }] };
    expect(ineligible(lonely, entitySlots(lonely).find((n) => n.key === "item:never_seen")!)).toMatch(/seen too little/);
  });

  it("the report gives every vehicle and projectile that needs art the outcome not_eligible", () => {
    const r = resolveAssetsOffline(city, libraryManifest, "");
    const fits = new Map(baseNeeds(city).map((n) => [n.key, "poor" as const]));
    const c = baseCoverage(city, r, libraryManifest, { fits, outcomes: new Map() });
    const rows = c.all.filter((x) => x.slot.startsWith("vehicle:") || x.slot.startsWith("proj:"));
    expect(rows.length).toBeGreaterThan(0);
    for (const x of rows.filter((x) => x.how !== "matched")) expect(x.outcome, x.slot).toBe("not_eligible");
  });
});

/* -------------------------------------------------------------------- judge */

const look = (o: Partial<SpriteLook>): SpriteLook => ({ figures: "one", body: "object", species: "none", sex: "unclear", age: "unclear", object: "none", limbs: "none", trade: "none", ...o });
const need = (spec: GameSpec, key: string) => [...entitySlots(spec), ...baseNeeds(spec)].find((n) => n.key === key)!;

describe("the judge of kind on a description", () => {
  it("accepts the right kind, in the picker's own vocabulary", () => {
    expect(judgeLook(harbour, need(harbour, "weapon:pistol"), look({ object: "gun" }))).toBeUndefined();
    expect(judgeLook(harbour, need(harbour, "npc:ines_larkspur"), look({ body: "person", sex: "woman", age: "adult" }))).toBeUndefined();
    expect(judgeLook(city, need(city, "enemy:watch_officer"), look({ body: "person", sex: "man", limbs: "arms and legs", trade: "police" }))).toBeUndefined();
  });

  it("rejects the wrong kind in the picker's words", () => {
    expect(judgeLook(harbour, need(harbour, "weapon:pistol"), look({ object: "blade" }))).toMatch(/revolver drawn by Sword/);
    expect(judgeLook(harbour, need(harbour, "npc:ines_larkspur"), look({ body: "person", sex: "man" }))).toMatch(/woman/);
    expect(judgeLook(harbour, need(harbour, "npc:ines_larkspur"), look({ body: "animal", species: "cat" }))).toMatch(/drawn by Cat/);
    expect(judgeLook(city, need(city, "enemy:watch_officer"), look({ body: "monster", species: "lizard" }))).toMatch(/person drawn by/);
    expect(judgeLook(harbour, need(harbour, "npc:ines_larkspur"), look({ body: "person", figures: "several" }))).toMatch(/several things/);
    expect(judgeLook(harbour, need(harbour, "weapon:pistol"), look({ figures: "none" }))).toMatch(/nothing/);
  });

  it("the inkpot: a creature with arms and legs for a slot that asked for a legless pot is rejected", () => {
    // An item, and an enemy whose body is an inkpot (the evals' case: an edit grew two hands and walking legs on one).
    const spec: GameSpec = {
      ...FIXTURES.side_emberwake!,
      items: [...FIXTURES.side_emberwake!.items, { ...FIXTURES.side_emberwake!.items[0]!, id: "inkpot", name: "Inkpot", look: { tags: "squat glass inkpot of black ink" } }],
      enemies: [...FIXTURES.side_emberwake!.enemies, { ...FIXTURES.side_emberwake!.enemies[0]!, id: "ink_jar", name: "Ink Jar", look: { tags: "squat glass ink jar with a cork lid" } }],
    };
    const creature = look({ body: "monster", limbs: "arms and legs" });
    expect(judgeLook(spec, need(spec, "item:inkpot"), creature)).toMatch(/(pot|jar) drawn by Monster/);
    expect(judgeLook(spec, need(spec, "enemy:ink_jar"), creature)).toMatch(/(pot|jar) drawn by Monster/);
    // Even described as a pot, a pot that grew limbs is not the legless pot asked for.
    expect(judgeLook(spec, need(spec, "item:inkpot"), look({ object: "pot", limbs: "arms and legs" }))).toMatch(/(pot|jar) drawn with arms and legs/);
    expect(judgeLook(spec, need(spec, "enemy:ink_jar"), look({ object: "pot", limbs: "legs" }))).toMatch(/drawn with legs/);
    // The plain pot passes, and a look that names its legs may have them.
    expect(judgeLook(spec, need(spec, "item:inkpot"), look({ object: "pot" }))).toBeUndefined();
    const walking: GameSpec = { ...spec, enemies: spec.enemies.map((e) => (e.id === "ink_jar" ? { ...e, look: { tags: "glass ink jar walking on stubby legs" } } : e)) };
    expect(judgeLook(walking, need(walking, "enemy:ink_jar"), look({ object: "pot", limbs: "legs" }))).toBeUndefined();
  });

  it("a description becomes an asset as the library would catalogue it", () => {
    const a = seenAsset(look({ body: "person", sex: "woman", age: "adult" }), { key: "npc:x", kind: "character" });
    expect(a.name).toBe("Person Woman");
    expect(a.roles).toContain("humanoid");
  });
});

/* --------------------------------------------- the asset stage with the judge */

function setup(spec: GameSpec, env: Record<string, string>, opts: { vision?: (req: VisionRequest) => Promise<unknown>; image?: (req: ImageRequest) => Promise<Uint8Array> | undefined } = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const vision: VisionRequest[] = [];
  const fakeVision = models.vision.bind(models);
  models.vision = (async (req: VisionRequest) => {
    if (!req.label.startsWith("judge:")) return fakeVision(req);
    vision.push(req);
    // Metered like any call (the router books it): a small model reading one picture.
    meter.record({ label: req.label, model: "openai:gpt-6-luna", kind: "vision", usage: { tokensIn: 1500, tokensOut: 60, cachedIn: 0, cacheWrite: 0, images: 1 }, ms: 500, ok: true }, "small");
    if (!opts.vision) throw new Error("no judge in this test");
    return opts.vision(req);
  }) as typeof models.vision;
  const image = models.image.bind(models);
  const requests: ImageRequest[] = [];
  models.image = async (req) => {
    requests.push(req);
    const r = await image(req);
    const bytes = await opts.image?.(req);
    return bytes ? { ...r, bytes } : r;
  };
  const { host } = fakeHost({ manifest: noStaff, env });
  const logs: string[] = [];
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: (l: string) => logs.push(l), progress: async () => {},
  } as unknown as Run;
  return { run, meter, models, requests, vision, logs, job: new AssetJob(run) };
}

/**
 * The ember game with a primary weapon that is a staff in a library with no staff (the picker's verdict: wrong
 * kind), a named woman and a boss no library art fits: all are queued.
 */
const ember = FIXTURES.side_emberwake!;
const odd: GameSpec = {
  ...ember,
  weapons: ember.weapons.map((w) => (w.id === ember.player.primary ? { ...w, name: "Ember Staff", look: { tags: "zorblax quinthorpe staff" } } : w)),
  npcs: ember.npcs.map((n) => ({ ...n, name: "Mrs. Tamsin", role: "glimmerwump", look: { tags: "vormuldrax ploonquist" } })),
  bosses: ember.bosses.map((b) => ({ ...b, look: { tags: "vormuldrax ploonquist woman" } })),
};
const noStaff: AssetManifest = { ...libraryManifest, assets: libraryManifest.assets.filter((a) => !/\b(staff|staves|wand|crook|rod|cane|sceptre|scepter)\b/i.test(`${a.name} ${a.tags.join(" ")} ${a.roles.join(" ")}`)) };
const staffKey = `weapon:${ember.player.primary}`;

async function play(spec: GameSpec, env: Record<string, string>, opts: Parameters<typeof setup>[2] = {}) {
  const s = setup(spec, env, opts);
  s.job.startEarly(spec);
  const fin = await s.job.finish(spec);
  const bundle: GameBundle = { spec: fin.spec, assets: fin.resolved, balance: {} };
  const acts = await actOnPlan(s.run, s.job, bundle, startStateImages(s.run, s.job, spec));
  const report = planReport(s.run, s.job, bundle, acts, []);
  return { ...s, bundle, acts, report };
}

/** A fake judge that describes each sprite as what its slot asks for (in the picker's own reading of the look), except where `lie` says otherwise. */
const honest = (spec: GameSpec, lie: Record<string, SpriteLook> = {}) => async (req: VisionRequest) => {
  const key = req.label.slice("judge:".length);
  if (lie[key]) return lie[key];
  const k = kindOf(need(spec, key));
  const sex = k?.figure?.sex === "f" ? "woman" : k?.figure?.sex === "m" ? "man" : "unclear";
  const trade = k?.groups.includes("police") ? "police" : k?.groups.includes("criminal") ? "criminal" : "none";
  if (k?.figure?.species && k.figure.species !== "human") return look({ body: "monster", species: k.figure.species });
  if (k?.figure || trade !== "none" || /^(player|npc|ped)/.test(key)) return look({ body: "person", sex, trade });
  if (k?.groups.length) return look({ object: k.groups[0]! });
  return look({ object: "other" });
};

describe("the asset stage with the judge", () => {
  it("items, weapons and named people are generated on the default path (allowance 12); nothing for vehicles or projectiles", async () => {
    const { requests } = await play(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "5" }, { vision: honest(odd) });
    const labels = requests.map((r) => r.label);
    expect(labels).toContain(`sprite:${staffKey}`);
    expect(labels.some((l) => l.startsWith("sprite:npc:"))).toBe(true);
    expect(labels.some((l) => l.startsWith("sprite:proj:") || l.startsWith("sprite:vehicle:") || l.startsWith("sprite:portrait:"))).toBe(false);
  });

  it("accepts a right-kind image: generated, judged passed, one vision call per image, cost on the meter", async () => {
    const { bundle, report, vision, meter, requests } = await play(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "5" }, { vision: honest(odd) });
    expect(bundle.assets.slots[staffKey]!.asset).toBe(`gen:${staffKey}`);
    const sprites = requests.filter((r) => r.label.startsWith("sprite:")).length;
    expect(vision).toHaveLength(sprites);
    expect(vision[0]!.role).toBe("small");
    // The judge is not told what was asked for.
    expect(vision.every((v) => !/staff|zorblax|vormuldrax|ember/i.test(`${v.system} ${v.user}`))).toBe(true);
    expect(meter.calls.filter((c) => c.kind === "vision" && c.label.startsWith("judge:"))).toHaveLength(sprites);
    expect(meter.reserved).toBe(0);
    expect(report.visuals.base!.judged).toMatchObject({ passed: report.visuals.base!.generated, notJudged: 0, rejected: 0 });
  });

  it("rejects a wrong-kind image once: the library pick stays, the money stays booked, never asked again", async () => {
    const { bundle, report, requests, meter, job } = await play(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "5" }, { vision: honest(odd, { [staffKey]: look({ body: "person", sex: "man" }) }) });
    expect(requests.filter((r) => r.label === `sprite:${staffKey}`)).toHaveLength(1);
    const slot = bundle.assets.slots[staffKey]!;
    expect(slot.asset.startsWith("gen:")).toBe(false);
    expect(slot.asset).toBeTruthy();
    expect(meter.calls.find((c) => c.label === `sprite:${staffKey}`)!.usd).toBeGreaterThan(0);
    const row = baseCoverage(bundle.spec, bundle.assets, { ...libraryManifest, assets: [...libraryManifest.assets, ...Object.values(bundle.assets.assets)] }, { outcomes: job.planView().outcomes, fits: job.planView().fits }).all.find((x) => x.slot === staffKey)!;
    expect(row.outcome).toBe("rejected");
    expect(row.why).toMatch(/rejected by the judge of kind: a staff drawn by Person Man/);
    expect(report.visuals.base!.judged!.rejected).toBe(1);
  });

  it("the judge unavailable: an image that passes the mechanical checks is kept and recorded not judged", async () => {
    const { bundle, report, job, meter } = await play(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "5" });
    expect(bundle.assets.slots[staffKey]!.asset).toBe(`gen:${staffKey}`);
    expect(job.planView().outcomes.get(staffKey)).toMatchObject({ outcome: "generated", judged: "not_judged" });
    expect(job.planView().outcomes.get(staffKey)!.why).toMatch(/judge's call failed/);
    expect(report.visuals.base!.judged!.notJudged).toBe(report.visuals.base!.generated);
    expect(meter.reserved).toBe(0);
  });

  it("the judge unavailable and the mechanical checks fail: the image is dropped", async () => {
    const opaque = blank(64, 64);
    opaque.data.fill(200);
    const backdrop = await encodePng(opaque);
    const { bundle, job } = await play(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "5" }, { image: (req) => (req.label === `sprite:${staffKey}` ? Promise.resolve(backdrop) : undefined) });
    expect(bundle.assets.slots[staffKey]!.asset.startsWith("gen:")).toBe(false);
    expect(job.planView().outcomes.get(staffKey)).toMatchObject({ outcome: "rejected" });
    expect(job.planView().outcomes.get(staffKey)!.why).toMatch(/background is not transparent/);
  });

  it("no room under the dollar cap for the judge: not judged, no call", async () => {
    const s = setup(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "5" }, { vision: honest(odd) });
    const verdict = await judgeSprite(s.run, odd, need(odd, staffKey), fakePng(64, 64), () => false);
    expect(verdict).toMatchObject({ ok: true, judged: "not_judged" });
    expect(s.vision).toHaveLength(0);
  });

  it("a picture the judge could not run on names its reason class; the operator's line names each class once", async () => {
    const causes: JudgeSkip[] = [];
    const cases: [JudgeSkip, Parameters<typeof setup>[2], (() => boolean) | undefined][] = [
      ["error", { vision: () => Promise.reject(new Error("vision model down")) }, undefined],
      ["timeout", { vision: () => Promise.reject(new TimeoutError("judge", 20000)) }, undefined],
      ["schema", { vision: async () => ({ figures: "lots" }) }, undefined],
      ["no_budget", { vision: honest(odd) }, () => false],
    ];
    for (const [cause, opts, room] of cases) {
      const s = setup(odd, { MAX_USD_PER_GAME: "5" }, opts);
      const v = await judgeSprite(s.run, odd, need(odd, staffKey), fakePng(64, 64), room ?? (() => true));
      expect(v, cause).toMatchObject({ ok: true, judged: "not_judged", cause });
      causes.push((v as { cause: JudgeSkip }).cause);
    }
    const late = setup(odd, { MAX_USD_PER_GAME: "5" }, { vision: honest(odd) });
    late.run.deadline = new Deadline(late.run.clock, 10_000);
    const v = await judgeSprite(late.run, odd, need(odd, staffKey), fakePng(64, 64), () => true);
    expect(v).toMatchObject({ judged: "not_judged", cause: "no_time" });
    causes.push("no_time");
    const line = unjudgedLine(causes)!;
    expect(line).toBe("[judge] 5 generated pictures kept on the measured checks alone, not judged: error 1, timeout 1, schema 1, no budget 1, no time 1");
    for (const w of ["error", "timeout", "schema", "no budget", "no time"]) expect(line.split(w).length - 1, w).toBe(1);
    expect(unjudgedLine([])).toBeUndefined();
  });

  it("a failed judge call says in the record what the provider said: status and error type, not just \"error\" (#242)", async () => {
    const refused = Object.assign(new Error('Your request was rejected: "describe this sprite" sk-live_abcdefghijkl'), { status: 400, error: { type: "invalid_request_error", message: "Your request was rejected" } });
    const s = setup(odd, { MAX_USD_PER_GAME: "5" }, { vision: () => Promise.reject(refused) });
    const v = await judgeSprite(s.run, odd, need(odd, staffKey), fakePng(64, 64), () => true);
    expect(v).toMatchObject({ ok: true, judged: "not_judged", cause: "error" });
    const why = (v as { why: string }).why;
    expect(why).toBe("the judge's call failed (HTTP 400, invalid_request_error: Your request was rejected)");
    const limited = setup(odd, { MAX_USD_PER_GAME: "5" }, { vision: () => Promise.reject(Object.assign(new Error("Too many requests"), { status: 429 })) });
    expect(((await judgeSprite(limited.run, odd, need(odd, staffKey), fakePng(64, 64), () => true)) as { why: string }).why).toBe("the judge's call failed (HTTP 429: Too many requests)");
    // Nothing quoted and no key reaches the record.
    const leaky = setup(odd, { MAX_USD_PER_GAME: "5" }, { vision: () => Promise.reject(Object.assign(new Error('bad input "a wizard staff" key sk-live_abcdefghijkl. The prompt was: describe a wizard'), { status: 400 })) });
    const leak = ((await judgeSprite(leaky.run, odd, need(odd, staffKey), fakePng(64, 64), () => true)) as { why: string }).why;
    expect(leak).not.toContain("wizard");
    expect(leak).not.toContain("sk-live");
  });

  it("a job that kept unjudged pictures warns once with the count and the class, in the log and the notes, and marks the rows", async () => {
    const { run, job, report } = await play(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "5" });
    const n = report.visuals.base!.judged!.notJudged;
    expect(n).toBeGreaterThan(0);
    const warned: string[] = [];
    const line = warnUnjudged(run, job, (l) => warned.push(l));
    expect(warned).toEqual([line]);
    expect(line).toMatch(/^\[judge\] \d+ generated pictures? kept on the measured checks alone, not judged: error \d+$/);
    expect(run.notes).toContain(line);
    expect(report.visuals.base!.made!.find((r) => r.slot === staffKey)!.checked).toBe(false);
  });

  it("the cap holds the judge with the sprite: room for one sprite and its judge makes and judges it; room for the sprite alone starts nothing", async () => {
    const one = setup(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: String(takeHold("sprite") + 0.0001) }, { vision: honest(odd) });
    expect(one.job.takeImage()).toBe(true);
    expect(one.meter.reserved).toBeCloseTo(imageHold("sprite") + JUDGE_HOLD_USD, 9);
    expect(one.job.takeImage()).toBe(false);
    await one.job.generateNow(odd, [need(odd, staffKey)]);
    expect(one.vision).toHaveLength(1);
    expect(one.job.planView().outcomes.get(staffKey)).toMatchObject({ outcome: "generated", judged: "passed" });
    expect(one.meter.reserved).toBe(0);

    const tight = setup(odd, { MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: String(imageHold("sprite") + JUDGE_HOLD_USD / 2) }, { vision: honest(odd) });
    expect(tight.job.takeImage()).toBe(false);
    expect(tight.job.noImageOutcome().outcome).toBe("dollar_cap");
    expect(tight.requests).toHaveLength(0);
  });

  it("the mechanical checks: empty, opaque backdrop, two figures for one body", async () => {
    expect((await checkBaseSprite(fakePng(64, 64), { oneBody: true })).rejected).toBeUndefined();
    expect((await checkBaseSprite(await encodePng(blank(64, 64)), { oneBody: true })).rejected).toMatch(/empty/);
    const two = blank(64, 64);
    for (let y = 20; y < 50; y++) for (const x0 of [6, 40]) for (let x = x0; x < x0 + 16; x++) two.data.set([90, 60, 40, 255], (y * 64 + x) * 4);
    const twoPng = await encodePng(two);
    expect((await checkBaseSprite(twoPng, { oneBody: true })).rejected).toMatch(/more than one figure/);
    expect((await checkBaseSprite(twoPng, { oneBody: false })).rejected).toBeUndefined();
  });
});

describe("the record", () => {
  const OUTCOMES: VisualBaseOutcome[] = ["not_eligible", "allowance", "dollar_cap", "deadline", "failed", "rejected", "images_off", "not_asked"];

  it("allowance 4, with a title card and one image rejected: every slot that needs art has exactly one outcome, and madeNewArt counts only images in use", async () => {
    const bossKey = `boss:${ember.bosses[0]!.id}`;
    const s = setup(odd, {}, { vision: honest(odd, { [bossKey]: look({ body: "person", sex: "man" }) }) });
    // The title card takes one image of the four, as in a real job.
    s.job.startTitleCard({ titleCard: "A scene.", fantasy: "", twist: "", tone: "warm", player: { lookTags: "a lamplighter" }, regions: [] } as never);
    s.job.startEarly(odd);
    const fin = await s.job.finish(odd);
    const bundle: GameBundle = { spec: fin.spec, assets: fin.resolved, balance: {} };
    const acts = await actOnPlan(s.run, s.job, bundle, startStateImages(s.run, s.job, odd));
    const v = planReport(s.run, s.job, bundle, acts, []).visuals;
    const manifest = { ...libraryManifest, assets: [...libraryManifest.assets, ...Object.values(bundle.assets.assets)] };
    const all = baseCoverage(bundle.spec, bundle.assets, manifest, { outcomes: s.job.planView().outcomes, fits: s.job.planView().fits }).all;
    const needing = all.filter((x) => x.how === "poor" || x.how === "wrong_kind" || x.how === "none");
    expect(needing.length).toBe(v.base!.poor + v.base!.wrong_kind! + v.base!.none);
    for (const x of needing) {
      expect(OUTCOMES, `${x.slot}: ${x.outcome}`).toContain(x.outcome);
      expect(x.why, x.slot).toBeTruthy();
    }
    for (const x of all.filter((x) => x.how === "generated" || x.how === "matched")) expect(x.outcome).toBeUndefined();
    // Three sprites: the boss's was rejected (its pick stays), the others are in the bundle; madeNewArt counts those only.
    const sprites = s.requests.filter((r) => r.label.startsWith("sprite:")).length;
    expect(sprites).toBe(3);
    const rejected = needing.filter((x) => x.outcome === "rejected");
    expect(rejected.map((x) => x.slot)).toEqual([bossKey]);
    expect(v.base!.generated + rejected.length).toBe(sprites);
    expect(v.madeNewArt).toBe(v.base!.generated);
    expect(v.base!.judged).toEqual({ passed: v.base!.generated, notJudged: 0, rejected: 1 });
    expect(bundle.assets.slots[bossKey]?.asset.startsWith("gen:")).toBe(false);
  });

  it("allowance 2: what the allowance does not reach says so", async () => {
    const { report } = await play(odd, { MAX_IMAGES_PER_GAME: "2" }, { vision: honest(odd) });
    const items = report.visuals.base!.items;
    expect(items.some((x) => x.outcome === "allowance" && /allowance \(2\)/.test(x.why ?? ""))).toBe(true);
  });

  it("images off: every slot that needs art says so, or that it is not eligible", async () => {
    const { report } = await play(odd, { PIPELINE_NO_IMAGES: "1" });
    for (const x of report.visuals.base!.items) expect(["images_off", "not_eligible"], `${x.slot} ${x.outcome}`).toContain(x.outcome);
  });
});
