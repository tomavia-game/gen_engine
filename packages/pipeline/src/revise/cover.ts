/**
 * The change list is complete (round ruling on revisions, study 2026-12-14-b issues #204 to #206): every
 * path that differs between the stored and the published spec, and every boss or enemy multiplier of the
 * bundle's balance that moved, is covered by a line of the change list. diff.ts writes the lines it knows;
 * what none of them covers gets one generic line here that names the thing and what moved ("The Brass
 * Owl: damage higher.", "Gear Works: 1 hazard and 1 platform added."), so a change can never be silent.
 * Numbers are said as a direction, never as figures.
 *
 * Coverage is decided per thing, not per leaf: the differing paths are grouped by what they belong to (a
 * boss, an enemy, a place, an item, a quest, a character, the hero, the world, the game itself) and by the
 * kind of change, and a group is covered when a line names the thing and says that kind of change (a
 * balance change also in the same direction). Art and bookkeeping paths (confine.ts `areasOfPath` "any")
 * are never reported. Deterministic: built from the two specs and balances only.
 */
import { DIALS } from "./dials";
import { bossInSentence, personInSentence, placeInSentence, type GameSpec } from "@gen/spec";
import { areasOfPath, diffById, type DiffEntry } from "./confine";

type Rec = Record<string, unknown>;
type Dir = "up" | "down" | "mixed";
export type Balance = Record<string, number>;

export interface CoverOptions {
  /** The stored bundle's balance (multipliers the creator feels though they are not in the spec). */
  balanceBefore?: Balance;
  /** The balance that ships with the revised game. */
  balanceAfter?: Balance;
}

/** What one differing path is, for the change list. */
export interface Change {
  path: string;
  /** The thing it belongs to: `bosses:owl`, `regions:gear_works`, `game`, `hero`, `world`. */
  thing: string;
  /** The kind of change; balance kinds are `balance:<aspect>`. */
  kind: string;
  dir?: Dir;
  /** For objects added or removed: their types. */
  types?: string[];
  /** Ids of things the revision added or removed that this path refers to (a way to a new place). */
  refs?: string[];
  /** For a `field:` kind, the path's field names under the thing (`["beats", "kind"]`): said in a creator's words (FIELD_WORDS). */
  field?: string[];
}

const isObj = (x: unknown): x is Rec => !!x && typeof x === "object" && !Array.isArray(x);
const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const low = (s: string) => s.toLowerCase().replace(/[“”"]/g, "").replace(/\s+/g, " ");
const bare = (s: string) => low(s.trim()).replace(/^the\s+/, "");

/** Tables addressed by id whose entries are things a creator knows by name. */
const NAMED = new Set(["bosses", "enemies", "regions", "items", "weapons", "upgrades", "npcs", "quests", "vehicles", "factions", "creatures", "jobs", "properties", "blocks", "peds"]);
const HAZARDS = new Set(["spikes", "saw", "flame_jet", "crusher", "laser_gate"]);
const PLATFORMS = new Set(["moving_platform", "falling_platform", "bounce_pad", "ladder"]);

const table = (spec: GameSpec, t: string): Rec[] => {
  const v = (spec as unknown as Rec)[t];
  return Array.isArray(v) ? (v as Rec[]) : [];
};
const entry = (spec: GameSpec, t: string, id: string) => table(spec, t).find((x) => x.id === id);
const nameOfEntry = (x: Rec | undefined) => (x ? (typeof x.name === "string" && x.name.trim() ? x.name : typeof x.title === "string" ? x.title : "") : "");

/** Balance keys of one thing: `<id>.hp` and `<id>.damage`, already carrying any revision bias. `bias.` keys are bookkeeping. */
const BAL_KEY = /^([^.]+)\.(hp|damage)$/;

function sign(before: unknown, after: unknown): Dir | undefined {
  return typeof before === "number" && typeof after === "number" ? (after > before ? "up" : after < before ? "down" : undefined) : undefined;
}

/** Ids of every entry the revision added or removed, by table. */
function addedOrRemoved(before: GameSpec, after: GameSpec): Map<string, string> {
  const out = new Map<string, string>();
  for (const t of [...NAMED, "objects"]) {
    const a = new Set(table(before, t).map((x) => x.id as string));
    const b = new Set(table(after, t).map((x) => x.id as string));
    for (const id of a) if (!b.has(id)) out.set(id, `${t}:${id}`);
    for (const id of b) if (!a.has(id)) out.set(id, `${t}:${id}`);
  }
  return out;
}

const strings = (x: unknown, out: string[] = []): string[] => {
  if (typeof x === "string") out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => strings(y, out));
  else if (isObj(x)) Object.values(x).forEach((y) => strings(y, out));
  return out;
};

/** The aspect of a boss's or enemy's tier field. */
function tierAspect(rest: string): string | undefined {
  if (/^\.power$|\.attacks\[\d+\]\.power$/.test(rest)) return "attacks";
  if (/^\.toughness$/.test(rest)) return "toughness";
  if (/^\.speed$|\.attacks\[\d+\]\.speed$/.test(rest)) return "speed";
  if (/^\.aggression$/.test(rest)) return "aggression";
  return undefined;
}

/** What one differing path belongs to and what kind of change it is; null for art and bookkeeping. */
export function classify(d: DiffEntry, before: GameSpec, after: GameSpec, gone: Map<string, string>): Change | null {
  if (areasOfPath(d.path) === "any") return null;
  const refs = [...new Set(strings(d.before).concat(strings(d.after)).filter((s) => gone.has(s)).map((s) => gone.get(s)!))];
  const base = (thing: string, kind: string, extra: Partial<Change> = {}): Change => ({ path: d.path, thing, kind, ...(refs.length ? { refs } : {}), ...extra });
  const dir = sign(d.before, d.after);
  const m = /^([A-Za-z]+)\{([^}]+)\}(.*)$/.exec(d.path);
  const isText = typeof d.before === "string" || typeof d.after === "string";
  if (m) {
    const [, t, id, rest] = m as unknown as [string, string, string, string];
    if (t === "objects") {
      const o = (entry(after, t, id) ?? entry(before, t, id)) as Rec | undefined;
      const where = `regions:${String(o?.region ?? "")}`;
      if (!rest) return base(where, d.before === undefined ? "objects-added" : "objects-removed", { types: [String(o?.type ?? "")] });
      if (rest === ".text" || rest === ".name") return base(where, "text");
      return base(where, "objects-changed");
    }
    if (t === "rules") return base(`rules:${id}`, !rest ? (d.before === undefined ? "added" : "removed") : "rule");
    if (t === "behaviors") {
      // A behaviour is what an enemy or boss does: the creator knows it by them.
      const who = [...after.enemies, ...after.bosses].find((x) => (x as unknown as Rec).behavior === id) ?? [...before.enemies, ...before.bosses].find((x) => (x as unknown as Rec).behavior === id);
      return base(who ? `${after.bosses.some((b) => b.id === who.id) || before.bosses.some((b) => b.id === who.id) ? "bosses" : "enemies"}:${who.id}` : `behaviors:${id}`, "behaviour");
    }
    if (t === "dialogues") {
      const n = table(after, "npcs").find((x) => x.dialogue === id) ?? table(before, "npcs").find((x) => x.dialogue === id);
      return base(n ? `npcs:${n.id}` : "game", "speech");
    }
    const thing = NAMED.has(t) ? `${t}:${id}` : "game";
    if (!rest) return base(thing, d.before === undefined ? "added" : "removed");
    if (/^\.(name|title)$/.test(rest)) return base(thing, "renamed");
    if (/\.look(\.|$)|\.palette$|\.lookTags$|\.tags$/.test(rest)) return base(thing, "look");
    if (t === "bosses" || t === "enemies") {
      const a = tierAspect(rest);
      if (a) return base(thing, `balance:${a}`, dir ? { dir } : { dir: "mixed" });
      if (/^\.phases(\[\d+\])?$/.test(rest) || /\.attacks$/.test(rest)) return base(thing, "balance:fight", { dir: "mixed" });
    }
    if (t === "npcs" && /^\.barks/.test(rest)) return base(thing, "speech");
    if (t === "npcs" && /^\.shop/.test(rest)) return base(thing, "shop");
    if (t === "quests" && /^\.stages\[\d+\]\.timer$/.test(rest)) return base(thing, "timer", { dir: sign(d.before ?? 0, d.after ?? 0) ?? "mixed" });
    if (t === "quests" && /^\.stages/.test(rest)) return base(thing, "steps");
    if (t === "quests" && /^\.mission\.reward$/.test(rest)) return base(thing, "reward", dir ? { dir } : {});
    if (t === "regions") {
      if (/^\.connections/.test(rest)) return base(thing, "ways");
      if (/^\.waves\.count$/.test(rest)) return base(thing, "wave-count", dir ? { dir } : { dir: "mixed" });
      if (/^\.waves/.test(rest)) return base(thing, "waves");
      if (/^\.enemies/.test(rest)) return base(thing, "enemies");
      if (/^\.landmarks/.test(rest)) return base(thing, "landmarks");
      if (/^\.(biome|layout)$/.test(rest)) return base(thing, "layout");
      if (/^\.difficulty$/.test(rest)) return base(thing, "balance:difficulty", dir ? { dir } : { dir: "mixed" });
      if (/^\.boss$/.test(rest)) return base(thing, "boss");
    }
    if (isText && areasOfPath(d.path) !== "any" && (areasOfPath(d.path) as string[]).includes("text")) return base(thing, "text");
    return base(thing, `field:${field(rest)}`, { ...(dir ? { dir } : {}), field: fieldParts(rest) });
  }
  // Paths outside the tables.
  const head = d.path.split(/[.[]/)[0]!;
  const thing = head === "player" ? "hero" : head === "open" ? "world" : "game";
  if (d.path === "meta.title") return base("game", "title");
  if (d.path === "text.goal") return base("game", "goal");
  if (d.path === "meta.tagline") return base("game", "tagline");
  if (/^win\.(kind|ref|n)$/.test(d.path)) return base("game", "win");
  if (d.path === "meta.difficulty") return base("game", "balance:difficulty", { dir: ({ relaxed: 0, standard: 1, tough: 2 } as Rec)[String(d.after)]! > ({ relaxed: 0, standard: 1, tough: 2 } as Rec)[String(d.before)]! ? "up" : "down" });
  if (d.path === "lose.timeLimit") return base("game", "time-limit", { dir: sign(d.before, d.after) ?? "mixed" });
  if (/^lose\./.test(d.path) && !/\.text$/.test(d.path)) return base("game", "lose", dir ? { dir } : {});
  if (head === "player" && /\.look/.test(d.path)) return base(thing, "look");
  if (isText && (areasOfPath(d.path) as string[]).includes("text")) return base(thing, "text");
  if (/\.look(\.|$)|^look\./.test(d.path)) return base(thing, "look");
  const rest = d.path.replace(/^[a-z]+\.?/i, "") || head;
  return base(thing, `field:${field(rest)}`, { ...(dir ? { dir } : {}), field: fieldParts(rest) });
}

/** The field names of a path under its thing, without indexes and ids: `.beats[3].kind` -> ["beats", "kind"]. */
function fieldParts(rest: string): string[] {
  return rest.replace(/\[\d+\]|\{[^}]+\}/g, "").split(".").filter(Boolean);
}

/** A field path in words: `.mission.reward` -> "reward", `.waves.count` -> "waves count". */
function field(rest: string): string {
  const parts = rest.replace(/\[\d+\]|\{[^}]+\}/g, "").split(".").filter(Boolean);
  const last = parts.slice(-2).join(" ");
  const words: Record<string, string> = { n: "amount", hp: "health", ref: "what it gives" };
  return (words[last] ?? (last || "settings")).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
}

/** The balance multipliers that moved, per boss or enemy; a missing key is 1 (the sim's default). */
export function balanceChanges(before: GameSpec, after: GameSpec, o: CoverOptions): Change[] {
  const a = o.balanceBefore ?? {};
  const b = o.balanceAfter ?? {};
  const out: Change[] = [];
  const keys = new Set([...Object.keys(a), ...Object.keys(b)].filter((k) => !k.startsWith("bias.") && BAL_KEY.test(k)));
  for (const k of [...keys].sort()) {
    const [, id, stat] = BAL_KEY.exec(k)!;
    const dir = sign(a[k] ?? 1, b[k] ?? 1);
    if (!dir) continue;
    const t = [...entry(after, "bosses", id!) ?? entry(before, "bosses", id!) ? ["bosses"] : [], ...(entry(after, "enemies", id!) ?? entry(before, "enemies", id!) ? ["enemies"] : [])][0];
    out.push({ path: `balance.${k}`, thing: t ? `${t}:${id}` : "game", kind: stat === "hp" ? "balance:health" : "balance:damage", dir });
  }
  return out;
}

/** Every change a creator could notice, art and bookkeeping left out. */
export function changesOf(before: GameSpec, after: GameSpec, o: CoverOptions = {}): Change[] {
  const gone = addedOrRemoved(before, after);
  const out: Change[] = [];
  for (const d of diffById(before, after)) {
    const c = classify(d, before, after, gone);
    if (c) out.push(c);
  }
  return [...out, ...balanceChanges(before, after, o)];
}

/** A rule in plain words, from what fires it: "after wave 9", "when the Brass Owl is beaten". */
function ruleWhen(spec: GameSpec, r: GameSpec["rules"][number]): string {
  const name = (id: string) => nameOfEntry([...spec.bosses, ...spec.enemies, ...spec.regions, ...spec.items, ...spec.quests].find((x) => x.id === id) as unknown as Rec) || id.replace(/_/g, " ");
  switch (r.on) {
    case "wave_cleared": return r.n ? `after wave ${r.n}` : "after each wave";
    case "game_start": return "when play begins";
    case "enter_region": return `when you enter ${placeInSentence(name(r.ref))}`;
    case "boss_phase": return `when ${bossInSentence(name(r.ref))} reaches a new phase`;
    case "boss_defeated": return `when ${bossInSentence(name(r.ref))} is beaten`;
    case "enemy_defeated": return r.ref ? `when ${bossInSentence(name(r.ref))} is beaten` : "when an enemy is beaten";
    case "item_collected": return `when you pick up ${bossInSentence(name(r.ref))}`;
    case "quest_done": return `when "${name(r.ref)}" is done`;
    case "player_died": return "when you die";
    default: return `on ${r.on.replace(/_/g, " ")}`;
  }
}

/** A rule's words: the texts it shows (banners, toasts) and the plain "after wave 9". */
function ruleNames(spec: GameSpec, id: string): string[] {
  const r = spec.rules.find((x) => x.id === id);
  return r ? [...r.do.map((a) => a.text).filter((t) => t.trim().length >= 6), ruleWhen(spec, r)] : [];
}

/** Names a line may call a thing by (before and after, without "the"). */
function namesOf(before: GameSpec, after: GameSpec, thing: string): string[] {
  if (thing === "game") return [after.meta.title, before.meta.title, "the game", "whole game"];
  if (thing.startsWith("rules:")) return [...ruleNames(after, thing.slice(6)), ...ruleNames(before, thing.slice(6))];
  if (thing.startsWith("behaviors:")) return [];
  if (thing === "hero") return [after.player.name, before.player.name, "you "];
  if (thing === "world") return ["the world", "the map"];
  const [t, id] = thing.split(":") as [string, string];
  return [nameOfEntry(entry(after, t, id)), nameOfEntry(entry(before, t, id))].filter((n) => n.trim().length >= 3);
}

/** How a thing is named at the head of a generic line. */
function sayThing(before: GameSpec, after: GameSpec, thing: string): string {
  if (thing === "game") return "The game";
  if (thing === "hero") return "Your hero";
  if (thing === "world") return "The world";
  if (thing.startsWith("behaviors:")) return "An enemy's behaviour";
  if (thing.startsWith("rules:")) {
    const id = thing.slice(6);
    const r = after.rules.find((x) => x.id === id) ?? before.rules.find((x) => x.id === id);
    return r ? `A rule that fires ${ruleWhen(after.rules.includes(r) ? after : before, r)}` : "A rule";
  }
  const [t, id] = thing.split(":") as [string, string];
  const n = namesOf(before, after, thing)[0] ?? id.replace(/_/g, " ");
  if (t === "regions" || t === "properties") return cap(placeInSentence(n));
  if (t === "npcs" || t === "peds") return cap(personInSentence(n));
  if (t === "quests") return `"${n}"`;
  return cap(bossInSentence(n, { person: after.npcs.some((x) => x.name.trim() === n.trim()) }));
}

const UP = /\b(harder|stronger|tougher|faster|more|higher)\b/;
const DOWN = /\b(easier|weaker|slower|less|lower|fewer|softer)\b/;
/** Words that say each kind of change. */
const WORDS: Record<string, RegExp> = {
  text: /rewr|says|line|text|word|reads/,
  speech: /says|talk|line|rewr|speech/,
  renamed: /called|renam|name/,
  look: /look|colou?r|art style|music|sound/,
  steps: /step|wave|objective/,
  reward: /pays|reward/,
  ways: /\bway|lock|open|route|reach|through|leads|path|added/,
  waves: /wave/,
  enemies: /enem|fight/,
  landmarks: /place|landmark/,
  layout: /layout|setting|laid out/,
  boss: /waits|boss/,
  shop: /sells|price/,
  title: /called/,
  goal: /goal/,
  tagline: /tagline/,
  win: /to win|how you win/,
  lose: /how you lose|dying|ends the run|checkpoint/,
  rule: /chang|now happens|differen/,
  behaviour: /behav|differently|acts|moves/,
  "objects-added": /\b(add|added|new)\b/,
  "objects-removed": /remov/,
  "objects-changed": /chang|moved|differen/,
};

/** Whether a line says a change of this kind, in this direction. */
function says(line: string, c: Change): boolean {
  if (c.kind.startsWith("balance:")) {
    if (c.dir === "mixed") return /chang|differen|easier|harder/.test(line);
    const speedOnly = c.kind === "balance:speed" ? (c.dir === "up" ? /\bfaster\b/ : /\bslower\b/) : null;
    const generic = c.dir === "up" ? /\bharder\b/ : /\beasier\b/;
    if (generic.test(line) || speedOnly?.test(line)) return true;
    if (c.kind === "balance:speed") return false;
    // "hits harder", "health lower": a word for the aspect beside the direction.
    return (c.dir === "up" ? UP : DOWN).test(line) && /damage|hit|health|tough|attack|strong|weak|difficult/.test(line) && !/\b(faster|slower)\b/.test(line);
  }
  // A field said by its own words, or by diff.ts's "works differently" / "behaves differently" about that thing.
  if (c.kind.startsWith("field:")) return line.includes(c.kind.slice(6)) || (c.thing !== "game" && /differently/.test(line));
  if (c.kind === "timer") return c.dir === "up" ? /less time|tighter|faster/.test(line) : c.dir === "down" ? /more time|longer/.test(line) : /\btime/.test(line);
  if (c.kind === "wave-count") return c.dir === "up" ? /more waves|number of waves/.test(line) : c.dir === "down" ? /fewer waves|number of waves/.test(line) : /number of waves/.test(line);
  if (c.kind === "time-limit") return /time limit|more time|less time/.test(line);
  if (c.kind === "added") return /\b(add|added|new)\b/.test(line);
  if (c.kind === "removed") return /remov|no longer/.test(line);
  return (WORDS[c.kind] ?? /chang/).test(line);
}

/** A line that only names things in passing (the new goal sentence) does not cover them. */
const PASSING = /^new goal:/;
const OTHER_TEXT = /other lines? of text|lines? to keep the game inside/;

/** Whether the lines already cover one change. */
function covered(lines: string[], c: Change, names: (thing: string) => string[], fresh: ReadonlySet<string>): boolean {
  const named = (l: string, thing: string) => (thing === "game" ? true : names(thing).some((n) => l.includes(bare(n))));
  // A thing the revision added or removed is covered by the line that names it, whatever changed in it.
  const isNew = (thing: string) => lines.some((l) => !PASSING.test(l) && named(l, thing) && /\b(add|added|new|remov)/.test(l));
  // A world dial a revision turned (dials.ts) is said by that dial's own sentence.
  if (c.thing === "world") {
    const dial = Object.values(DIALS).find((d) => c.path === d.path);
    if (dial && lines.some((l) => l === low(dial.up) || l === low(dial.down))) return true;
  }
  if (c.kind === "added" || c.kind === "removed") return isNew(c.thing);
  if (c.thing !== "game" && fresh.has(c.thing) && isNew(c.thing)) return true;
  // A path that only points at something added or removed (a way to a new place) is said by that thing's line.
  if (c.refs?.length && c.refs.every((r) => isNew(r))) return true;
  if ((c.kind === "text") && lines.some((l) => OTHER_TEXT.test(l))) return true;
  return lines.some((l) => !(PASSING.test(l) && c.thing !== "game") && named(l, c.thing) && says(l, c));
}

/** The changes no line covers. */
export function uncovered(before: GameSpec, after: GameSpec, lines: readonly string[], o: CoverOptions = {}): Change[] {
  const changes = changesOf(before, after, o);
  const fresh = new Set(changes.filter((c) => c.kind === "added" || c.kind === "removed").map((c) => c.thing));
  const ls = lines.map(low);
  const names = (thing: string) => namesOf(before, after, thing);
  return changes.filter((c) => !covered(ls, c, names, fresh));
}

const ASPECT: Record<string, string> = {
  attacks: "attack strength", toughness: "toughness", speed: "speed", aggression: "aggression", damage: "damage", health: "health", difficulty: "difficulty", fight: "fight",
};
const dirWord = (d: Dir | undefined) => (d === "up" ? "higher" : d === "down" ? "lower" : "changed");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const andList = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** What moved in one thing, as short phrases ("damage higher", "2 hazards added"). */
function phrases(cs: Change[]): string[] {
  const out: string[] = [];
  const by = new Map<string, Change[]>();
  for (const c of cs) by.set(c.kind, [...(by.get(c.kind) ?? []), c]);
  for (const [kind, xs] of by) {
    const dirs = new Set(xs.map((x) => x.dir));
    const d: Dir | undefined = dirs.size === 1 ? xs[0]!.dir : "mixed";
    if (kind.startsWith("balance:")) {
      const a = ASPECT[kind.slice(8)] ?? kind.slice(8);
      out.push(a === "fight" ? "the fight changed" : `${a} ${dirWord(d)}`);
    } else if (kind === "objects-added" || kind === "objects-removed") {
      const types = xs.flatMap((x) => x.types ?? []);
      const hz = types.filter((t) => HAZARDS.has(t)).length;
      const pf = types.filter((t) => PLATFORMS.has(t)).length;
      const other = types.length - hz - pf;
      const parts = [hz ? plural(hz, "hazard") : "", pf ? plural(pf, "platform") : "", other ? plural(other, "object") : ""].filter(Boolean);
      out.push(`${andList(parts)} ${kind === "objects-added" ? "added" : "removed"}`);
    } else if (kind === "added") out.push("added");
    else if (kind === "removed") out.push("removed");
    else if (kind === "objects-changed") out.push("objects there changed");
    else if (kind === "text") out.push("text rewritten");
    else if (kind === "speech") out.push("lines rewritten");
    else if (kind === "renamed") out.push("name changed");
    else if (kind === "look") out.push("looks different");
    else if (kind === "steps") out.push("steps changed");
    else if (kind === "reward") out.push(d === "up" ? "pays more" : d === "down" ? "pays less" : "reward changed");
    else if (kind === "ways") out.push("ways in and out changed");
    else if (kind === "waves") out.push(d === "up" ? "more waves" : d === "down" ? "fewer waves" : "waves changed");
    else if (kind === "enemies") out.push("enemies there changed");
    else if (kind === "landmarks") out.push("the named spots there changed");
    else if (kind === "layout") out.push("layout changed");
    else if (kind === "boss") out.push("a different boss waits there");
    else if (kind === "shop") out.push("what is sold changed");
    else if (kind === "title") out.push("title changed");
    else if (kind === "goal") out.push("goal changed");
    else if (kind === "tagline") out.push("tagline changed");
    else if (kind === "win") out.push("how you win changed");
    else if (kind === "lose") out.push("how you lose changed");
    else if (kind === "rule") out.push("changed");
    else if (kind === "behaviour") out.push("behaves differently");
    else if (kind === "timer") out.push(d === "up" ? "less time" : d === "down" ? "more time" : "its timer changed");
    else if (kind === "wave-count") out.push(d === "up" ? "more waves" : d === "down" ? "fewer waves" : "a different number of waves");
    else if (kind === "time-limit") out.push(d === "up" ? "more time to finish" : d === "down" ? "less time to finish" : "the time limit changed");
    else if (kind.startsWith("field:")) {
      const words = plainField(xs[0]!.field ?? []);
      out.push(words ? `${words} ${dirWord(d)}` : `${UNKNOWN_FIELD} changed`);
    } else out.push("changed");
  }
  return [...new Set(out)];
}

/**
 * The engine's field names in a creator's words, for the generic line ("Juniper Heights: what you find there
 * changed.", never "beats changed"). Keyed by the field as the spec names it (the first field under the thing is
 * tried first, then the last); a field with no entry is said as UNKNOWN_FIELD, never by its raw name. Each entry is
 * a noun phrase that reads before "higher", "lower" or "changed". Other streams adding a spec field add its words here.
 */
export const FIELD_WORDS: Readonly<Record<string, string>> = {
  // Places.
  beats: "what you find there", connections: "the ways in and out", landmarks: "the named spots there", waves: "its waves",
  biome: "its setting", layout: "its layout", size: "its size", lighting: "its lighting", weather: "its weather", district: "the district it is in",
  difficulty: "difficulty", enemies: "who fights there", boss: "the boss there", palette: "its colours", intro: "its opening lines",
  // Fighters.
  toughness: "toughness", speed: "speed", power: "how hard it hits", aggression: "how readily it attacks", element: "its element",
  flying: "whether it flies", minion: "the helpers it calls", behavior: "how it behaves", archetype: "how it fights", movement: "how it moves",
  phases: "how the fight unfolds", attacks: "its attacks", untilHpPct: "when the fight changes", drops: "what it drops", faction: "the side it is on",
  look: "how it looks", hp: "health", damage: "damage", bite: "how hard it bites", night: "when it comes out", abundance: "how many there are",
  // Items, weapons, upgrades.
  kind: "what kind it is", ref: "what it gives", n: "amount", range: "its reach", knockback: "how far it knocks back", count: "how many shots it fires",
  spread: "how wide it fires", pierce: "whether shots go through", bounce: "whether shots bounce", homing: "whether shots follow their target",
  arc: "whether shots arc", ammo: "its ammunition", mag: "shots before reloading", stat: "what it improves", amount: "how much it gives",
  maxStacks: "how many times you can take it", price: "its price", desc: "its description",
  // People and the world's groups.
  role: "their role", bible: "their background", dialogue: "what they say", region: "where they are", at: "where it is", barks: "what they call out",
  shop: "what is sold", lines: "what they say", nerve: "how easily they scare", members: "its members", turf: "where it holds ground",
  attitude: "how it treats you", ranks: "its ranks", rivals: "its rivals", color: "its colour", vehicles: "its vehicles",
  // Quests, missions and jobs.
  stages: "its steps", objective: "what a step asks", rewards: "what it gives you", reward: "what it pays", next: "what comes after it",
  main: "whether it is the main story", auto: "whether it starts by itself", mission: "the mission", target: "its target", pay: "what it pays",
  timer: "its time limit", vehicle: "its vehicle", item: "the item it needs", income: "what it earns", safehouse: "whether you can rest there",
  // Vehicles, blocks, creatures.
  handling: "how it handles", seats: "its seats", weapon: "its weapon", siren: "its siren", traffic: "how often it is on the roads",
  regions: "where it appears", tool: "the tool it needs", tier: "how strong a tool it needs", hardness: "how hard it is to break",
  solid: "whether you can walk through it", light: "the light it gives", grow: "how it grows", food: "the food it gives", gives: "what it gives",
  // The hero, the world and the game.
  jump: "jumping", aim: "aiming", abilities: "abilities", primary: "the main weapon", secondary: "the second weapon", special: "the special move",
  items: "the starting items", currency: "money", xp: "experience", draft: "the upgrade choices", hints: "the hints", recipes: "the recipes",
  clock: "the day and night clock", wanted: "the wanted level", arsenal: "the weapons on offer", startVehicle: "the starting vehicle",
  deathCost: "what dying costs", map: "the map", explore: "places to explore", life: "the people in the streets", story: "the story",
  needs: "hunger and needs", districts: "the districts", places: "the named places", home: "home", family: "the kind of world",
  camera: "the camera", view: "the view", minutes: "how long it plays", tone: "the tone", themes: "the themes", controls: "the controls",
  death: "what happens when you fall", timeLimit: "the time limit", danger: "how dangerous it is",
};

/** What a field with no entry in FIELD_WORDS is called. */
export const UNKNOWN_FIELD = "something about it";

/** A field path's words: its first field's entry, else its last's; "" when neither has one. */
export function plainField(parts: readonly string[]): string {
  for (const p of [parts[0], parts[parts.length - 1]]) if (p && Object.hasOwn(FIELD_WORDS, p)) return FIELD_WORDS[p]!;
  return "";
}

/**
 * Generic lines for what the given lines do not cover, one per thing, in the order the things first differ:
 * "<the thing>: <what moved>." Appended after diff.ts's own lines, before the cap.
 */
export function coverLines(before: GameSpec, after: GameSpec, lines: readonly string[], o: CoverOptions = {}): string[] {
  const p = coverParts(before, after, lines, o);
  return [...p.balance, ...p.other];
}

/** Kinds that each get a line of their own, never folded into the thing's other changes (review of round C, M4). */
const SOLO = new Set(["timer", "wave-count", "time-limit", "win", "lose"]);

/**
 * coverLines in two classes: the lines for balance that moved (never folded by the cap, capChangeLines `always`)
 * and the rest.
 */
export function coverParts(before: GameSpec, after: GameSpec, lines: readonly string[], o: CoverOptions = {}): { balance: string[]; other: string[] } {
  const miss = uncovered(before, after, lines, o);
  const by = new Map<string, Change[]>();
  for (const c of miss) {
    const key = SOLO.has(c.kind) ? `${c.thing}#${c.kind}` : c.thing;
    by.set(key, [...(by.get(key) ?? []), c]);
  }
  const out = { balance: [] as string[], other: [] as string[] };
  for (const [key, cs] of by) {
    const thing = key.split("#")[0]!;
    const head = thing === "game" && (cs[0]!.kind === "win" || cs[0]!.kind === "lose") ? "The game" : sayThing(before, after, thing);
    const line = `${head}: ${andList(phrases(cs))}.`;
    (cs.some((c) => c.kind.startsWith("balance:")) ? out.balance : out.other).push(line);
  }
  return out;
}

/** Every path a change list leaves silent: empty when the list is complete (the test of this ruling). */
export function silentPaths(before: GameSpec, after: GameSpec, lines: readonly string[], o: CoverOptions = {}): string[] {
  return uncovered(before, after, lines, o).map((c) => c.path);
}
