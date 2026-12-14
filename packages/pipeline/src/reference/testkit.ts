/**
 * Test helpers for the reference module: bundles, reports and cards for the four fixtures,
 * with the axes and requests a creator could have given for them. Used by the tests here and
 * by other workers' tests; never by pipeline code.
 */
import type { GameBundle, GameSpec, HumanReport, HumanVerdict, PipelineHost, ReferenceCard, ResolvedAssets, VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { openTables, fleshTables } from "@gen/spec";
import { buildReferenceCard } from "./card";

/** What a creator could have asked for each fixture (names included on purpose: they must not reach a card). */
export const FIXTURE_REQUESTS: Record<string, { axes: Record<string, string>; prompt: string; open?: string; mature: boolean }> = {
  side_emberwake: {
    axes: { view: "side", genre: "action_platformer", combat: "close", structure: "stages", progression: "abilities", narrative: "some", tone: "heroic", length: "standard", difficulty: "standard" },
    prompt: "Make a side-scrolling platformer where Sir Pim, a tiny knight, climbs from a pine forest up a frozen mountain to relight the Emberwake beacon and defeat an ice golem.",
    mature: false,
  },
  top_lanternfox: {
    axes: { view: "top", genre: "top_down_adventure", combat: "mixed", structure: "town_and_dungeons", progression: "gear", narrative: "some", tone: "cozy", length: "standard", difficulty: "standard" },
    prompt: "A cozy top-down adventure: Wren the fox courier carries a lantern through a misty marsh and an old mill full of ink monsters, a bit like Zelda.",
    mature: false,
  },
  open_saltmarrow: {
    axes: { view: "top", genre: "city_sandbox", combat: "ranged", structure: "open_world", progression: "gear", narrative: "rich", tone: "intense", difficulty: "standard", camera: "overhead", size: "M" },
    prompt: "An open-world crime city like Saltmarrow where Juno Vale, a courier in debt to a syndicate, steals cars, runs jobs for Rook and escapes the police. Think Grand Theft Auto.",
    open: "city",
    mature: true,
  },
  open_sundered_vale: {
    axes: { view: "top", genre: "survival_sandbox", combat: "close", structure: "open_world", progression: "gear", narrative: "some", tone: "mysterious", difficulty: "standard", camera: "overhead", size: "M" },
    prompt: "An open-world survival game in the Sundered Vale: chop trees, mine ore, craft better tools, build a home and survive the dangerous nights.",
    open: "survival",
    mature: false,
  },
};

/** Entity slot keys of a spec (the families @gen/pipeline assets/slots.ts writes). */
function entityKeys(spec: GameSpec): string[] {
  const { vehicles, peds, blocks } = openTables(spec);
  const { creatures } = fleshTables(spec);
  return [
    "player", "portrait:player",
    ...spec.enemies.flatMap((e) => [`enemy:${e.id}`, `proj:${e.id}`]), ...spec.bosses.map((b) => `boss:${b.id}`),
    ...spec.npcs.flatMap((n) => [`npc:${n.id}`, `portrait:${n.id}`]), ...spec.items.map((i) => `item:${i.id}`),
    ...spec.weapons.map((w) => `weapon:${w.id}`), ...spec.objects.filter((o) => o.look).map((o) => `object:${o.id}`),
    ...vehicles.map((v) => `vehicle:${v.id}`), ...peds.map((p) => `ped:${p.id}`), ...creatures.map((c) => `creature:${c.id}`),
    ...blocks.map((b) => `block:${b.id}`),
  ];
}

/**
 * Resolved assets as the asset stage would write them: a library asset per entity slot (ids
 * shaped like the library's), world slots per biome (and a landmark slot, which a card must
 * skip), and generated sprites for the hero and the first boss with their manifest entries.
 */
export function fakeAssets(spec: GameSpec, gameId = "g_test"): ResolvedAssets {
  const slots: ResolvedAssets["slots"] = {};
  const assets: ResolvedAssets["assets"] = {};
  entityKeys(spec).forEach((k, i) => (slots[k] = { asset: `lib_${k.split(":")[0]}_${i % 7}`, ...(i % 3 === 0 ? { hue: 20 } : {}) }));
  for (const r of spec.regions) {
    slots[`terrain:${r.biome}:ground`] = { asset: `tex_${r.biome}_ground` };
    slots[`prop:${r.biome}:tall`] = { asset: `prp_${r.biome}_tall`, alts: [`prp_${r.biome}_tall2`] };
    slots[`backdrop:${r.biome}:far`] = { asset: `bkg_${r.biome}_far` };
    for (const l of r.landmarks) slots[`landmark:${l.id}`] = { asset: `prp_landmark_${l.id}` };
  }
  const gen = (key: string, look: string, name: string) => {
    const id = `gen:${key}`;
    const url = `https://cdn.example.com/games/${gameId}/a/${key.replace(/[^a-z0-9]+/g, "-")}.png`;
    slots[key] = { asset: id, url };
    assets[id] = {
      id, kind: key === "player" ? "character" : "boss", name, tags: name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), desc: name, biomes: ["forest"],
      file: url, w: 512, h: 512, frames: { idle: [{ x: 0, y: 0, w: 512, h: 512, px: 256, py: 512 }] }, tiles: 2, facing: "right",
      hue: 30, hueShare: 0.4, colors: ["#aa3311", "#223344"], roles: ["hero", "giant", "humanoid"], source: { model: "gpt-image", sheet: key, batch: name },
    };
  };
  // Like resolve.ts generateOne: the sprite's name and tags come from the slot text (which for items holds the item's name).
  gen("player", spec.player.look.tags, `${spec.player.name} ${spec.player.look.tags}`.slice(0, 60));
  const boss = spec.bosses[0];
  if (boss) gen(`boss:${boss.id}`, boss.look.tags, `${boss.name} ${boss.look.tags}`.slice(0, 60));
  slots.titlecard = { asset: "gen:titlecard", url: `https://cdn.example.com/games/${gameId}/a/titlecard.jpg` };
  return { base: "https://cdn.example.com/library", slots, assets };
}

/** A verification report that mentions every boss by id (fights, balance) and carries warnings with prose. */
export function fakeReport(spec: GameSpec): VerifyReport {
  const bossFights = Object.fromEntries(spec.bosses.map((b, i) => [b.id, { won: true, seconds: 40 + i * 10.4, hpLostPct: 35.6, attempts: 1 }]));
  const balance: Record<string, number> = { "enemy.hp": 0.9 };
  for (const b of spec.bosses) Object.assign(balance, { [`${b.id}.hp`]: 0.8, [`${b.id}.damage`]: 0.9 });
  return {
    ok: true,
    issues: [
      { code: "text.wordy", severity: "warn", path: "meta.synopsis", message: `${spec.meta.title} has a long synopsis.` },
      { code: "text.wordy", severity: "warn", path: "text.goal", message: spec.text.goal },
      { code: "pacing.long", severity: "warn", path: "regions[0]", message: `${spec.regions[0]!.name} is long.` },
      { code: "ref.missing", severity: "error", path: "x", message: "fixed", fixed: true },
    ],
    playtests: [
      { seed: 1, skill: "mid", outcome: "won", seconds: 412.6, deaths: 1, kills: 30, damageTaken: 200, questsDone: spec.quests.map((q) => q.id), regionsVisited: spec.regions.map((r) => r.id), bossFights },
      { seed: 2, skill: "high", outcome: "won", seconds: 300, deaths: 0, kills: 30, damageTaken: 100, questsDone: [], regionsVisited: [], bossFights: {} },
    ],
    balance,
    checklist: [],
    ms: 1000,
  };
}

/** A human report with the given verdict, as verification would store it on the bundle (names in it on purpose: they must not reach a card). */
export function fakeHuman(spec: GameSpec, verdict: HumanVerdict): HumanReport {
  return {
    version: 1, difficulty: "standard", profile: "average", seeds: 3,
    bosses: spec.bosses.map((b) => ({ ref: b.id, tries: 2, wonShare: 1, firstTryShare: 0.4, seconds: 50, hpLostPct: 55, verdict })),
    regions: spec.regions.map((r) => ({ id: r.id, falls: 1, verdict })),
    stages: {}, tightJumps: 0, minutes: 14.27, verdict, line: `${spec.meta.title} plays as intended.`, ms: 900,
  };
}

/**
 * The bundle and card of a fixture as a published game would have them. `human` is the verdict of
 * the bundle's human report ("ok" by default, so the card lends its set-ups), or "none" for a game
 * verified before the human check existed.
 */
export function fixtureCard(id: string, opts: { withRequest?: boolean; human?: HumanVerdict | "none" } = {}): ReferenceCard {
  const spec = FIXTURES[id]!;
  const req = FIXTURE_REQUESTS[id]!;
  const report = fakeReport(spec);
  const verdict = opts.human ?? "ok";
  const bundle: GameBundle = { spec, assets: fakeAssets(spec, id), balance: report.balance, ...(verdict !== "none" ? { human: fakeHuman(spec, verdict) } : {}) };
  const card = buildReferenceCard({
    bundle, report, repair: { rounds: 1, ladder: { path: "proven", cut: 0, simplified: 1 } },
    ...(opts.withRequest === false ? {} : { axes: req.axes, prompt: req.prompt, mature: req.mature }),
  });
  return { ...card, gameId: id, version: 1, at: 1 };
}

/** A host whose only working part is loadReferences. */
export function referenceHost(load?: () => Promise<ReferenceCard[]>): PipelineHost {
  return {
    env: { OPENAI_API_KEY: undefined },
    cdnBase: "",
    loadLibrary: async () => ({ version: 1, style: "", generatedAt: "", assets: [] }),
    putAsset: async () => "",
    progress: async () => {},
    requestShots: async () => null,
    ...(load ? { loadReferences: load } : {}),
  };
}
