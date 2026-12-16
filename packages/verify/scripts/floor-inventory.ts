/**
 * Which stored games the side-view boss fairness fixes of stream G change (docs/feedback/streams/g-difficulty.md,
 * "The fairness floor's proof (tall bosses)"). Walks every stored bundle and fixture and prints, per side-view
 * boss, which fix can touch its fight:
 *
 * - height: the body harms only near the ground (harmBand: tall for the player's jump tier, grounded)
 * - width: ... and only near its middle (harmHalfWidth: also too wide for the player's run speed tier)
 * - fan: the fan gap, whenever the player has neither a dash nor a double jump at the volley (any size)
 * - bombs: bomb_lob marks moved in to what an arc reaches (any size, far targets only)
 * - stalk: a tall stalking boss with sweep_melee or shield_phase stops out of their reach
 *
 * "Dash/double jump at the boss" is "yes" when the player starts with it, "no" when the game has no way to
 * grant it, and "unknown" when an item or action grants it somewhere (whether before the boss is not derived).
 *
 *   pnpm --filter @gen/verify exec tsx scripts/floor-inventory.ts [--md]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { SIDE, t5 } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { bodyBand, bodyHalfWidth } from "@gen/sim/boss/helpers";
import { bossSize } from "@gen/sim/boss/machine";

const root = new URL("../../../", import.meta.url).pathname;
const ROOTS = ["packages/pipeline/smoke-results", "evals", "docs/study", "packages/verify/src/dynamic"];

/* eslint-disable @typescript-eslint/no-explicit-any */
type Spec = any;

function* jsonFiles(dir: string): Generator<string> {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return;
  }
  for (const n of names.sort()) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) yield* jsonFiles(p);
    else if (n.endsWith(".json")) yield p;
  }
}

/** docs/study: only the published bundles (data/ holds working copies and repros of the same games). */
const wanted = (p: string) => !p.includes("/docs/study/") || p.includes("/bundles/");

function* specsIn(o: unknown): Generator<Spec> {
  if (Array.isArray(o)) for (const v of o) yield* specsIn(v);
  else if (o && typeof o === "object") {
    const s = o as Spec;
    if (Array.isArray(s.bosses) && s.player && typeof s.player === "object" && s.meta && typeof s.meta === "object") yield s;
    for (const v of Object.values(s)) yield* specsIn(v);
  }
}

/** Does anything in the game grant `ability` (an ability item, or a grant_ability action anywhere)? */
function granted(s: Spec, ability: string): boolean {
  if ((s.items ?? []).some((i: Spec) => i.kind === "ability" && i.ref === ability)) return true;
  let found = false;
  const walk = (o: unknown) => {
    if (found || !o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach(walk);
    const a = o as Spec;
    if (a.do === "grant_ability" && a.ref === ability) found = true;
    Object.values(a).forEach(walk);
  };
  walk(s);
  return found;
}

const atBoss = (s: Spec, ability: string) => ((s.player.abilities ?? []).includes(ability) ? "yes" : granted(s, ability) ? "unknown" : "no");
const yn = (b: boolean) => (b ? "yes" : "");

interface Row {
  file: string;
  title: string;
  boss: string;
  scale: number;
  movement: string;
  flying: boolean;
  tiers: string;
  height: boolean;
  width: boolean;
  fan: string;
  bombs: boolean;
  stalk: boolean;
  dash: string;
  dj: string;
}

function rows(file: string, s: Spec): Row[] {
  if (s.meta.view !== "side") return [];
  const jump = t5(SIDE.jumpHeight, s.player.jump ?? 3);
  const run = t5(SIDE.runSpeed, s.player.speed ?? 3);
  const out: Row[] = [];
  for (const b of s.bosses) {
    const scale = b.look?.scale ?? 1;
    const [w, h] = bossSize(true, scale);
    const band = b.flying ? Infinity : bodyBand(h, jump);
    const pats = new Set<string>((b.phases ?? []).flatMap((ph: Spec) => (ph.attacks ?? []).map((a: Spec) => a.pattern)));
    const dash = atBoss(s, "dash");
    const dj = atBoss(s, "double_jump");
    // The fan gap is on whenever the player has neither at the volley.
    const fan = !pats.has("fan") ? "" : dash === "yes" || dj === "yes" ? "" : dash === "no" && dj === "no" ? "yes" : "unless dash or double jump picked up";
    out.push({
      file, title: s.meta.title ?? "", boss: b.id, scale, movement: b.movement, flying: !!b.flying, tiers: `${s.player.jump ?? 3}/${s.player.speed ?? 3}`,
      height: band !== Infinity,
      width: band !== Infinity && bodyHalfWidth(w, band, jump, run, SIDE.bodyW) !== Infinity,
      fan,
      bombs: pats.has("bomb_lob"),
      stalk: band !== Infinity && b.movement === "stalk" && (pats.has("sweep_melee") || pats.has("shield_phase")),
      dash, dj,
    });
  }
  return out;
}

const all: Row[] = [];
const seen = new Set<string>();
const add = (r: Row) => {
  const k = JSON.stringify(r);
  if (!seen.has(k)) {
    seen.add(k);
    all.push(r);
  }
};
for (const [id, s] of Object.entries(FIXTURES)) for (const r of rows(`packages/spec/src/fixtures/${id}.ts`, s)) add(r);
for (const top of ROOTS) {
  for (const p of jsonFiles(join(root, top))) {
    if (!wanted(p)) continue;
    let d: unknown;
    try {
      d = JSON.parse(readFileSync(p, "utf8"));
    } catch {
      continue;
    }
    for (const s of specsIn(d)) for (const r of rows(relative(root, p), s)) add(r);
  }
}

const touched = (r: Row) => r.height || r.width || !!r.fan || r.bombs || r.stalk;
const md = process.argv.includes("--md");
const list = md ? all.filter(touched) : all;
console.log("| File | Game | Boss | Scale | Movement | Body | Jump/speed tier | Height floor | Width floor | Fan gap | bomb_lob marks | Stalk distance | Dash at the boss | Double jump at the boss |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of list) {
  console.log(`| \`${r.file}\` | ${r.title} | ${r.boss} | ${r.scale} | ${r.movement} | ${r.flying ? "flying" : "ground"} | ${r.tiers} | ${yn(r.height)} | ${yn(r.width)} | ${r.fan} | ${r.bombs ? "far targets" : ""} | ${yn(r.stalk)} | ${r.dash} | ${r.dj} |`);
}
const count = (f: (r: Row) => boolean) => all.filter(f).length;
console.log("");
console.log(`Side-view bosses: ${all.length}; touched by any fix: ${count(touched)}. Height floor: ${count((r) => r.height)}; width floor: ${count((r) => r.width)}; fan gap for certain: ${count((r) => r.fan === "yes")}, if no dash or double jump is picked up first: ${count((r) => r.fan.startsWith("unless"))}; bomb_lob: ${count((r) => r.bombs)}; stalk distance: ${count((r) => r.stalk)}.`);
