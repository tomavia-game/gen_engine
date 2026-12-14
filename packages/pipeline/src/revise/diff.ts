/**
 * What a revision changed, in plain words for the creator (RevisionOutput.changes, the
 * history entry on the game). Deterministic: built from the two specs only.
 *
 * Most important first (the server keeps REVISION_LIMITS.changeLines of them): the title and
 * goal, the way to win, places, bosses, quests and missions, enemies, how hard things are,
 * characters and the rest of the cast of things, then rewritten text and the look. Easier and
 * harder are said in words, never numbers. Ids decide what is the same thing; names are what
 * the creator reads. Art the asset stage writes (asset ids, hue) and bookkeeping (checklist ids)
 * are never reported: a line appears only for something a player could notice.
 */
import { bossInSentence, inPlace, personInSentence, placeInSentence, type GameSpec, type Quest } from "@gen/spec";
import { dialLines } from "./dials";

const MAX = 12;
/** Longest line, inside the server's cap (REVISION_LIMITS.changeChars). */
const CHARS = 190;

type Line = { p: number; text: string };
type Named = { id: string; name: string };

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const clipLine = (s: string) => (s.length <= CHARS ? s : `${s.slice(0, CHARS - 1).replace(/[\s,;:]+\S*$/, "")}…`);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** At most four names, then how many more. */
const some = (xs: string[]) => (xs.length <= 4 ? list(xs) : `${xs.slice(0, 3).join(", ")} and ${xs.length - 3} more`);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** A thing's name inside a sentence: "the Rusty Key", "the Lantern", "Madame Orrin's Hat". */
function thing(name: string): string {
  const n = bossInSentence(name);
  if (n !== name.trim() || /\s/.test(name.trim()) || /^[a-z]/.test(name) || /['’]s\b/.test(name)) return n;
  return `the ${n}`;
}

/** How each kind of entry is named in a sentence. */
interface Kind<T extends Named> {
  one: string;
  many: string;
  /** "a" or "an" before `one`. */
  a: string;
  say(x: T): string;
  /** How a single removed entry is said, when "Removed <say>." does not read ("Removed the mission "X"."). */
  gone?(x: T): string;
  p: number;
}

/** Added, removed and renamed entries of one table, by id. */
function table<T extends Named>(out: Line[], k: Kind<T>, before: T[], after: T[]): void {
  const was = new Map(before.map((x) => [x.id, x]));
  const now = new Map(after.map((x) => [x.id, x]));
  const added = after.filter((x) => !was.has(x.id));
  const removed = before.filter((x) => !now.has(x.id));
  if (added.length === 1) out.push({ p: k.p, text: `Added ${k.a} ${k.one}: ${k.say(added[0]!)}.` });
  else if (added.length) out.push({ p: k.p, text: `Added ${added.length} ${k.many}: ${some(added.map(k.say))}.` });
  if (removed.length === 1) out.push({ p: k.p, text: `Removed ${(k.gone ?? k.say)(removed[0]!)}.` });
  else if (removed.length) out.push({ p: k.p, text: `Removed ${removed.length} ${k.many}: ${some(removed.map(k.say))}.` });
  for (const x of after) {
    const old = was.get(x.id);
    if (old && old.name.trim() && x.name.trim() && old.name !== x.name) out.push({ p: k.p + 1, text: `"${old.name}" is now called "${x.name}".` });
  }
}

/** Entries in both whose strength score moved: easier or harder, said in words. */
function strength<T extends Named>(out: Line[], p: number, before: T[], after: T[], score: (x: T) => number, say: (x: T) => string, verb: string, many: string): void {
  const easier: string[] = [];
  const harder: string[] = [];
  for (const x of after) {
    const old = before.find((y) => y.id === x.id);
    if (!old) continue;
    const d = score(x) - score(old);
    if (d < 0) easier.push(say(x));
    else if (d > 0) harder.push(say(x));
  }
  for (const [names, word] of [[easier, "easier"], [harder, "harder"]] as const) {
    if (names.length === 1) out.push({ p, text: `${cap(names[0]!)} is ${word} to ${verb}.` });
    else if (names.length) out.push({ p, text: `${names.length} ${many} are ${word} to ${verb}: ${some(names)}.` });
  }
}

const enemyScore = (e: GameSpec["enemies"][number]) => e.toughness + e.power + e.speed + e.aggression;
const bossScore = (b: GameSpec["bosses"][number]) => b.toughness * 4 + b.phases.length * 2 + sum(b.phases.flatMap((ph) => ph.attacks.map((a) => a.power + a.speed))) / Math.max(1, b.phases.flatMap((ph) => ph.attacks).length);

const isMission = (q: Quest) => !!q.mission;
const questWord = (spec: GameSpec) => (spec.open ? "mission" : "quest");
/** What a stage asks, without its wording: the same as stages/changes.ts compares. */
const stageKey = (st: Quest["stages"][number]) => JSON.stringify([st.objective.type, st.objective.ref, st.objective.to, st.objective.n, (st.fail ?? []).map((f) => f.kind).sort(), (st.begin ?? []).map((a) => [a.do, a.ref])]);

/**
 * A quest whose steps differ, without calling a step new that was there before (issue #200: one changed step of
 * three was listed as "new steps" with all three). Same number of steps: only the changed ones. Steps added or
 * dropped: how many there are now, and which of them are new.
 */
function stepsLine(who: string, old: Quest, q: Quest): string {
  const was = new Set(old.stages.map(stageKey));
  const line = (st: Quest["stages"][number]) => st.text.replace(/[.!]+$/, "");
  const fresh = q.stages.filter((st) => !was.has(stageKey(st)));
  const n = q.stages.length;
  if (n === old.stages.length) {
    if (!fresh.length) return `${who} has its steps in a new order: ${q.stages.map(line).join("; ")}.`;
    return `${who} has ${fresh.length === 1 ? "a changed step" : `${fresh.length} changed steps`}: ${fresh.map(line).join("; ")}.`;
  }
  const all = `${n} ${n === 1 ? "step" : "steps"}`;
  if (!fresh.length) return `${who} now has ${all}: ${q.stages.map(line).join("; ")}.`;
  return `${who} now has ${all}, ${fresh.length === 1 ? "one of them new" : `${fresh.length} of them new`}: ${fresh.map(line).join("; ")}.`;
}

/** The way to win, in words. */
function winWords(spec: GameSpec): string {
  const w = spec.win;
  if (w.kind === "boss") {
    const b = spec.bosses.find((x) => x.id === w.ref);
    return b ? `defeat ${bossSay(spec)(b)}` : "defeat the final boss";
  }
  if (w.kind === "survive") return "survive to the end";
  if (w.kind === "quest") {
    const q = spec.quests.find((x) => x.id === w.ref) ?? spec.quests.find((x) => x.mission?.kind === "finale");
    return q ? `finish "${q.title}"` : "finish the main story";
  }
  return "reach the end of the story";
}

const DIFFICULTY = { relaxed: 0, standard: 1, tough: 2 } as const;

/** Player-facing lines of one character: what they say in conversation and call out. */
function speech(spec: GameSpec, npc: string): string {
  const n = spec.npcs.find((x) => x.id === npc);
  const d = spec.dialogues.find((x) => x.id === n?.dialogue);
  return JSON.stringify([d?.nodes.map((x) => [x.id, x.text, x.choices.map((c) => c.text)]), n?.barks?.map((b) => b.text)]);
}

/** Every other line of text a player reads, keyed so the same line in both games compares. */
function otherText(spec: GameSpec): Map<string, string> {
  const m = new Map<string, string>();
  const put = (k: string, v: string | undefined) => v && m.set(k, v);
  spec.text.intro.forEach((x, i) => put(`intro${i}`, x));
  put("win", spec.win.text);
  put("lose", spec.lose.text);
  put("synopsis", spec.meta.synopsis);
  for (const r of spec.regions) put(`region:${r.id}`, r.intro);
  for (const i of spec.items) put(`item:${i.id}`, i.desc);
  for (const u of spec.upgrades) put(`upgrade:${u.id}`, u.desc);
  for (const q of spec.quests) put(`quest:${q.id}`, q.desc);
  for (const b of spec.bosses) {
    put(`boss:${b.id}:intro`, b.intro);
    put(`boss:${b.id}:defeat`, b.defeat);
    b.phases.forEach((ph, i) => put(`boss:${b.id}:${i}`, ph.bark));
  }
  for (const o of spec.objects) if (o.type !== "portal") put(`object:${o.id}`, o.text);
  for (const p of spec.peds ?? []) (p.lines ?? []).forEach((x, i) => put(`ped:${p.id}:${i}`, x));
  (spec.open?.story?.acts ?? []).forEach((a, i) => put(`act${i}`, `${a.title} ${a.intro}`));
  for (const e of spec.open?.story?.endings ?? []) put(`ending:${e.id}`, `${e.title} ${e.text}`);
  return m;
}

/** A boss's name in a sentence: a boss who is also a character of the game is a person ("Silas Crane"), never "the Silas Crane". */
const bossSay = (spec: GameSpec) => (b: { name: string }) => (spec.npcs.some((n) => n.name.trim() === b.name.trim()) ? personInSentence(b.name) : bossInSentence(b.name));

export interface DiffOptions {
  /**
   * How each biased boss feels to the player after the revision (balance.ts biasBalance): the
   * bias decides, not the tier score, so one line per boss says the direction the request asked.
   */
  bossFeel?: Record<string, "easier" | "harder">;
}

export function diffSpecs(before: GameSpec, after: GameSpec, o: DiffOptions = {}): string[] {
  const out: Line[] = [];
  const sayBoss = bossSay(after);
  const add = (p: number, text: string) => out.push({ p, text });

  /* ---------------------------------------------------- the game itself */
  if (before.meta.title !== after.meta.title) add(0, `The game is now called "${after.meta.title}".`);
  if (before.text.goal !== after.text.goal && after.text.goal) add(1, `New goal: ${after.text.goal}`);
  if (before.win.kind !== after.win.kind || before.win.ref !== after.win.ref) add(1, `To win, you now ${winWords(after)}.`);
  // An item that became another kind of thing (a key that opens nothing turned into a plain item by a repair).
  for (const it of after.items) {
    const was = before.items.find((x) => x.id === it.id);
    if (!was || was.kind === it.kind) continue;
    const word = (k: string) => k.replace(/_/g, " ");
    add(5, `${cap(thing(it.name))} is ${word(it.kind) === "key" ? "a key now" : `no longer a ${word(was.kind)}: it is ${/^[aeiou]/.test(word(it.kind)) ? "an" : "a"} ${word(it.kind)} now`}.`);
  }
  if (before.meta.tagline !== after.meta.tagline) add(30, "New tagline on the title screen.");

  /* ----------------------------------------------------------- places */
  const district = (spec: GameSpec) => (spec.open ? "district" : "place");
  table(out, { one: district(after), many: `${district(after)}s`, a: "a", say: (r) => placeInSentence(r.name), p: 2 }, before.regions, after.regions);
  for (const r of after.regions) {
    const old = before.regions.find((x) => x.id === r.id);
    if (!old) continue;
    const where = cap(placeInSentence(r.name));
    if (old.biome !== r.biome || old.layout !== r.layout) add(4, `${where} has a new ${old.biome !== r.biome ? "setting" : "layout"}.`);
    if (old.difficulty !== r.difficulty) add(6, `${where} got ${r.difficulty < old.difficulty ? "easier" : "harder"}.`);
    // A way in that was open and is now shut (the build locks the place a story ends in when nothing did: a
    // defect of the game as it was, mended whenever it is verified again), or the other way round.
    for (const from of after.regions) {
      for (const c of from.connections) {
        if (c.to !== r.id || from.id === r.id) continue;
        const was = before.regions.find((x) => x.id === from.id)?.connections.find((x) => x.to === r.id);
        if (!was || !!was.gate === !!c.gate) continue;
        if (!c.gate) add(5, `${where} is open from the start now.`);
        else if (c.gate.kind === "key") add(5, `${where} is locked now: you need ${after.items.find((i) => i.id === c.gate!.ref)?.name ?? "its key"} to get in.`);
        else if (c.gate.kind === "quest") add(5, `${where} is locked now: it opens when you finish "${after.quests.find((q) => q.id === c.gate!.ref)?.title ?? "the mission before it"}".`);
        else add(5, `${where} is locked now: the story opens it.`);
        break;
      }
    }
    if (old.boss !== r.boss && r.boss && old.boss) {
      const b = after.bosses.find((x) => x.id === r.boss);
      if (b) add(4, `${cap(sayBoss(b))} now waits ${inPlace(r.name)}.`);
    }
    const lm = (x: typeof r) => x.landmarks.map((l) => l.name);
    const newMarks = lm(r).filter((n) => !lm(old).includes(n));
    if (newMarks.length) add(9, `New ${newMarks.length === 1 ? "place" : "places"} ${inPlace(r.name)}: ${some(newMarks.map(placeInSentence))}.`);
  }

  /* ----------------------------------------------------------- bosses */
  table(out, { one: "boss", many: "bosses", a: "a", say: sayBoss, p: 3 }, before.bosses, after.bosses);
  const feel = o.bossFeel ?? {};
  const unfelt = (xs: GameSpec["bosses"]) => xs.filter((b) => !feel[b.id]);
  strength(out, 5, unfelt(before.bosses), unfelt(after.bosses), bossScore, sayBoss, "beat", "bosses");
  for (const b of after.bosses) {
    const f = feel[b.id];
    if (f && before.bosses.some((x) => x.id === b.id)) add(5, `${cap(sayBoss(b))} is ${f} to beat.`);
  }

  /* --------------------------------------------- quests and missions */
  const qw = questWord(after);
  const said = (q: { title: string }) => `"${q.title}"`;
  const titled = (qs: Quest[]) => qs.map((q) => ({ ...q, name: q.title }));
  table(out, { one: qw, many: `${qw}s`, a: "a", say: (q) => `"${q.name}"`, gone: (q) => `the ${qw} "${q.name}"`, p: 3 }, titled(before.quests), titled(after.quests));
  for (const q of after.quests) {
    const old = before.quests.find((x) => x.id === q.id);
    if (!old) continue;
    const word = isMission(q) ? "mission" : "quest";
    if (!same(old.stages.map(stageKey), q.stages.map(stageKey))) add(5, stepsLine(`The ${word} ${said(q)}`, old, q));
    else {
      const t = (x: Quest) => x.stages.map((s) => s.timer ?? 0);
      const dt = sum(t(q)) - sum(t(old));
      if (dt) add(7, dt > 0 ? `The ${word} ${said(q)} gives you less time.` : `The ${word} ${said(q)} gives you more time.`);
    }
    if (old.mission && q.mission && old.mission.reward !== q.mission.reward) add(10, `The mission ${said(q)} pays ${q.mission.reward > old.mission.reward ? "more" : "less"}.`);
    if (old.main !== q.main && q.main) add(8, `The ${word} ${said(q)} is now part of the main story.`);
  }

  /* -------------------------------------------- difficulty and timers */
  if (before.meta.difficulty !== after.meta.difficulty) add(4, `The whole game is ${DIFFICULTY[after.meta.difficulty] < DIFFICULTY[before.meta.difficulty] ? "easier" : "harder"} now.`);
  if (before.lose.timeLimit !== after.lose.timeLimit) {
    add(6, !after.lose.timeLimit ? "There is no time limit any more." : !before.lose.timeLimit ? "The game now has a time limit." : after.lose.timeLimit > before.lose.timeLimit ? "You have more time to finish the game." : "You have less time to finish the game.");
  }
  if (before.lose.death !== after.lose.death) add(6, after.lose.death === "permadeath" ? "Dying now ends the run." : "Dying now sends you back to the last checkpoint.");
  const hero = (k: "hp" | "speed" | "jump", up: string, down: string) => {
    if (before.player[k] !== after.player[k]) add(7, after.player[k] > before.player[k] ? up : down);
  };
  // The world's dials (dials.ts): one plain line each, in words, never the tier.
  for (const l of dialLines(before, after)) add(5, l);
  hero("hp", "You can take more hits.", "You can take fewer hits.");
  hero("speed", "You move faster.", "You move slower.");
  if (after.meta.view === "side") hero("jump", "You jump higher.", "You jump lower.");

  /* ----------------------------------------------------------- enemies */
  table(out, { one: "enemy", many: "enemies", a: "an", say: (e) => thing(e.name), p: 4 }, before.enemies, after.enemies);
  // How fast an enemy moves is said as that, in the creator's own word, and not folded into "easier to fight".
  for (const e of after.enemies) {
    const was = before.enemies.find((x) => x.id === e.id);
    if (was && was.speed !== e.speed) add(6, `${cap(thing(e.name))} is ${e.speed < was.speed ? "slower" : "faster"} now.`);
  }
  // How hard an enemy hits, when nothing else about its fight moved ("the gang's gunmen hit harder"), said as that.
  const onlyPower = (e: GameSpec["enemies"][number]) => {
    const was = before.enemies.find((x) => x.id === e.id);
    return !!was && was.power !== e.power && was.toughness === e.toughness && was.aggression === e.aggression;
  };
  for (const [up, word] of [[true, "harder"], [false, "less hard"]] as const) {
    const names = after.enemies.filter((e) => onlyPower(e) && (e.power > before.enemies.find((x) => x.id === e.id)!.power) === up).map((e) => thing(e.name));
    if (names.length === 1) add(6, `${cap(names[0]!)} hits ${word} now.`);
    else if (names.length) add(6, `${names.length} enemies hit ${word} now: ${some(names)}.`);
  }
  strength(out, 6, before.enemies.filter((e) => !onlyPower(after.enemies.find((x) => x.id === e.id) ?? e)), after.enemies.filter((e) => !onlyPower(e)), (e) => e.toughness + e.power + e.aggression, (e) => thing(e.name), "fight", "enemies");

  /* --------------------------------------- characters and everything else */
  table(out, { one: "character", many: "characters", a: "a", say: (n) => personInSentence(n.name), p: 6 }, before.npcs, after.npcs);
  table(out, { one: "item", many: "items", a: "an", say: (i) => thing(i.name), p: 7 }, before.items, after.items);
  table(out, { one: "weapon", many: "weapons", a: "a", say: (w) => thing(w.name), p: 7 }, before.weapons, after.weapons);
  // A weapon of kind none is the engine's "no attack": nothing to make stronger or weaker.
  const armed = (ws: GameSpec["weapons"]) => ws.filter((w) => w.kind !== "none");
  strength(out, 8, armed(before.weapons), armed(after.weapons), (w) => w.damage + w.speed + w.range, (w) => thing(w.name), "use", "weapons");
  table(out, { one: "upgrade", many: "upgrades", a: "an", say: (u) => thing(u.name), p: 8 }, before.upgrades, after.upgrades);
  table(out, { one: "vehicle", many: "vehicles", a: "a", say: (v) => thing(v.name), p: 8 }, before.vehicles ?? [], after.vehicles ?? []);
  // A recipe is the same recipe while it makes the same thing (its id is compile's, from the item it makes).
  const recipeName = (spec: GameSpec) => (r: NonNullable<GameSpec["recipes"]>[number]) => ({ ...r, id: r.item, name: spec.items.find((i) => i.id === r.item)?.name ?? r.item });
  const byItem = <T extends { id: string }>(xs: T[]) => xs.filter((x, i) => xs.findIndex((y) => y.id === x.id) === i);
  table(out, { one: "recipe", many: "recipes", a: "a", say: (r) => thing(r.name), gone: (r) => `the recipe for ${thing(r.name)}`, p: 9 }, byItem((before.recipes ?? []).map(recipeName(before))), byItem((after.recipes ?? []).map(recipeName(after))));
  table(out, { one: "block", many: "blocks", a: "a", say: (b) => thing(b.name), p: 9 }, before.blocks ?? [], after.blocks ?? []);
  table(out, { one: "animal", many: "animals", a: "an", say: (c) => thing(c.name), p: 9 }, before.creatures ?? [], after.creatures ?? []);
  table(out, { one: "side job", many: "side jobs", a: "a", say: (j) => thing(j.name), gone: (j) => `the side job ${j.name}`, p: 9 }, before.jobs ?? [], after.jobs ?? []);
  table(out, { one: "place to buy", many: "places to buy", a: "a", say: (x) => placeInSentence(x.name), p: 9 }, before.properties ?? [], after.properties ?? []);
  table(out, { one: "faction", many: "factions", a: "a", say: (f) => thing(f.name), p: 9 }, before.factions ?? [], after.factions ?? []);
  // The fleshed-out tables of an open world: what a player notices of a kept entry.
  for (const j of after.jobs ?? []) {
    const o = (before.jobs ?? []).find((x) => x.id === j.id);
    if (o && o.pay !== j.pay) add(10, `The side job ${j.name} pays ${j.pay > o.pay ? "more" : "less"}.`);
    else if (o && (o.kind !== j.kind || o.at !== j.at)) add(10, `The side job ${j.name} works differently.`);
  }
  for (const x of after.properties ?? []) {
    const o = (before.properties ?? []).find((y) => y.id === x.id);
    if (o && o.price !== x.price) add(10, `${cap(placeInSentence(x.name))} costs ${x.price > o.price ? "more" : "less"}.`);
    if (o && o.income !== x.income) add(10, `${cap(placeInSentence(x.name))} earns ${x.income > o.income ? "more" : "less"}.`);
  }
  for (const c of after.creatures ?? []) {
    const o = (before.creatures ?? []).find((y) => y.id === c.id);
    if (o && o.abundance !== c.abundance) add(10, `${cap(thing(c.name))} ${c.abundance > o.abundance ? "is more common" : "is rarer"}.`);
    else if (o && JSON.stringify({ ...o, name: "", look: null }) !== JSON.stringify({ ...c, name: "", look: null })) add(10, `${cap(thing(c.name))} behaves differently.`);
  }
  for (const n of after.npcs) {
    const old = before.npcs.find((x) => x.id === n.id);
    if (old && !same(old.shop.map((x) => x.item), n.shop.map((x) => x.item))) add(10, `${cap(personInSentence(n.name))} sells different things.`);
    else if (old && !same(old.shop, n.shop)) add(11, `${cap(personInSentence(n.name))} changed prices.`);
  }

  /* -------------------------------------------------------------- text */
  const talkers = after.npcs.filter((n) => before.npcs.some((x) => x.id === n.id) && speech(before, n.id) !== speech(after, n.id)).map((n) => personInSentence(n.name));
  if (talkers.length === 1) add(12, `Rewrote what ${talkers[0]} says.`);
  else if (talkers.length) add(12, `Rewrote what ${talkers.length} characters say: ${some(talkers)}.`);
  const was = otherText(before);
  const now = otherText(after);
  const lines = [...now].filter(([k, v]) => was.has(k) && was.get(k) !== v).length;
  if (lines) add(13, lines === 1 ? "Rewrote 1 other line of text." : `Rewrote ${lines} other lines of text.`);

  /* -------------------------------------------------------------- look */
  if (before.look.treatment !== after.look.treatment) add(14, "The game has a new art style.");
  if (!same(before.look.music, after.look.music)) add(14, "New music.");
  if (before.look.sfxKit !== after.look.sfxKit) add(15, "New sound effects.");
  if (before.look.uiTheme !== after.look.uiTheme || before.look.health !== after.look.health) add(15, "The screen layout has a new look.");
  const recoloured = after.regions.filter((r) => before.regions.some((x) => x.id === r.id && x.palette !== r.palette)).map((r) => placeInSentence(r.name));
  if (recoloured.length) add(14, `New colours for ${some(recoloured)}.`);
  if (before.player.look.tags !== after.player.look.tags) add(13, "The hero looks different.");
  const looks: string[] = [];
  const looked = <T extends Named & { look?: { tags: string } }>(a: T[], b: T[], say: (x: T) => string) => {
    for (const x of b) {
      const old = a.find((y) => y.id === x.id);
      if (old && (old.look?.tags ?? "") !== (x.look?.tags ?? "")) looks.push(say(x));
    }
  };
  looked(before.bosses, after.bosses, sayBoss);
  looked(before.npcs, after.npcs, (n) => personInSentence(n.name));
  looked(before.enemies, after.enemies, (e) => thing(e.name));
  looked(before.items, after.items, (i) => thing(i.name));
  looked(before.weapons, after.weapons, (w) => thing(w.name));
  looked(before.vehicles ?? [], after.vehicles ?? [], (v) => thing(v.name));
  if (looks.length === 1) add(13, `${cap(looks[0]!)} looks different.`);
  else if (looks.length) add(13, `Changed how ${looks.length} things look: ${some(looks)}.`);

  // Another world seed lays the map out again: noticeable, but only worth a line when nothing bigger says so.
  if (before.meta.seed !== after.meta.seed) add(16, "The map was laid out again.");

  // Stable sort by importance, one line per sentence.
  const seen = new Set<string>();
  return out
    .map((l, i) => ({ ...l, i }))
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .map((l) => clipLine(l.text))
    .filter((t) => (seen.has(t) ? false : (seen.add(t), true)))
    .slice(0, MAX);
}
