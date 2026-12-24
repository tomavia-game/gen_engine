/**
 * A regional game that promises no fighting places no enemy (#127): every regional enemy, guards
 * included, can hurt the unarmed player, so the only answer would be to dash past. Each region's
 * enemy mix is emptied and rules stop spawning enemies; `dropUnplaced` then takes out the entries
 * nothing names any more, with the lines that spoke of them. Hazards (tiles) stay: they are plainly hazards. Open worlds are
 * not touched. Called by compile and by the ladder's peace repair (stages/promises.ts).
 */
import type { GameSpec } from "@gen/spec";
import { mechanicPromiseHits, nameForms, presentEnemyKinds } from "@gen/verify";
import { guardsKept, hurtingEnemies } from "@gen/verify/peace-enemies";
import { usedEnemies } from "@gen/verify/structure";
import { repairMechanicPromises } from "../text/mechanics";
import { fallback } from "../text/stale";

/** How the creator's line about this repair opens (stages/repair.ts picks it up by these words). */
export const CALM_LINE = "You asked for no fighting:";
/** The creator's line when a stealth game keeps its guards. */
export const GUARD_LINE = "Guards can still hurt you if they catch you: sneaking past them is the game.";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** The creator's line: "You asked for no fighting: the Bell Hound and four other creatures that could hurt you were taken out." */
export function calmLine(names: string[]): string {
  const [first, ...rest] = names;
  if (!first) return "";
  const others = rest.length ? ` and ${WORDS[rest.length] ?? rest.length} other ${rest.length === 1 ? "creature" : "creatures"}` : "";
  return `${CALM_LINE} the ${first}${others} that could hurt you ${rest.length ? "were" : "was"} taken out.`;
}

export function calmPeace(spec: GameSpec, log: (msg: string) => void): void {
  const hurting = hurtingEnemies(spec);
  if (!hurting.length) return;
  const names = [...new Set(hurting.map((h) => h.enemy))].map((id) => spec.enemies.find((e) => e.id === id)?.name ?? id);
  // An item a quest or a gate needs that only these enemies dropped goes into a chest where they stood.
  const needed = new Set<string>();
  for (const q of spec.quests) for (const st of q.stages) if (st.objective.type === "collect" || st.objective.type === "deliver") needed.add(st.objective.ref);
  for (const r of spec.regions) for (const c of r.connections ?? []) if (c.gate && (c.gate.kind === "items" || c.gate.kind === "key")) needed.add(c.gate.ref);
  for (const o of spec.objects) if (o.gate && (o.gate.kind === "items" || o.gate.kind === "key")) needed.add(o.gate.ref);
  const placed = new Set<string>([
    ...spec.regions.flatMap((r) => r.beats.filter((b) => b.beat === "treasure" || b.beat === "secret").map((b) => b.ref)),
    ...spec.objects.map((o) => o.item).filter(Boolean),
    ...(spec.player.items ?? []).map((i) => i.item),
  ]);
  const gone = new Set(hurting.map((h) => h.enemy));
  for (const r of spec.regions) {
    const out = r.enemies.filter((e) => gone.has(e.enemy));
    if (!out.length) continue;
    for (const { enemy } of out) {
      for (const d of spec.enemies.find((e) => e.id === enemy)?.drops ?? []) {
        if (!needed.has(d.item) || placed.has(d.item)) continue;
        r.beats.push({ beat: "treasure", ref: d.item });
        placed.add(d.item);
        log(`item ${d.item}: now in a chest in ${r.id}, because only fighting ${enemy} gave it`);
      }
    }
    log(`region ${r.id}: no fighting promised; its enemies (${out.map((e) => e.enemy).join(", ")}) were taken out`);
    r.enemies = r.enemies.filter((e) => !gone.has(e.enemy));
  }
  const strip = (arr: { do: string }[] | undefined) => {
    if (!arr) return;
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i]!.do === "spawn_enemy" && gone.has((arr[i] as { ref?: string }).ref ?? "")) { arr.splice(i, 1); log("a spawn_enemy action was removed: no fighting promised"); }
  };
  for (const r of spec.rules) strip(r.do);
  for (const q of spec.quests) for (const st of q.stages) { strip(st.then); strip(st.begin); }
  for (const q of spec.quests) strip(q.rewards);
  for (const d of spec.dialogues) for (const n of d.nodes) { strip(n.do); for (const c of n.choices ?? []) strip(c.do); }
  spec.rules = spec.rules.filter((r) => r.do.length > 0);
  log(calmLine(names));
  if (guardsKept(spec) && spec.regions.some((r) => r.enemies.length)) log(GUARD_LINE);
}

function namesPlacedEnemy(spec: GameSpec, sentence: string): boolean {
  const placed = presentEnemyKinds(spec);
  return spec.enemies.some((e) => placed.has(e.id) && nameForms(e.name).some((f) => sentence.includes(f.trim().replace(/^the\s+/i, ""))));
}

export function dropUnplaced(spec: GameSpec, log: (msg: string) => void): void {
  if (spec.open) return;
  const used = usedEnemies(spec);
  if (spec.enemies.every((e) => used.has(e.id))) return;
  const untrue = mechanicPromiseHits(spec).filter((h) => h.kind === "enemy" && h.certain);
  if (untrue.length) {
    const world = untrue.some((h) => namesPlacedEnemy(spec, h.sentence)) ? undefined : null;
    for (const line of repairMechanicPromises(spec, fallback, world, new Set(["enemy"])).rewrites) log(line);
  }
  const said = new Set(mechanicPromiseHits(spec).filter((h) => h.kind === "enemy").map((h) => h.claim));
  for (;;) {
    const gone = spec.enemies.find((e) => !used.has(e.id) && !said.has(e.name) && !JSON.stringify({ ...spec, enemies: spec.enemies.filter((x) => x.id !== e.id) }).includes(`"${e.id}"`));
    if (!gone) return;
    spec.enemies = spec.enemies.filter((e) => e.id !== gone.id);
    log(`enemy ${gone.id}: removed, nothing in the game places it`);
  }
}
