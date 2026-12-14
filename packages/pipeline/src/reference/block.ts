/**
 * "Proven in similar games": the combinations a ReferencePack offers a writing stage
 * (docs/feedback/streams/f-gallery.md, "Where references enter").
 *
 * The block goes in a request's `context` part, only when there is something to offer, so a
 * run without a pack sends the same bytes as before references existed (identity.test.ts).
 *
 * What it may print, and nothing else: vocabulary ids (each checked against its table in
 * @gen/spec, so a value that is not an id is dropped, never printed), tiers, the authoring
 * fields' own small numbers (`untilHpPct`, region difficulty, mix weights, wave count) and
 * the fixed sentences below. Look tags, asset ids and URLs are for asset matching and never
 * reach a writing prompt; balance multipliers and seconds never reach any prompt
 * (CLAUDE.md, "Tiers, not numbers").
 */
import {
  BEATS, BIOMES, BOSS_MOVEMENT, BOSS_PATTERNS, DISTRICT_STYLES, ELEMENTS, ENEMY_ARCHETYPES, LAYOUTS, MISSION_FAILS, OBJECTIVES,
  VEHICLE_KINDS, ids, type ReferencePack,
} from "@gen/spec";

export type ReferenceStage = "skeleton" | "encounters" | "open";

/** Longest block per stage, in characters. Entries that do not fit are left out, whole. */
export const REFERENCE_BLOCK_CAP = 1200;

/** Most entries per section, so one long section does not crowd out the others. */
const PER_SECTION = 4;

export const REFERENCE_HEADER = `# Proven in similar games
Optional starting points: these set-ups were verified by playtests in other games made with this engine. The creator's request and choices always win over them. Use one only where it fits this game, and ignore the rest. Every name, character, place, line of dialogue and story beat must be new.`;

/** Section titles, one per kind of entry. Exported for the allow-list test. */
export const SECTION_TITLES = {
  enemies: "Enemies (archetype, toughness/speed/power/aggression tiers, element):",
  bosses: "Bosses (movement, toughness tier):",
  regions: "Region pacing (layout, biome, size, difficulty, beats in order):",
  mixes: "Enemy mixes by region (layout, biome: archetype weight; waves):",
  phases: "Boss phase sets (movement: each phase until untilHpPct, attack pattern power/speed tiers):",
  districts: "Districts (style, density tier, traffic, peds, water, safe):",
  vehicles: "Vehicles (kind, speed/handling/toughness tiers):",
  recipes: "Recipe ladder (tool tier, inputs, station or anywhere):",
  missions: "Mission objective sequences proven as written (kind: objective types in order; fail):",
} as const;

/** Words the entries use besides ids and numbers. */
export const ENTRY_WORDS = ["flying", "until", "waves", "tier", "inputs", "station", "anywhere", "safe", "story", "side", "fail", "none", "river", "lake", "coast"] as const;

const has = (table: Record<string, unknown>) => {
  const set = new Set(ids(table));
  return (x: unknown): x is string => typeof x === "string" && set.has(x);
};
const isArchetype = has(ENEMY_ARCHETYPES);
const isElement = has(ELEMENTS);
const isMovement = has(BOSS_MOVEMENT);
const isPattern = has(BOSS_PATTERNS);
const isLayout = has(LAYOUTS);
const isBiome = has(BIOMES);
const isBeat = has(BEATS);
const isStyle = has(DISTRICT_STYLES);
const isVehicle = has(VEHICLE_KINDS);
const isObjective = has(OBJECTIVES);
const isFail = has(MISSION_FAILS);
const WATER = new Set(["none", "river", "lake", "coast"]);
const SIZES = new Set(["S", "M", "L"]);

/** An integer in [lo, hi], or undefined for anything else. */
const int = (n: unknown, lo: number, hi: number): number | undefined =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : undefined;
const tier = (n: unknown) => int(n, 1, 5);
const tiers = (...xs: unknown[]) => {
  const t = xs.map(tier);
  return t.every((x) => x !== undefined) ? t.join("/") : undefined;
};
/** A mix weight with at most one decimal (an authoring field: relative frequency). */
const weight = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? String(Math.round(Math.min(5, n) * 10) / 10) : undefined);

type Section = { title: string; lines: string[] };

function uniq(lines: (string | undefined)[]): string[] {
  return [...new Set(lines.filter((l): l is string => !!l))].slice(0, PER_SECTION);
}

function enemyLine(e: ReferencePack["enemies"][number]): string | undefined {
  if (!isArchetype(e.archetype)) return undefined;
  const t = tiers(e.toughness, e.speed, e.power, e.aggression);
  if (!t) return undefined;
  return [e.archetype, t, isElement(e.element) && e.element !== "none" ? e.element : "", e.flying ? "flying" : ""].filter(Boolean).join(" ");
}

function skeletonSections(pack: ReferencePack): Section[] {
  const bosses = uniq(pack.bosses.map((b) => (isMovement(b.movement) && tier(b.toughness) ? [b.movement, tier(b.toughness), b.flying ? "flying" : ""].filter(Boolean).join(" ") : undefined)));
  const regions = uniq(pack.regions.map((r) => {
    if (!isLayout(r.layout) || !isBiome(r.biome)) return undefined;
    // Pacing is the beats in order: a region without any (an open-world district) has none to offer.
    const beats = r.beats.filter(isBeat);
    if (!beats.length) return undefined;
    const head = [r.layout, r.biome, SIZES.has(r.size) ? r.size : "", int(r.difficulty, 1, 10) ?? ""].filter((x) => x !== "").join(" ");
    return `${head}: ${beats.join(", ")}`;
  }));
  return [
    { title: SECTION_TITLES.enemies, lines: uniq(pack.enemies.map(enemyLine)) },
    { title: SECTION_TITLES.bosses, lines: bosses },
    { title: SECTION_TITLES.regions, lines: regions },
  ];
}

function encounterSections(pack: ReferencePack): Section[] {
  const mixes = uniq(pack.regions.map((r) => {
    if (!isLayout(r.layout) || !isBiome(r.biome)) return undefined;
    // The card's mix points into its own enemies; the pack keeps them as proven enemies of the same source.
    const own = pack.enemies.filter((e) => e.from === r.from);
    const parts = r.mix.map((m) => {
      const e = own[m.enemy];
      const w = weight(m.weight);
      return e && isArchetype(e.archetype) && w ? `${e.archetype} ${w}` : undefined;
    }).filter(Boolean);
    if (!parts.length) return undefined;
    const waves = int(r.waves?.count, 1, 20);
    return `${r.layout}, ${r.biome}: ${parts.join(", ")}${waves ? `; waves ${waves}` : ""}`;
  }));
  const phases = uniq(pack.bosses.map((b) => {
    if (!isMovement(b.movement)) return undefined;
    const ps = b.phases.map((p) => {
      const until = int(p.untilHpPct, 0, 100);
      const attacks = p.attacks.map((a) => (isPattern(a.pattern) && tiers(a.power, a.speed) ? `${a.pattern} ${tiers(a.power, a.speed)}${isElement(a.element) && a.element !== "none" ? ` ${a.element}` : ""}` : undefined)).filter(Boolean);
      return until !== undefined && attacks.length ? `until ${until}: ${attacks.join(", ")}` : undefined;
    });
    if (!ps.length || ps.some((p) => !p)) return undefined;
    return `${b.movement}: ${ps.join("; ")}`;
  }));
  return [
    { title: SECTION_TITLES.mixes, lines: mixes },
    { title: SECTION_TITLES.phases, lines: phases },
  ];
}

function openSections(pack: ReferencePack): Section[] {
  const open = pack.open;
  if (!open) return [];
  const districts = uniq(pack.regions.map((r) => {
    const d = r.district;
    if (!d || !isStyle(d.style)) return undefined;
    const n = [tier(d.density), int(d.traffic, 0, 5), int(d.peds, 0, 5)];
    if (n.some((x) => x === undefined)) return undefined;
    return [d.style, ...n, WATER.has(d.water) ? d.water : "", d.safe ? "safe" : ""].filter((x) => x !== "").join(" ");
  }));
  const vehicles = uniq(open.vehicles.map((v) => (isVehicle(v.kind) && tiers(v.speed, v.handling, v.toughness) ? `${v.kind} ${tiers(v.speed, v.handling, v.toughness)}` : undefined)));
  // The ladder's shape in order: one line, so it reads as a ladder rather than as separate recipes.
  const steps = open.recipes.map((r) => {
    const t = int(r.tier, 0, 5);
    const n = int(r.inputs, 1, 12);
    return t === undefined || n === undefined ? undefined : `tier ${t} ${n} inputs ${r.station ? "station" : "anywhere"}`;
  }).filter((x): x is string => !!x);
  const recipes = steps.length ? [steps.slice(0, 8).join("; ")] : [];
  const missions = uniq(open.missions.filter((m) => m.outcome === "proven").map((m) => {
    const objectives = m.objectives.filter(isObjective);
    if (!objectives.length || objectives.length !== m.objectives.length) return undefined;
    const fails = m.fails.filter(isFail);
    return `${m.story ? "story" : "side"}: ${objectives.join(", ")}${fails.length ? `; fail ${fails.join(", ")}` : ""}`;
  }));
  return [
    { title: SECTION_TITLES.districts, lines: districts },
    { title: SECTION_TITLES.vehicles, lines: vehicles },
    { title: SECTION_TITLES.recipes, lines: recipes },
    { title: SECTION_TITLES.missions, lines: missions },
  ];
}

/** The block and how many combination entries it offers. */
export function referenceBlockParts(pack: ReferencePack | null | undefined, stage: ReferenceStage): { text: string; entries: number } {
  if (!pack) return { text: "", entries: 0 };
  const sections = stage === "skeleton" ? skeletonSections(pack) : stage === "encounters" ? encounterSections(pack) : openSections(pack);
  const out: string[] = [];
  let length = REFERENCE_HEADER.length;
  let entries = 0;
  for (const s of sections) {
    const kept: string[] = [];
    let extra = s.title.length + 2;
    for (const l of s.lines) {
      const add = l.length + 3;
      if (length + extra + add > REFERENCE_BLOCK_CAP) break;
      kept.push(`- ${l}`);
      extra += add;
    }
    if (!kept.length) continue;
    out.push(`${s.title}\n${kept.join("\n")}`);
    length += extra;
    entries += kept.length;
  }
  if (!entries) return { text: "", entries: 0 };
  return { text: `${REFERENCE_HEADER}\n\n${out.join("\n\n")}`, entries };
}

/** The "Proven in similar games" block for a stage, or "" when the pack offers nothing for it. */
export function referenceBlock(pack: ReferencePack | null | undefined, stage: ReferenceStage): string {
  return referenceBlockParts(pack, stage).text;
}

/** Combination entries the blocks of these stages offer, for the reuse note. */
export function offeredCombinations(pack: ReferencePack | null | undefined, stages: readonly ReferenceStage[]): number {
  return stages.reduce((n, s) => n + referenceBlockParts(pack, s).entries, 0);
}

/** A request's context with the block after it; the context unchanged (not even a blank line) when the block is empty. */
export function withReferenceBlock(context: string | undefined, block: string): string | undefined {
  if (!block) return context;
  return context ? `${context}\n\n${block}` : block;
}
