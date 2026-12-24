/**
 * The parts of the creator's change list (stages/changes.ts) that say what a repair ladder step
 * took away and the code renamed, beyond places, quests and missions (issue #48): locks that were
 * opened, a region's lost puzzle, maze or secret, a simpler level, people and bosses cut, a softer
 * boss, enemies that lost their own moves, a weapon added, quest steps lost, and names changed
 * because they belonged to an existing game.
 *
 * Deterministic: built from the game as written and the game that ships (and the rename record).
 * Each line is one plain sentence naming the thing in quotes, saying what went and why in play terms.
 */
import { HAZARD_EASE, type GameSpec, type Gate } from "@gen/spec";
import { bossLosses, calls, shields } from "../text/boss-lines";

type Spec = GameSpec;
type Quest = Spec["quests"][number];
type QStage = Quest["stages"][number];

export const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const q = (s: string) => `"${s}"`;
const WHY = "to make the game playable";
const words = (id: string) => id.replace(/_/g, " ");

/** A name the protected-names pass changed: what it was written as and what it is now. */
export interface NameChange {
  from: string;
  to: string;
  path: string;
}

/* ------------------------------------------------------------------ renames */

const RENAMED_KIND: Record<string, string> = {
  bosses: "The boss", npcs: "The character", regions: "The place", items: "The item", enemies: "The enemy",
  weapons: "The weapon", quests: "The quest", player: "Your hero", landmarks: "The landmark", objects: "The object",
};

function at(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const part of path.split(/\.|\[(\d+)\]/).filter((x) => x !== undefined && x !== "")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

/**
 * The names (fields called name or title) the protected-names pass changed, from the spec before and
 * after it and its record of hits. Running text that merely mentions a protected name is not a name change.
 */
export function namedRenames(before: unknown, after: unknown, hits: { path: string }[]): NameChange[] {
  const out: NameChange[] = [];
  const seen = new Set<string>();
  for (const h of hits) {
    if (!/(^|\.)(name|title)$/.test(h.path) || seen.has(h.path)) continue;
    seen.add(h.path);
    const from = at(before, h.path);
    const to = at(after, h.path);
    if (typeof from === "string" && typeof to === "string" && from !== to) out.push({ from, to, path: h.path });
  }
  return out;
}

/**
 * One line per renamed thing that still ships. The written name is not repeated: it holds the name of an
 * existing game, which game text and the creator's list never print (skills/plain-game-language, rule 11).
 */
export function renameLines(renames: NameChange[], spec: Spec): string[] {
  const json = JSON.stringify(spec);
  const out: string[] = [];
  const done = new Set<string>();
  for (const r of renames) {
    if (done.has(r.to) || !json.includes(JSON.stringify(r.to))) continue;
    done.add(r.to);
    if (r.path === "meta.title") out.push(`Your game is now called ${q(r.to)}, because the title first written for it belongs to an existing game.`);
    else {
      const kind = RENAMED_KIND[r.path.split(/[.[]/)[0]!] ?? "A name";
      out.push(kind === "A name" ? `A name was changed to ${q(r.to)}, because the name first written belongs to an existing game.` : `${kind} now called ${q(r.to)} was renamed, because the name first written for it belongs to an existing game.`);
    }
  }
  return out;
}

/* -------------------------------------------------------------------- locks */

/** What a gate asked of the player, as the end of "it no longer ...". */
function needs(g: Gate, spec: Spec): string {
  const item = (id: string) => spec.items.find((i) => i.id === id)?.name || words(id);
  switch (g.kind) {
    case "key":
      return `needs the ${item(g.ref)}`;
    case "items":
      return g.n > 1 ? `needs ${g.n} ${item(g.ref)}` : `needs the ${item(g.ref)}`;
    case "ability":
      return `needs the ${words(g.ref)}`;
    case "quest": {
      const t = spec.quests.find((x) => x.id === g.ref)?.title;
      return t ? `waits for ${q(t)} to be finished` : "waits for a quest to be finished";
    }
    case "flag":
      return "waits for a switch or a choice";
    case "clear":
      return "needs the enemies near it beaten";
    case "tool":
      return `needs a stronger ${words(g.ref)}`;
    case "rep": {
      const f = (spec.factions ?? []).find((x) => x.id === g.ref)?.name;
      return f ? `needs good standing with ${f}` : "needs good standing with a gang";
    }
    case "vehicle":
      return `needs a ${words(g.ref)}`;
    default:
      return "needs anything to open";
  }
}

/** What opens a lock a last resort put in place of the written one, as the end of a sentence; "" for any other change. */
function opensNow(g: Gate, spec: Spec): string {
  if (g.kind !== "quest") return "";
  const t = spec.quests.find((x) => x.id === g.ref)?.title;
  return t ? `it opens when you finish ${q(t)}` : "";
}

/**
 * Ways between places and objects that were locked as written and are open in the game that ships, or
 * open on finishing a mission instead (the last resorts of the open ladder), and the places whose locks these lines name (so placeLines does not report the same door again).
 */
export function lockLines(authored: Spec, spec: Spec): { lines: string[]; regions: Set<string> } {
  const name = (id: string) => authored.regions.find((r) => r.id === id)?.name ?? words(id);
  const lines: string[] = [];
  const places: string[] = [];
  const seen = new Set<string>();
  const regions = new Set<string>();
  const replaced: string[] = [];
  for (const r of authored.regions) {
    const now = spec.regions.find((x) => x.id === r.id);
    if (!now) continue;
    for (const c of r.connections) {
      if (!c.gate || c.gate.kind === "boss") continue;
      if (!spec.regions.some((x) => x.id === c.to)) continue;
      const still = now.connections.find((x) => x.to === c.to);
      if (still?.gate && still.gate.kind === c.gate.kind && still.gate.ref === c.gate.ref) continue;
      const k0 = [r.id, c.to].sort().join("|") + `|${c.gate.kind}|${c.gate.ref}`;
      // A last resort (openWayStep, surePath) replaced the lock with the finishing of a mission: say what opens it now.
      const instead = still?.gate ? opensNow(still.gate, spec) : "";
      if (instead) {
        if (seen.has(k0)) continue;
        seen.add(k0);
        seen.add(`${r.id}|${c.gate.kind}|${c.gate.ref}`);
        regions.add(r.id);
        replaced.push(`The way to ${q(name(c.to))} no longer ${needs(c.gate, authored)}: ${instead}.`);
        continue;
      }
      // Both directions of one way are one lock to the creator.
      const k = [r.id, c.to].sort().join("|") + `|${c.gate.kind}|${c.gate.ref}`;
      if (seen.has(k)) continue;
      seen.add(k);
      seen.add(`${r.id}|${c.gate.kind}|${c.gate.ref}`);
      regions.add(r.id);
      places.push(q(name(c.to)));
      lines.push(`The way to ${q(name(c.to))} no longer ${needs(c.gate, authored)}: it was opened ${WHY}.`);
    }
  }
  for (const o of authored.objects) {
    if (!o.gate || o.gate.kind === "boss") continue;
    const now = spec.objects.find((x) => x.id === o.id);
    if (!now || (now.gate && now.gate.kind === o.gate.kind && now.gate.ref === o.gate.ref)) continue;
    // The door that held a way already named above is the same lock.
    if (seen.has(`${o.region}|${o.gate.kind}|${o.gate.ref}`)) continue;
    seen.add(`${o.region}|${o.gate.kind}|${o.gate.ref}`);
    regions.add(o.region);
    const what = o.name ? q(o.name) : `The ${words(o.type)}`;
    const instead = now.gate ? opensNow(now.gate, spec) : "";
    if (instead) {
      replaced.push(`${what} in ${q(name(o.region))} no longer ${needs(o.gate, authored)}: ${instead}.`);
      continue;
    }
    places.push(o.name ? q(o.name) : `the ${words(o.type)} in ${q(name(o.region))}`);
    lines.push(`${what} in ${q(name(o.region))} no longer ${needs(o.gate, authored)}: it was opened ${WHY}.`);
  }
  // Many locks read as one line, so the list keeps room for the rest. A lock that now opens another way is said on its own.
  if (lines.length > 3) return { lines: [...replaced, `${lines.length} locked ways were opened ${WHY}: ${list(places)} no longer need a key, a skill or a task first.`], regions };
  return { lines: [...replaced, ...lines], regions };
}

/* ------------------------------------------------------------------- places */

/** What a beat is to a creator: singular and plural. Beats a cut region simply loses are not listed. */
const BEAT_WORDS: Record<string, [string, string]> = {
  key_door: ["locked door", "locked doors"], puzzle: ["puzzle", "puzzles"], secret: ["secret", "secrets"], maze: ["maze", "mazes"],
  moving_platforms: ["set of moving platforms", "sets of moving platforms"], ambush: ["ambush", "ambushes"], choice: ["choice", "choices"],
  platforming: ["jumping section", "jumping sections"], vertical: ["climb", "climbs"], hazards: ["hazard section", "hazard sections"],
  gauntlet: ["gauntlet", "gauntlets"], combat_room: ["fight room", "fight rooms"], miniboss: ["mini-boss", "mini-bosses"], waves: ["wave fight", "wave fights"],
  teach: ["lesson", "lessons"], treasure: ["treasure", "treasures"], landmark: ["landmark", "landmarks"], rest: ["rest spot", "rest spots"], shop: ["shop", "shops"],
};
const LAYOUT_WORDS: Record<string, string> = {
  side_linear: "one straight run", side_hub: "paths that branch from a hub", side_vertical: "a climb",
  top_dungeon: "a set of rooms", top_chambers: "linked chambers", top_overworld: "open country",
};

/** For each place that ships: the parts of it that went, a simpler layout, a smaller size. `unlocked`: places whose lock lockLines named. */
export function placeLines(authored: Spec, spec: Spec, unlocked: Set<string> = new Set()): string[] {
  const out: string[] = [];
  for (const r of authored.regions) {
    const now = spec.regions.find((x) => x.id === r.id);
    if (!now) continue;
    const count = (beats: Spec["regions"][number]["beats"]) => beats.reduce((m, b) => m.set(b.beat, (m.get(b.beat) ?? 0) + 1), new Map<string, number>());
    const was = count(r.beats);
    const is = count(now.beats);
    const lost: string[] = [];
    for (const [beat, n] of was) {
      const w = BEAT_WORDS[beat];
      const gone = n - (is.get(beat) ?? 0);
      if (!w || gone <= 0 || (beat === "key_door" && unlocked.has(r.id))) continue;
      lost.push(gone === 1 ? (n === 1 ? `its ${w[0]}` : `a ${w[0]}`) : gone === n ? `its ${n} ${w[1]}` : `${gone} ${w[1]}`);
    }
    const parts: string[] = [];
    if (lost.length) parts.push(`lost ${list(lost)}`);
    if (now.layout !== r.layout && LAYOUT_WORDS[now.layout] && LAYOUT_WORDS[r.layout]) parts.push(`is now ${LAYOUT_WORDS[now.layout]} instead of ${LAYOUT_WORDS[r.layout]}`);
    if (r.size === "L" && now.size !== "L") parts.push("is smaller");
    // The ladder's ease rung (fixes.ts easeFix) builds a stuck place a tier or two gentler.
    if (now.difficulty < r.difficulty) parts.push("is easier to get through");
    if (parts.length) out.push(`${q(r.name)} was made simpler ${WHY}: it ${list(parts)}.`);
  }
  return out;
}

/* ------------------------------------------------------ cast, bosses, fights */

/** Characters, bosses and kinds of enemy written into the game that do not ship. */
export function castLines(authored: Spec, spec: Spec): string[] {
  const out: string[] = [];
  const gone = <T extends { id: string; name: string }>(a: T[], b: T[]) => a.filter((x) => !b.some((y) => y.id === x.id)).map((x) => q(x.name));
  const people = gone(authored.npcs, spec.npcs);
  if (people.length) out.push(`${people.length === 1 ? `The character ${people[0]} was` : `The characters ${list(people)} were`} cut ${WHY}.`);
  const bosses = gone(authored.bosses, spec.bosses);
  if (bosses.length) out.push(`${bosses.length === 1 ? `The boss ${bosses[0]} was` : `The bosses ${list(bosses)} were`} cut ${WHY}.`);
  const enemies = gone(authored.enemies, spec.enemies);
  if (enemies.length) out.push(`${enemies.length === 1 ? `The enemy ${enemies[0]} was` : `The enemies ${list(enemies)} were`} cut ${WHY}.`);
  return out;
}

/** Bosses made easier, enemies that lost their own moves, a weapon added to a game written without fighting. */
export function fightLines(authored: Spec, spec: Spec): string[] {
  const out: string[] = [];
  const losses = bossLosses(authored, spec);
  for (const b of authored.bosses) {
    const now = spec.bosses.find((x) => x.id === b.id);
    if (!now) continue;
    const power = (x: typeof b) => x.phases.reduce((s, p) => s + p.attacks.reduce((t, a) => t + a.power + a.speed, 0), 0) / Math.max(1, x.phases.reduce((s, p) => s + p.attacks.length, 0));
    const parts: string[] = [];
    if (now.toughness < b.toughness) parts.push("it has less health");
    if (power(now) < power(b)) parts.push("its attacks are softer");
    const loss = losses.find((l) => l.boss.id === b.id);
    if (loss?.helpers) parts.push(now.phases.some(calls) ? "it calls helpers less often" : "it no longer calls helpers");
    if (loss?.shield) parts.push(now.phases.some(shields) ? "it hides behind a shield less often" : "it no longer hides behind a shield");
    if (now.phases.length < b.phases.length) parts.push(`the fight has ${now.phases.length} stages instead of ${b.phases.length}`);
    if (parts.length) out.push(`The boss ${q(b.name)} was made easier ${WHY}: ${list(parts)}.`);
  }
  const plain = authored.enemies.filter((e) => e.behavior && spec.enemies.some((x) => x.id === e.id && !x.behavior)).map((e) => q(e.name));
  if (plain.length) out.push(`${list(plain)} ${plain.length === 1 ? "fights" : "fight"} the plain way now: ${plain.length === 1 ? "its" : "their"} own moves were removed ${WHY}.`);
  const harmless = (s: Spec) => {
    const w = s.weapons.find((x) => x.id === s.player.primary);
    return !w || w.kind === "none" || w.kind === "heal_pulse";
  };
  if (harmless(authored) && !harmless(spec)) {
    const w = spec.weapons.find((x) => x.id === spec.player.primary)!;
    out.push(`The game now has fighting: you carry ${q(w.name)}, so the game can be won.`);
  }
  const hidden = authored.objects.filter((o) => o.hidden && spec.objects.some((x) => x.id === o.id && !x.hidden)).length;
  if (hidden) out.push(`${hidden === 1 ? "A hidden thing is" : `${hidden} hidden things are`} now in plain sight ${WHY}.`);
  return out;
}

/* ------------------------------------------------------------ quest steps */

const stageKey = (st: QStage) => JSON.stringify([st.objective.type, st.objective.ref, st.objective.to, st.objective.n]);

/**
 * Quests (not open-world missions, whose lines stages/changes.ts writes) that ship with steps the
 * written game had and this one lacks: the steps that went, or a count that was lowered.
 */
export function questStepLines(authored: Spec, spec: Spec): string[] {
  const out: string[] = [];
  for (const qn of spec.quests) {
    const before = authored.quests.find((x) => x.id === qn.id);
    if (!before || qn.mission || before.mission) continue;
    const now = new Set(qn.stages.map(stageKey));
    const lost: QStage[] = [];
    for (const st of before.stages) {
      if (now.has(stageKey(st))) continue;
      const lower = qn.stages.find((x) => x.objective.type === st.objective.type && x.objective.ref === st.objective.ref && x.objective.to === st.objective.to && x.objective.n < st.objective.n);
      if (lower) out.push(`${q(before.title)} now asks for ${lower.objective.n} instead of ${st.objective.n} ${WHY}: the game holds no more (${q(st.text)}).`);
      else lost.push(st);
    }
    if (lost.length) out.push(`${q(before.title)} lost ${lost.length === 1 ? "a step" : `${lost.length} steps`} ${WHY}: ${lost.map((s) => q(s.text)).join(", ")}.`);
  }
  return out;
}

/**
 * An ability no way needs any more (#243): every gate that asked for it was opened. One line per ability,
 * beside the per-way lines, so the creator reads that the move itself lost its purpose.
 */
export function abilityLines(authored: Spec, spec: Spec): string[] {
  const asked = (s: Spec) => new Set([...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...s.objects.map((o) => o.gate)]
    .filter((g): g is Gate => !!g && g.kind === "ability" && !!g.ref).map((g) => g.ref));
  const now = asked(spec);
  return [...asked(authored)].filter((a) => !now.has(a)).map((a) => `The ${words(a)} no longer opens any way: every place it led to is open from the start.`);
}

/* ------------------------------------------------------------ balance after the playtests */

/** A multiplier closer to 1 than this is not worth a line. */
const BALANCE_TOLD = 0.08;

/**
 * What auto-balance changed after the playtests (issue #48, round C: enemies hitting a quarter harder were
 * never told, and four of their hits ended a player's life). The spec does not show it: the multipliers
 * live beside it (`VerifyReport.balance`, `<enemy or boss id>.damage|hp|minions`) and the game applies
 * them when it runs. One line per direction and stat, naming who, by about how much and why.
 */
export function balanceLines(spec: Spec, balance: Record<string, number> | undefined): string[] {
  type Group = { names: string[]; by: number };
  const groups = new Map<string, Group>();
  for (const [key, m] of Object.entries(balance ?? {})) {
    const dot = key.lastIndexOf(".");
    if (dot < 1 || typeof m !== "number" || !Number.isFinite(m) || Math.abs(m - 1) < BALANCE_TOLD) continue;
    const id = key.slice(0, dot);
    const stat = key.slice(dot + 1);
    if (stat !== "damage" && stat !== "hp" && stat !== "minions") continue;
    const who = spec.bosses.find((b) => b.id === id) ?? spec.enemies.find((e) => e.id === id);
    if (!who) continue;
    const g = groups.get(`${stat}:${m > 1 ? "up" : "down"}`) ?? { names: [], by: 0 };
    g.names.push(q(who.name));
    g.by = Math.max(g.by, Math.abs(m - 1));
    groups.set(`${stat}:${m > 1 ? "up" : "down"}`, g);
  }
  // "about a quarter", "about half": a creator reads a size, not a multiplier.
  const size = (by: number) => (by < 0.15 ? "a little" : by < 0.2 ? "about a sixth" : by < 0.3 ? "about a quarter" : by < 0.42 ? "about a third" : by < 0.65 ? "about half" : "much");
  const PHRASE: Record<string, (one: boolean, by: string) => string> = {
    "damage:up": (one, by) => `${one ? "hits" : "hit"} harder than written (${by} more damage each hit): the playtest found ${one ? "it" : "them"} too easy for the difficulty you chose`,
    "damage:down": (one, by) => `${one ? "hits" : "hit"} softer than written (${by} less damage each hit): the playtest found ${one ? "it" : "them"} too hard for the difficulty you chose`,
    "hp:up": (one, by) => `${one ? "takes" : "take"} more hits to beat than written (${by} more health): the playtest found ${one ? "it" : "them"} too easy for the difficulty you chose`,
    "hp:down": (one, by) => `${one ? "takes" : "take"} fewer hits to beat than written (${by} less health): the playtest found ${one ? "it" : "them"} too hard for the difficulty you chose`,
    "minions:up": (one) => `${one ? "calls" : "call"} more helpers into the fight than written: the playtest found ${one ? "it" : "them"} too easy for the difficulty you chose`,
    "minions:down": (one) => `${one ? "calls" : "call"} fewer helpers into the fight than written: the playtest found ${one ? "it" : "them"} too hard for the difficulty you chose`,
  };
  const out: string[] = [];
  for (const key of ["damage:up", "damage:down", "hp:up", "hp:down", "minions:up", "minions:down"]) {
    const g = groups.get(key);
    if (g) out.push(`${list(g.names)} ${PHRASE[key]!(g.names.length === 1, size(g.by))}.`);
  }
  const hazards = 1 - (balance?.[HAZARD_EASE.key] ?? 1);
  if (hazards >= BALANCE_TOLD) out.push(`The game's hazards (spikes, pits and traps) hurt less than written (${size(hazards)} less damage each time): the playtest found them too hard for the difficulty you chose.`);
  return out;
}

