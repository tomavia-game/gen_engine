/**
 * Wave games and defend stages (issues #9, #12).
 *
 * - Survive stages in a game with waves count waves cleared in the stage (the sim, logic/
 *   quests.ts): their targets must fit the waves the regions run.
 * - Every wave number in the game's text agrees with the spec's wave counts. With one wave
 *   count in the game a wrong number is corrected in code; otherwise it is reported.
 * - A defend stage needs something that can attack its target, and a target that can be
 *   attacked (a pylon), or the stage cannot be lost.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { GIVING_OBJECTS } from "./supply";
import { collectText } from "./text";

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
};
const NUM = `(\\d+|${Object.keys(WORDS).join("|")})`;
/** "9 waves", "all ten waves" (a count) and "wave 10" (a wave's number). */
const COUNT_RE = new RegExp(`\\b${NUM}\\s+waves\\b`, "gi");
const NUMBER_RE = new RegExp(`\\bwave\\s+${NUM}\\b`, "gi");

const value = (s: string): number => WORDS[s.toLowerCase()] ?? Number(s);

/** Regions that run waves, as the sim counts them (a waves setting and enemies to fill them). */
export function waveRegionsOf(spec: GameSpec) {
  return spec.regions.filter((r) => !!r.waves && r.enemies.length > 0);
}

/** Wave counts the text may state: each region's count, their total, and every survive target and running total. */
function validCounts(spec: GameSpec): Set<number> {
  const regions = waveRegionsOf(spec);
  const ok = new Set<number>(regions.map((r) => r.waves!.count));
  ok.add(regions.reduce((n, r) => n + r.waves!.count, 0));
  for (const q of spec.quests) {
    let run = 0;
    for (const s of q.stages) {
      if (s.objective.type !== "survive") continue;
      ok.add(s.objective.n);
      run += s.objective.n;
      ok.add(run);
    }
  }
  return ok;
}

interface WaveMention { path: string; text: string; start: number; end: number; said: number; kind: "count" | "number"; raw: string }

function mentions(spec: GameSpec): WaveMention[] {
  const out: WaveMention[] = [];
  for (const s of collectText(spec)) {
    if (!s.text) continue;
    for (const [re, kind] of [[COUNT_RE, "count"], [NUMBER_RE, "number"]] as const) {
      for (const m of s.text.matchAll(re)) {
        const digits = m[1]!;
        const start = m.index! + m[0].indexOf(digits);
        out.push({ path: s.path, text: s.text, start, end: start + digits.length, said: value(digits), kind, raw: digits });
      }
    }
  }
  return out;
}

/** Is this mention wrong for the spec? A count must be one the spec has; a wave's number must exist. */
function wrong(m: WaveMention, counts: Set<number>, most: number): boolean {
  return m.kind === "count" ? !counts.has(m.said) : m.said < 1 || m.said > most;
}

/** A survive stage's line in a wave game must name its own n (issue #108): "Survive 9 waves" on a stage of 4 is wrong. */
function stageCountMentions(spec: GameSpec): { path: string; n: number; list: WaveMention[] }[] {
  if (!waveRegionsOf(spec).length || spec.open) return [];
  const out: { path: string; n: number; list: WaveMention[] }[] = [];
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    if (st.objective.type !== "survive") return;
    const path = `quests[${qi}].stages[${si}].text`;
    const list = [...st.text.matchAll(COUNT_RE)].map((m) => {
      const digits = m[1]!;
      const start = m.index! + m[0].indexOf(digits);
      return { path, text: st.text, start, end: m.index! + m[0].length, said: value(digits), kind: "count" as const, raw: digits };
    }).filter((m) => m.said !== st.objective.n);
    if (list.length) out.push({ path, n: st.objective.n, list });
  }));
  return out;
}

/** Fix pass: wrong wave counts in survive stage lines become the stage's n; with a single wave count in the game, other wrong wave numbers in text are set to it. */
export function fixWaveText(ctx: Ctx): void {
  const spec = ctx.spec;
  const regions = waveRegionsOf(spec);
  if (!regions.length) return;
  for (const { path, n, list } of stageCountMentions(spec)) {
    let text = list[0]!.text;
    for (const m of [...list].sort((a, z) => z.start - a.start)) {
      const num = /^\d+$/.test(m.raw) ? String(n) : wordFor(n, m.raw);
      text = text.slice(0, m.start) + `${num} ${n === 1 ? "wave" : "waves"}` + text.slice(m.end);
    }
    if (!setAt(spec, path, text)) continue;
    ctx.fixed("text.wave_count", path, `The stage line said ${list.map((m) => `"${m.raw} waves"`).join(" and ")}, but the stage asks for ${n}; corrected to "${text}".`,
      `Each survive stage counts its own waves: name the stage's n.`, "info");
  }
  const counts = new Set(regions.map((r) => r.waves!.count));
  if (counts.size !== 1) return;
  const count = [...counts][0]!;
  const valid = validCounts(spec);
  const byPath = new Map<string, WaveMention[]>();
  for (const m of mentions(spec)) if (wrong(m, valid, count)) byPath.set(m.path, [...(byPath.get(m.path) ?? []), m]);
  for (const [path, list] of byPath) {
    let text = list[0]!.text;
    for (const m of [...list].sort((a, z) => z.start - a.start)) text = text.slice(0, m.start) + (/^\d+$/.test(m.raw) ? String(count) : wordFor(count, m.raw)) + text.slice(m.end);
    if (!setAt(spec, path, text)) continue;
    ctx.fixed("text.wave_count", path, `Text said ${list.map((m) => `"${m.raw}"`).join(" and ")} about the waves, but the game has ${count}; corrected to ${count}.`,
      `Write wave counts from the regions' waves settings.`, "info");
  }
}

function wordFor(n: number, like: string): string {
  const w = Object.keys(WORDS).find((k) => WORDS[k] === n) ?? String(n);
  return like[0] === like[0]!.toUpperCase() ? w[0]!.toUpperCase() + w.slice(1) : w;
}

/** Set a string at a spec path such as `quests[0].stages[1].text`. */
function setAt(root: unknown, path: string, text: string): boolean {
  const keys = path.match(/[^.[\]]+/g) ?? [];
  let cur = root as Record<string, unknown>;
  for (let i = 0; i < keys.length - 1; i++) {
    const next = cur?.[keys[i]!];
    if (!next || typeof next !== "object") return false;
    cur = next as Record<string, unknown>;
  }
  const last = keys[keys.length - 1];
  if (last === undefined || typeof cur[last] !== "string") return false;
  cur[last] = text;
  return true;
}

/** Check pass: survive targets fit the waves, wave numbers in text agree, defend stages can be attacked. */
export function checkWaves(ctx: Ctx): void {
  const spec = ctx.spec;
  const regions = waveRegionsOf(spec);
  const pool = regions.reduce((n, r) => n + r.waves!.count, 0);
  if (regions.length && !spec.open) {
    spec.quests.forEach((q, qi) => {
      let run = 0;
      q.stages.forEach((s, si) => {
        if (s.objective.type !== "survive") return;
        run += s.objective.n;
        if (run > pool) {
          ctx.add("quest.survive_waves", `quests[${qi}].stages[${si}].objective.n`,
            `Quest ${q.id}'s survive stages ask for ${run} waves by stage ${si + 1}, but the game has ${pool}. Each survive stage counts the waves cleared during it.`,
            `Lower n so the survive stages of the quest add up to at most ${pool}.`);
        }
      });
    });
    for (const { path, n, list } of stageCountMentions(spec)) {
      ctx.add("text.wave_count", path, `This survive stage asks for ${n} ${n === 1 ? "wave" : "waves"}, but its line says ${list.map((m) => `"${m.raw} waves"`).join(" and ")}.`,
        `Name the stage's own count: each survive stage counts the waves cleared during it.`);
    }
    const valid = validCounts(spec);
    const most = Math.max(...regions.map((r) => r.waves!.count), pool);
    for (const m of mentions(spec)) {
      if (!wrong(m, valid, most)) continue;
      ctx.add("text.wave_count", m.path, `This text says "${m.text.slice(Math.max(0, m.start - 12), m.end + 6).trim()}", but the game's wave counts are ${[...new Set(regions.map((r) => r.waves!.count))].join(" and ")}.`,
        `Use the wave count of the region the text is about.`);
    }
  }
  if (!spec.open) checkBossAfterWaves(ctx);
  if (!spec.open) checkWaveRewards(ctx);
  if (!spec.open) checkGuarded(ctx);
  spec.quests.forEach((q, qi) => q.stages.forEach((s, si) => {
    if (s.objective.type !== "defend" || spec.open) return;
    const path = `quests[${qi}].stages[${si}].objective`;
    const target = spec.objects.find((x) => x.id === s.objective.ref);
    if (!spec.enemies.length) {
      ctx.add("quest.defend_unthreatened", `${path}.ref`, `Quest ${q.id} asks to defend ${s.objective.ref}, but the game has no enemies to attack it, so the stage cannot be lost.`,
        `Add enemies to the region of ${s.objective.ref}, or use another objective.`);
    } else if (target && target.type !== "pylon") {
      ctx.add("quest.defend_unthreatened", `${path}.ref`, `Quest ${q.id} asks to defend ${target.id}, a ${target.type}, which enemies cannot damage, so the stage cannot be lost.`,
        `Make ${target.id} a pylon.`, "warn");
    }
  }));
}

/**
 * A boss the quest names after survive stages in its region must not be fightable while the waves run
 * (issue #68). The top arena holds such a boss back until the last wave is cleared when its beat follows
 * the waves beat (worldgen top/arena.ts); any other order or layout puts it in the fight from the start.
 */
export function bossHeldForWaves(spec: GameSpec, regionId: string): boolean {
  const r = spec.regions.find((x) => x.id === regionId);
  if (!r?.boss || !r.waves || !r.enemies.length || r.layout !== "top_arena") return false;
  const w = r.beats.findIndex((b) => b.beat === "waves");
  const b = r.beats.findIndex((x) => x.beat === "boss");
  return w >= 0 && b > w;
}

function checkBossAfterWaves(ctx: Ctx): void {
  const spec = ctx.spec;
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    if (st.objective.type !== "defeat") return;
    const region = spec.regions.find((r) => r.boss === st.objective.ref);
    if (!region?.waves || !region.enemies.length) return;
    const survivesBefore = q.stages.slice(0, si).some((x) => x.objective.type === "survive");
    if (!survivesBefore || bossHeldForWaves(spec, region.id)) return;
    ctx.add("quest.boss_before_waves", `quests[${qi}].stages[${si}].objective`,
      `Quest ${q.id} asks to survive waves before defeating ${st.objective.ref}, but in ${region.id} the boss is in the fight from the start, so the player meets it during the first waves.`,
      `In ${region.id}'s beats put the boss beat after the waves beat (top_arena holds the boss back until the last wave is cleared).`);
  }));
}

const SUPPLIES = new Set(["heal", "ammo", "currency", "consumable", "food", "material", "block", "seed"]);

export function waveGifts(spec: Pick<GameSpec, "rules" | "items" | "objects">): { items: Map<string, number>; shows: Set<string> } {
  const items = new Map<string, number>();
  const shows = new Set<string>();
  const gift = (ref: string, n: number) => { if (ref && !items.has(ref)) items.set(ref, n); };
  const kind = new Map(spec.items.map((i) => [i.id, i.kind]));
  for (const r of spec.rules) {
    if (r.on !== "wave_cleared") continue;
    for (const a of r.do) {
      if (a.do === "give_item") gift(a.ref, r.n);
      if (a.do === "spawn_item" && !SUPPLIES.has(kind.get(a.ref) ?? "")) gift(a.ref, r.n);
      if (a.do !== "reveal") continue;
      const o = spec.objects.find((x) => x.id === a.ref && x.hidden && GIVING_OBJECTS.has(x.type));
      if (!o?.item || SUPPLIES.has(kind.get(o.item) ?? "")) continue;
      gift(o.item, r.n);
      shows.add(o.id);
    }
  }
  return { items, shows };
}

/** A wave's reward (an item a wave_cleared rule gives) that also lies in a chest can be had before the wave (issue #109). */
function checkWaveRewards(ctx: Ctx): void {
  const spec = ctx.spec;
  const { items: gifts } = waveGifts(spec);
  if (!gifts.size) return;
  const said = (item: string) => `${item} (given when wave ${gifts.get(item) || "any"} is cleared)`;
  spec.regions.forEach((r, ri) => r.beats.forEach((b, bi) => {
    if (b.beat !== "treasure" || !gifts.has(b.ref)) return;
    ctx.add("item.wave_and_chest", `regions[${ri}].beats[${bi}]`, `${said(b.ref)} is also a treasure in ${r.id}, so it can be picked up before the wave.`,
      `Remove the treasure beat; the wave rule is its source.`);
  }));
  spec.objects.forEach((o, oi) => {
    if (!o.item || o.hidden || !gifts.has(o.item) || !GIVING_OBJECTS.has(o.type)) return;
    ctx.add("item.wave_and_chest", `objects[${oi}].item`, `${said(o.item)} is also in ${o.id}, so it can be had before the wave.`,
      `Take the item out of ${o.id}; the wave rule is its source.`);
  });
}

/** Goal words that promise a defence. */
const GUARD_RE = /\b(guard|guards|guarding|defend|defends|defending|protect|protects|protecting|keep\b[^.]{0,40}\bsafe)\b/i;

/**
 * A defend game with nothing to defend (issue #69): the goal (goal sentence, tagline, twist or loop) says to guard
 * something, the game has pylons (the objects enemies can wear down), and no defend stage names one, so nothing
 * attacks them and nothing can be lost.
 */
export function unguarded(spec: GameSpec): { said: string; pylons: GameSpec["objects"] } | null {
  const pylons = spec.objects.filter((o) => o.type === "pylon");
  if (!pylons.length) return null;
  const said = [spec.text.goal, spec.meta.tagline, spec.brief.twist, spec.brief.loop].find((t) => t && GUARD_RE.test(t));
  if (!said) return null;
  const defended = new Set(spec.quests.flatMap((q) => q.stages).filter((s) => s.objective.type === "defend").map((s) => s.objective.ref));
  if (pylons.some((p) => defended.has(p.id))) return null;
  return { said, pylons };
}

function checkGuarded(ctx: Ctx): void {
  const spec = ctx.spec;
  const u = unguarded(spec);
  if (!u) return;
  const { said, pylons } = u;
  const i = spec.objects.indexOf(pylons[0]!);
  ctx.add("quest.unguarded", `objects[${i}]`,
    `The game says "${said.slice(0, 120)}", but no defend stage names ${pylons.map((p) => p.id).join(", ")}: nothing attacks them and the game cannot be lost by letting them fall.`,
    `Add a defend stage on one of them (objective defend, ref the pylon id) in the region where the waves run, or drop the promise to guard them.`);
}
