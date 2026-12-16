/**
 * The reference card of a finished game (ReferenceCard in @gen/spec reference.ts).
 *
 * The rule this file exists to keep: no story text. A card holds vocabulary ids, tiers,
 * numbers, library asset ids, axis option ids, keywords of the creator's request, look tags
 * and sprite URLs. Entities appear by role and vocabulary id and by position in the card,
 * never by id (ids are derived from names) and never by name. Look tags are cleaned of
 * anything written like a name. Pure and deterministic: no clock, no randomness; the server
 * sets gameId, version and time when it publishes.
 */
import { BEHAVIOR_ELEMENTS, PALETTE_IDS, findProtectedNames } from "@gen/design";
import {
  ABILITIES, BIOMES, REFERENCE_CARD_VERSION, fleshTables, openTables,
  type Asset, type GameBundle, type GameSpec, type ReferenceArt, type ReferenceBoss, type ReferenceCard, type ReferenceEnemy,
  type ReferenceOpen, type ReferenceRegion, type ReferenceRole, type ReferenceSprite, type ReferenceTaken, type ReferenceWorldArt, type VerifyReport,
} from "@gen/spec";
import { cleanAxes, inferAxes } from "./axes";
import { admissibleTakenName } from "./names";
import { conceptLine, keywordsOf, MAX_KEYWORDS, stem, withoutNames } from "./keywords";

export interface CardInput {
  bundle: GameBundle;
  report?: VerifyReport;
  /** Onboarding axis id to option id (axesRecord(run.axes)); absent: what the spec shows (inferAxes). */
  axes?: Record<string, string>;
  /** The creator's request, for keywords; absent: keywords from the game's own text (textKeywords), else from look tags. */
  prompt?: string;
  /**
   * The card this one replaces (a republish). Its `what` is kept when its keywords came from the
   * creator's request, which a bundle no longer holds; otherwise the new card's own subject is used.
   */
  previous?: ReferenceCard;
  /** Default: spec.meta.mature. */
  mature?: boolean;
  repair?: { rounds: number; ladder?: { path: string; cut: number; simplified: number } };
}

/* ------------------------------------------------------------------ names */

/**
 * The proper names of a spec: everything a model named (title, characters, places, factions,
 * acts, quests, items...). Keywords never contain a word of one; look tags never contain one.
 */
export function specNames(spec: GameSpec): string[] {
  const { vehicles, factions, peds, blocks } = openTables(spec);
  const { jobs, properties, creatures, acts, endings } = fleshTables(spec);
  return [
    spec.meta.title, spec.player.name,
    ...spec.npcs.map((n) => n.name), ...spec.bosses.flatMap((b) => [b.name, b.title]),
    ...spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]),
    ...spec.quests.map((q) => q.title), ...factions.map((f) => f.name),
    ...spec.enemies.map((e) => e.name), ...spec.items.map((i) => i.name), ...spec.weapons.map((w) => w.name),
    ...vehicles.map((v) => v.name), ...peds.map((p) => p.name), ...blocks.map((b) => b.name),
    ...jobs.map((j) => j.name), ...properties.map((p) => p.name), ...creatures.map((c) => c.name),
    ...acts.map((a) => a.title), ...endings.map((e) => e.title), ...spec.objects.map((o) => o.name),
  ].filter((s): s is string => !!s && !!s.trim());
}

/**
 * The names that are proper names in the narrow sense: who and where (title, hero, people,
 * bosses, places, factions). These may never appear in look tags, even where an ordinary word
 * of an enemy's or item's name ("slime") rightly does.
 */
export function properNames(spec: GameSpec): string[] {
  const { factions } = openTables(spec);
  return [
    spec.meta.title, spec.player.name, ...spec.npcs.map((n) => n.name), ...spec.bosses.flatMap((b) => [b.name, b.title]),
    ...spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]), ...factions.map((f) => f.name),
  ].filter((s): s is string => !!s && s.trim().length >= 4);
}

/** Most names kept per list of `taken`: enough for any game the pipeline writes, bounded for a hostile one. */
const TAKEN_PER_LIST = 16;

/**
 * A name as `taken` stores it, or "" when it is not stored at all (code review 2, item 10): the
 * rules of `admissibleTakenName` (letters, digits, spaces, apostrophes and hyphens; at most four
 * words and thirty characters), so a quest title written as an instruction never reaches a card.
 */
export function takenName(s: unknown): string {
  return admissibleTakenName(s);
}

function takenList(xs: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of xs) {
    const n = takenName(x);
    if (n.length < 2 || seen.has(n.toLowerCase())) continue;
    seen.add(n.toLowerCase());
    out.push(n);
    if (out.length >= TAKEN_PER_LIST) break;
  }
  return out;
}

/**
 * The names a later game must not reuse (ReferenceCard.taken, ruling 21): the hero, the title,
 * regions then named landmarks, named NPCs and bosses, quest titles. The one place a card holds names.
 */
export function takenOf(spec: GameSpec): ReferenceTaken {
  return {
    hero: takenName(spec.player.name),
    title: takenName(spec.meta.title),
    places: takenList([...spec.regions.map((r) => r.name), ...spec.regions.flatMap((r) => r.landmarks.map((l) => l.name))]),
    cast: takenList([...spec.npcs.map((n) => n.name), ...spec.bosses.map((b) => b.name)]),
    quests: takenList(spec.quests.map((q) => q.title)),
  };
}

const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

/**
 * Look tags as a card stores them: lowercase, a proper name of the game or a protected name
 * removed wherever it appears whole, every capitalised word removed (look tags are written in
 * lowercase; a capital marks a name), punctuation other than commas and hyphens dropped.
 */
export function cleanLook(tags: string, names: string[]): string {
  let s = norm(tags ?? "");
  for (const n of [...names, ...findProtectedNames(s)].sort((a, b) => b.length - a.length)) {
    const needle = norm(n).trim();
    // Short names ("Nib", "Fen", "Bo") are stripped like long ones; \b keeps "fen" in "fence".
    if (needle.length < 2) continue;
    s = s.replace(new RegExp(`\\b${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}('s)?\\b`, "gi"), " ");
  }
  // A capitalised word that does not start the text or a sentence is written like a name.
  let start = true;
  s = s.split(/(\s+)/).map((tok) => {
    if (!tok.trim()) return tok;
    const word = tok.replace(/^[^A-Za-z0-9]+/, "");
    const named = !start && /^[A-Z]/.test(word);
    start = /[.!?;:]$/.test(tok);
    return named ? " " : tok;
  }).join("");
  return s.toLowerCase().replace(/[^a-z0-9,\- ]+/g, " ").replace(/\s*,\s*/g, ", ").replace(/\s+/g, " ").replace(/^[,\s-]+|[,\s-]+$/g, "").slice(0, 160);
}

/* ------------------------------------------------------------------- art */

interface EntityArt {
  key: string;
  role: ReferenceRole;
  vocab?: string;
  look: string;
}

/** Entity slots in spec order, with the role and vocabulary id the card records instead of the key. */
function entityArt(spec: GameSpec): EntityArt[] {
  const { vehicles, peds } = openTables(spec);
  const { creatures } = fleshTables(spec);
  const out: EntityArt[] = [{ key: "player", role: "player", look: spec.player.look.tags }];
  for (const e of spec.enemies) out.push({ key: `enemy:${e.id}`, role: "enemy", vocab: e.archetype, look: e.look.tags });
  for (const b of spec.bosses) out.push({ key: `boss:${b.id}`, role: "boss", vocab: b.movement, look: b.look.tags });
  for (const n of spec.npcs) out.push({ key: `npc:${n.id}`, role: "npc", look: n.look.tags });
  for (const i of spec.items) out.push({ key: `item:${i.id}`, role: "item", vocab: i.kind, look: i.look.tags });
  for (const w of spec.weapons) out.push({ key: `weapon:${w.id}`, role: "weapon", vocab: w.kind, look: w.look?.tags ?? "" });
  for (const o of spec.objects) if (o.look) out.push({ key: `object:${o.id}`, role: "object", vocab: o.type, look: o.look.tags });
  for (const v of vehicles) out.push({ key: `vehicle:${v.id}`, role: "vehicle", vocab: v.kind, look: v.look.tags });
  for (const p of peds) out.push({ key: `ped:${p.id}`, role: "ped", look: p.look.tags });
  for (const c of creatures) out.push({ key: `creature:${c.id}`, role: "creature", vocab: c.kind, look: c.look.tags });
  return out;
}

/**
 * World slot families whose keys are made of biome, role and vocabulary ids only
 * (@gen/spec slots.ts). `landmark:`, `block:`, `proj:`, `portrait:` and every entity family
 * embed an id and are never recorded.
 */
const WORLD_FAMILIES = new Set(["terrain", "prop", "objtype", "backdrop", "cap", "poi"]);
const SAFE_PART = /^[a-z0-9_]{1,40}$/;

const isGenerated = (id: string) => id.startsWith("gen:");

/** A generated sprite's manifest entry with nothing name-derived left: id, name, desc, tags and roles are rewritten. */
function spriteAsset(a: Asset, n: number, look: string, url: string, vocab: string | undefined): Asset {
  const biomes = new Set(Object.keys(BIOMES));
  return {
    id: `ref:${n}`, kind: a.kind, name: look, tags: look.split(/[^a-z0-9]+/).filter((t) => t.length >= 3).slice(0, 12), desc: look,
    biomes: (a.biomes ?? []).filter((b) => biomes.has(b)), file: url, w: a.w, h: a.h, frames: a.frames, tiles: a.tiles, facing: a.facing,
    hue: a.hue, hueShare: a.hueShare, colors: (a.colors ?? []).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)),
    ...(a.tile ? { tile: a.tile } : {}), ...(a.light ? { light: { r: a.light.r, color: /^#[0-9a-fA-F]{6}$/.test(a.light.color) ? a.light.color : "#ffffff" } } : {}),
    ...(a.solid ? { solid: a.solid } : {}), roles: vocab ? [vocab] : [], ...(a.dirs ? { dirs: a.dirs } : {}),
    source: { model: "generated", sheet: "", batch: "" },
  };
}

function usedArt(spec: GameSpec, assets: GameBundle["assets"], names: string[]): Pick<ReferenceCard["used"], "art" | "world" | "sprites"> {
  const slots = assets?.slots ?? {};
  const art: ReferenceArt[] = [];
  const sprites: ReferenceSprite[] = [];
  const seenArt = new Set<string>();
  const seenSprite = new Set<string>();
  for (const e of entityArt(spec)) {
    const s = slots[e.key];
    if (!s?.asset) continue;
    const look = cleanLook(e.look, names);
    if (isGenerated(s.asset)) {
      const entry = assets.assets?.[s.asset];
      const url = s.url ?? entry?.file ?? "";
      if (!entry || !/^https?:\/\//.test(url) || seenSprite.has(url)) continue;
      seenSprite.add(url);
      sprites.push({ role: e.role, ...(e.vocab ? { vocab: e.vocab } : {}), look, url, asset: spriteAsset(entry, sprites.length, look, url, e.vocab) });
      continue;
    }
    const a: ReferenceArt = { role: e.role, ...(e.vocab ? { vocab: e.vocab } : {}), look, asset: s.asset, ...(s.hue ? { hue: s.hue } : {}) };
    const k = JSON.stringify(a);
    if (seenArt.has(k)) continue;
    seenArt.add(k);
    art.push(a);
  }
  const world: ReferenceWorldArt[] = [];
  for (const key of Object.keys(slots).sort()) {
    const parts = key.split(":");
    if (!WORLD_FAMILIES.has(parts[0]!) || !parts.slice(1).every((p) => SAFE_PART.test(p))) continue;
    const id = slots[key]!.asset;
    if (!id || isGenerated(id)) continue;
    world.push({ slot: key, asset: id });
  }
  return { art, world, sprites };
}

/* ----------------------------------------------------------------- made */

const ELEMENT_IDS = new Set(BEHAVIOR_ELEMENTS.map((e) => e.id));

/** The library gameplay element behind a behaviour id (compiled copies get `_2`, `_3`...), or undefined for a custom one. */
function elementOf(behavior: string): string | undefined {
  if (!behavior) return undefined;
  if (ELEMENT_IDS.has(behavior)) return behavior;
  const base = behavior.replace(/_\d+$/, "");
  return ELEMENT_IDS.has(base) ? base : undefined;
}

/** A bot's boss fights, from the mid-skill playtests: the first won fight, else the first. */
function fightOf(report: VerifyReport | undefined, bossId: string): ReferenceBoss["fight"] {
  const fights = (report?.playtests ?? []).filter((p) => p.skill === "mid").map((p) => p.bossFights?.[bossId]).filter((f): f is NonNullable<typeof f> => !!f);
  const f = fights.find((x) => x.won) ?? fights[0];
  return f ? { seconds: Math.round(f.seconds), hpLostPct: Math.round(f.hpLostPct), attempts: f.attempts } : undefined;
}

const BALANCE_GROUPS = new Set(["enemy", "boss", "weapon", "player"]);

/**
 * Balance multipliers with entity ids replaced by role and position: `<bossId>.hp` becomes
 * `boss:<i>.hp` (i indexes made.bosses), likewise enemies and weapons. Group keys
 * (`enemy.hp`) stay; a key naming anything else is dropped.
 */
function cardBalance(spec: GameSpec, balance: Record<string, number>): Record<string, number> {
  const index = new Map<string, string>();
  spec.bosses.forEach((b, i) => index.set(b.id, `boss:${i}`));
  spec.enemies.forEach((e, i) => index.set(e.id, `enemy:${i}`));
  spec.weapons.forEach((w, i) => index.set(w.id, `weapon:${i}`));
  const out: Record<string, number> = {};
  for (const key of Object.keys(balance).sort()) {
    const v = balance[key]!;
    const dot = key.lastIndexOf(".");
    if (dot <= 0 || typeof v !== "number" || !Number.isFinite(v)) continue;
    const head = key.slice(0, dot);
    const stat = key.slice(dot + 1);
    if (!SAFE_PART.test(stat)) continue;
    const by = BALANCE_GROUPS.has(head) ? head : index.get(head);
    if (by) out[`${by}.${stat}`] = v;
  }
  return out;
}

function made(spec: GameSpec, bundle: GameBundle, report: VerifyReport | undefined, verified: boolean): ReferenceCard["made"] {
  const abilityIds = new Set(Object.keys(ABILITIES));
  const abilities = [
    ...spec.player.abilities,
    ...spec.items.filter((i) => i.kind === "ability").map((i) => i.ref),
    ...spec.regions.flatMap((r) => r.beats.filter((b) => b.beat === "teach").map((b) => b.ref)),
  ].filter((a, i, xs) => abilityIds.has(a) && xs.indexOf(a) === i);
  const balance = { ...(report?.balance ?? {}), ...(bundle.balance ?? {}) };

  const enemies: ReferenceEnemy[] = spec.enemies.map((e) => {
    const el = elementOf(e.behavior);
    return {
      archetype: e.archetype, toughness: e.toughness, speed: e.speed, power: e.power, aggression: e.aggression,
      element: e.element, flying: e.flying, ...(el ? { element_id: el } : {}),
    };
  });
  const bosses: ReferenceBoss[] = spec.bosses.map((b) => {
    const bal: Record<string, number> = {};
    for (const stat of ["hp", "damage"]) if (typeof balance[`${b.id}.${stat}`] === "number") bal[stat] = balance[`${b.id}.${stat}`]!;
    const fight = fightOf(report, b.id);
    return {
      movement: b.movement, toughness: b.toughness, flying: b.flying,
      phases: b.phases.map((p) => ({ untilHpPct: p.untilHpPct, attacks: p.attacks.map((a) => ({ pattern: a.pattern, power: a.power, speed: a.speed, element: a.element })) })),
      ...(Object.keys(bal).length ? { balance: bal } : {}), ...(fight ? { fight } : {}),
    };
  });
  const enemyIndex = new Map(spec.enemies.map((e, i) => [e.id, i]));
  const bossIndex = new Map(spec.bosses.map((b, i) => [b.id, i]));
  const regions: ReferenceRegion[] = spec.regions.map((r) => ({
    layout: r.layout, biome: r.biome, size: r.size, difficulty: r.difficulty, lighting: r.lighting, weather: r.weather,
    beats: r.beats.map((b) => b.beat),
    mix: r.enemies.filter((m) => enemyIndex.has(m.enemy)).map((m) => ({ enemy: enemyIndex.get(m.enemy)!, weight: m.weight })),
    boss: r.boss && bossIndex.has(r.boss) ? bossIndex.get(r.boss)! : -1,
    ...(r.waves ? { waves: { count: r.waves.count, seconds: r.waves.seconds } } : {}),
    ...(r.district ? { district: { style: r.district.style, density: r.district.density, traffic: r.district.traffic, peds: r.district.peds, water: r.district.water, safe: r.district.safe } } : {}),
  }));
  const objectives: string[] = [];
  for (const q of spec.quests) for (const s of q.stages) if (!objectives.includes(s.objective.type)) objectives.push(s.objective.type);

  const systems: string[] = [];
  const on = (id: string, yes: unknown) => void (yes && systems.push(id));
  on("xp", spec.progression.xp);
  on("draft", spec.progression.draft.length);
  on("upgrades", spec.upgrades.length);
  on("currency", spec.progression.currency);
  on("shop", spec.npcs.some((n) => n.shop.length));
  on("waves", spec.regions.some((r) => r.waves));
  on("permadeath", spec.lose.death === "permadeath");
  on("time_limit", spec.lose.timeLimit > 0);
  on("dialogue", spec.dialogues.length);
  on("choices", spec.dialogues.some((d) => d.nodes.some((n) => (n.choices ?? []).length > 1)));
  on("rules", spec.rules.length);
  on("custom_behavior", spec.enemies.some((e) => e.behavior && !elementOf(e.behavior)));
  on("element_behavior", spec.enemies.some((e) => elementOf(e.behavior)));

  return {
    abilities,
    weapons: spec.weapons.map((w) => ({ kind: w.kind, element: w.element, power: w.damage, speed: w.speed })),
    enemies, bosses, regions, objectives, systems, win: spec.win.kind,
    balance: cardBalance(spec, balance),
    ...(spec.open ? { open: openOf(spec, verified) } : {}),
  };
}

function openOf(spec: GameSpec, verified: boolean): ReferenceOpen {
  const o = spec.open!;
  const { vehicles, factions, blocks, recipes } = openTables(spec);
  const { jobs, properties, creatures, companions, acts, endings } = fleshTables(spec);
  const systems: string[] = [];
  const on = (id: string, yes: unknown) => void (yes && systems.push(id));
  on("explore", o.explore);
  on("life", o.life);
  on("companions", companions.length);
  on("needs", o.needs && (o.needs.hunger || o.needs.warmth));
  on("story", o.story);
  on("acts", acts.length);
  on("endings", endings.length);
  on("jobs", jobs.length);
  on("properties", properties.length);
  on("creatures", creatures.length);
  on("vehicles", vehicles.length);
  on("factions", factions.length);
  on("wanted", o.wanted.faction);
  on("arsenal", o.arsenal);
  on("blocks", blocks.length);
  on("crafting", recipes.length);
  on("nights", o.clock.nights);
  const toolTier = new Map(spec.items.filter((i) => i.kind === "tool").map((i) => [i.id, i.n]));
  const stations = new Set(blocks.filter((b) => b.kind === "station").map((b) => b.id));
  return {
    family: o.family,
    ...(spec.meta.camera ? { camera: spec.meta.camera } : {}),
    systems,
    vehicles: vehicles.map((v) => ({ kind: v.kind, speed: v.speed, handling: v.handling, toughness: v.toughness })),
    // Station: the block kind when the recipe needs one, "" otherwise (station block ids are names).
    recipes: recipes.map((r) => ({ tier: toolTier.get(r.item) ?? 0, inputs: r.inputs.length, station: r.station && stations.has(r.station) ? "station" : "" })),
    missions: spec.quests.filter((q) => q.mission).map((q) => ({
      story: q.mission!.kind === "story" || q.mission!.kind === "finale",
      objectives: q.stages.map((s) => s.objective.type),
      fails: [...new Set(q.stages.flatMap((s) => (s.fail ?? []).map((f) => f.kind)))],
      // The spec holds only missions that survived the ladder; which of them it simplified is not passed in (CardInput.repair counts only).
      outcome: verified ? "proven" : "simplified",
    })),
  };
}

/* --------------------------------------------------------------- outcome */

/** The human profile's finding, name-free: verdict, difficulty and minutes only (no region or boss ids, no line). */
function humanOf(human: GameBundle["human"]): ReferenceCard["outcome"]["human"] {
  if (!human || typeof human.verdict !== "string" || !/^[a-z]{1,16}$/.test(human.verdict)) return undefined;
  const difficulty = typeof human.difficulty === "string" && /^[a-z]{1,16}$/.test(human.difficulty) ? human.difficulty : "";
  const minutes = typeof human.minutes === "number" && Number.isFinite(human.minutes) ? Math.round(human.minutes * 10) / 10 : undefined;
  return { verdict: human.verdict, difficulty, ...(minutes !== undefined ? { minutes } : {}) };
}

function outcomeOf(report: VerifyReport | undefined, repair: CardInput["repair"], human?: GameBundle["human"]): ReferenceCard["outcome"] {
  const tests = report?.playtests ?? [];
  const verified = !!report?.ok && tests.some((p) => p.outcome === "won");
  const counts = new Map<string, number>();
  for (const i of report?.issues ?? []) if (i.severity === "warn" && !i.fixed && /^[a-z0-9_.]+$/.test(i.code)) counts.set(i.code, (counts.get(i.code) ?? 0) + 1);
  const openCodes = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([c]) => c).slice(0, 12);
  const h = humanOf(human);
  const mid = tests.filter((p) => p.skill === "mid").sort((a, b) =>
    Number(b.outcome === "won") - Number(a.outcome === "won") || a.deaths - b.deaths || a.seconds - b.seconds || a.seed - b.seed)[0];
  return {
    verified,
    repairRounds: repair?.rounds ?? 0,
    ...(repair?.ladder ? { ladder: { path: /^[a-z0-9_-]{1,40}$/.test(repair.ladder.path) ? repair.ladder.path : "other", cut: repair.ladder.cut, simplified: repair.ladder.simplified } } : {}),
    openCodes,
    ...(mid ? { playtest: { seconds: Math.round(mid.seconds), deaths: mid.deaths, skill: mid.skill } } : {}),
    ...(h ? { human: h } : {}),
  };
}

/* ------------------------------------------------------------------ card */

/** Keywords for a game with no stored request: the tone axis, biomes and the look tags of hero, bosses and enemies. */
function fallbackKeywords(spec: GameSpec, axes: Record<string, string>, names: string[]): string[] {
  const words: string[] = [];
  if (axes.tone) words.push(...axes.tone.split("_"));
  for (const r of spec.regions) words.push(...r.biome.split("_"));
  for (const t of [spec.player.look.tags, ...spec.bosses.map((b) => b.look.tags), ...spec.enemies.map((e) => e.look.tags)]) words.push(cleanLook(t, names));
  return keywordsOf(words.join(" , ").toLowerCase());
}

/**
 * Words a game's own text uses for what the player does and how it ends, whatever the game is about. They are
 * left out of a subject taken from that text (stemmed as keywords.ts stems). A creator's request keeps them:
 * there they were chosen by a person to say what the game is.
 */
const PLAY_WORDS: ReadonlySet<string> = new Set([
  "take", "took", "steal", "stolen", "shoot", "shot", "fight", "beat", "defeat", "win", "won", "lose", "lost", "use", "get", "got", "find", "found",
  "reach", "collect", "gather", "bring", "carry", "go", "run", "walk", "jump", "dodge", "survive", "escape", "kill", "hit", "attack", "attacks",
  "play", "player", "game", "level", "world", "enemy", "enemie", "boss", "bosse", "mission", "quest", "goal", "start", "end", "finish", "open",
  "make", "made", "need", "want", "help", "keep", "kept", "come", "came", "back", "away", "past", "first", "last", "final", "new", "old",
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "every", "never", "always", "before", "after", "then", "still",
  "yourself", "itself", "nobody", "anywhere", "time", "way", "left", "right", "break", "cover", "face", "buy", "hold", "push", "pull", "move", "moving",
]);

/** Fewer content words than this in a game's own text and the subject is taken from look tags instead. */
export const MIN_TEXT_KEYWORDS = 4;

/**
 * Keywords for a game with no stored request, from what the game says it is about: the brief's
 * fantasy line, the tagline, the synopsis and the brief's twist, in that order. The models wrote
 * these from the request, so they carry its subject in other words. Names are removed by the caller.
 */
function textSource(spec: GameSpec): string {
  const brief = (spec as { brief?: { fantasy?: unknown; twist?: unknown } }).brief;
  const parts = [brief?.fantasy, spec.meta.tagline, spec.meta.synopsis, brief?.twist];
  return parts.filter((p): p is string => typeof p === "string" && !!p.trim()).join(". ");
}

/** Whether a card written before `what.subject` existed took its keywords from look tags (the old bundle-only form). */
function lookDerived(what: ReferenceCard["what"], spec: GameSpec, names: string[], allNames: string[]): boolean {
  const legacy = new Set(withoutNames(fallbackKeywords(spec, what.axes, names), allNames).slice(0, MAX_KEYWORDS));
  if (!what.keywords.length) return true;
  return what.keywords.filter((k) => legacy.has(k)).length / what.keywords.length >= 0.8;
}

/** The game's reference card: gameId "", version 0, at 0 and no embedding (withEmbedding adds one). */
export function buildReferenceCard(input: CardInput): ReferenceCard {
  const { bundle, report } = input;
  const spec = bundle.spec;
  const names = properNames(spec);
  const allNames = specNames(spec);
  const axes = input.axes ? cleanAxes(input.axes) : inferAxes(spec);
  const kind = spec.open ? "open" : "regional";
  const family = spec.open?.family ?? "";
  // The subject: the request when the builder has it; else the game's own text; else (too few words) its look.
  // More words are read from the text than are kept: names are removed after, and a place name takes its words with it.
  // And what every game's text says (you steal, shoot, win, lose, reach, collect...) is no subject: two different
  // games' synopses share those words, and on the fifteen published games a western and a harbour crime game
  // passed the subject gate on "steal", "shoot", "take" and "lose" alone (measured 2026-12-16).
  const fromText = input.prompt ? [] : withoutNames(keywordsOf(textSource(spec), MAX_KEYWORDS * 6), allNames).filter((k) => !PLAY_WORDS.has(stem(k))).slice(0, MAX_KEYWORDS);
  const subject: NonNullable<ReferenceCard["what"]["subject"]> = input.prompt ? "request" : fromText.length >= MIN_TEXT_KEYWORDS ? "text" : "look";
  const keywords = subject === "request" ? withoutNames(keywordsOf(input.prompt!), allNames).slice(0, MAX_KEYWORDS) : subject === "text" ? fromText : withoutNames(fallbackKeywords(spec, axes, names), allNames).slice(0, MAX_KEYWORDS);
  // A republish: the card it replaces knew the request, this builder does not. Keep what that card says the game is.
  const prev = input.previous?.what;
  const keepPrevious = !!prev && !input.prompt && (prev.subject === "request" || (prev.subject === undefined && !lookDerived(prev, spec, names, allNames)));
  const outcome = outcomeOf(report, input.repair, bundle.human);
  const used = usedArt(spec, bundle.assets, names);
  const look = spec.look;
  return {
    v: REFERENCE_CARD_VERSION,
    gameId: "",
    version: 0,
    at: 0,
    mature: input.mature ?? !!spec.meta.mature,
    taken: takenOf(spec),
    what: keepPrevious
      ? { ...prev!, subject: "request" }
      : {
          kind, view: spec.meta.view, render: spec.meta.render ?? "2d", family, axes, keywords, subject,
          concept: conceptLine({ kind, view: spec.meta.view, family, axes, keywords }),
        },
    used: {
      ...used,
      look: {
        treatment: look.treatment, uiTheme: look.uiTheme, sfxKit: look.sfxKit, health: look.health,
        musicTitle: look.music.title, musicExplore: look.music.explore, musicCombat: look.music.combat, musicBoss: look.music.boss,
      },
      palettes: [...new Set(spec.regions.map((r) => r.palette))].filter((p) => PALETTE_IDS.includes(p)),
    },
    made: made(spec, bundle, report, outcome.verified),
    outcome,
  };
}

/**
 * Every string in a card with its path (`used.art[2].look`), for the no-story-text tests.
 * `taken` (the game's own names, kept only to be avoided) is left out unless `withTaken`.
 */
export function cardStrings(card: ReferenceCard, opts: { withTaken?: boolean } = {}): { path: string; value: string }[] {
  const out: { path: string; value: string }[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === "string") out.push({ path, value: v });
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      // Object keys can carry text too (balance, axes, frames): report them as strings of their own.
      out.push({ path: `${path}.{key}`, value: k });
      walk(x, path ? `${path}.${k}` : k);
    }
  };
  const { taken: _taken, ...rest } = card;
  walk(opts.withTaken ? card : rest, "");
  return out;
}
