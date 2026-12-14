/**
 * Static reading of one study game's shipped bundle: the "Read" step of the game study
 * (docs/feedback/streams/j-study.md).
 *
 *   node_modules/.bin/tsx scripts/study/inspect.ts <run-dir> [--static-only]
 *
 * Run from the repository root (any worktree). <run-dir> holds bundle.json (a GameBundle);
 * job.json, state.json and game.json from make.mjs add the ids, the prompt and the cost.
 * Wrap it in the machine gate when other agents run tests:
 * `scripts/heavy.sh node_modules/.bin/tsx scripts/study/inspect.ts …`.
 *
 * Writes <run-dir>/inspect.json and <run-dir>/inspect.md:
 * - the game's settings (title, view, render, camera, genre, family, seed, difficulty);
 * - verify() on the stored spec, twice: static only, and the full pipeline with its
 *   playtests (skipped with --static-only). The shipped spec already passed verify on the
 *   site, so whatever is reported now shipped anyway. VerifyOptions has no way to pass the
 *   bundle's balance in: the full run plays with the spec's own numbers and auto-balances
 *   again; its balance is shown next to the shipped one (botplay.ts plays with the shipped one);
 * - plainTextIssues on the text, and every player-facing string (the pipeline's text dump);
 * - regions or districts, quests or missions with every stage (objective, the engine's own
 *   instruction for it, timer, fail conditions, giver, reward), bosses, enemies, NPCs;
 * - the asset table: what each slot got, and the ones that look like fallbacks (node/assets.ts);
 * - world facts from buildWorld(spec, seed) and the generator's own checker (checkWorld,
 *   and checkOpenWorld's supply and reach for open worlds), and the mission plan.
 */
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createSim } from "../../packages/sim/src/index.ts";
import { buildWorld, checkWorld, checkOpenWorld } from "../../packages/worldgen/src/index.ts";
import type { GameSpec, Issue, VerifyReport } from "../../packages/spec/src/index.ts";
import { plainTextIssues, missionPlan } from "../../packages/verify/src/index.ts";
import { runVerify } from "../../packages/pipeline/src/adapters/verify.ts";
import { dumpText } from "../../packages/pipeline/scripts/text-dump.ts";
import { argv, kindOf, loadRun } from "./node/run-dir.ts";
import { assetTable, type AssetTable } from "./node/assets.ts";
import { code, table } from "./node/md.ts";

const { flag, positional } = argv();
const dirArg = positional[0];
if (!dirArg) {
  console.error("usage: inspect.ts <run-dir> [--static-only]");
  process.exit(2);
}
const repoRoot = resolve(import.meta.dirname, "..", "..");
const run = loadRun(dirArg);
const spec = run.spec;
const t0 = performance.now();
const log = (s: string) => console.log(s);
log(`${spec.meta.title}: ${kindOf(spec)}, seed ${run.seed}`);

/* -------------------------------------------------------------------- verify */

interface VerifyRun {
  ms: number;
  ok: boolean;
  issues: Issue[];
  playtests: VerifyReport["playtests"];
  balance: Record<string, number>;
  /** Top-level spec fields verify would change (its code-first fixes). */
  changed: string[];
  error?: string;
}

async function verifyRun(staticOnly: boolean): Promise<VerifyRun> {
  const t = performance.now();
  try {
    const { spec: fixed, report } = await runVerify(structuredClone(spec), staticOnly ? { staticOnly: true } : {});
    const changed = Object.keys(fixed).filter((k) => JSON.stringify((fixed as Record<string, unknown>)[k]) !== JSON.stringify((spec as Record<string, unknown>)[k]));
    return { ms: Math.round(performance.now() - t), ok: report.ok, issues: report.issues, playtests: report.playtests, balance: report.balance, changed };
  } catch (e) {
    return { ms: Math.round(performance.now() - t), ok: false, issues: [], playtests: [], balance: {}, changed: [], error: String((e as Error).stack ?? e).slice(0, 600) };
  }
}

const staticV = await verifyRun(true);
log(`verify (static): ok=${staticV.ok}, ${staticV.issues.length} issues in ${staticV.ms} ms`);
const fullV = flag("static-only") ? null : await verifyRun(false);
if (fullV) log(`verify (full): ok=${fullV.ok}, ${fullV.issues.length} issues, ${fullV.playtests.length} playtests in ${fullV.ms} ms`);

const plain = plainTextIssues(spec);

/* --------------------------------------------------------------------- world */

const world = buildWorld(spec, run.seed);
const check = checkWorld(spec, world);
const openCheck = spec.open && world.areas.open?.open ? checkOpenWorld(spec, world) : null;
const areas = Object.entries(world.areas).map(([id, a]) => ({
  id, region: a.regionId, view: a.view, w: a.w, h: a.h, rooms: a.rooms.length, spawns: a.spawns.length,
  byKind: a.spawns.reduce<Record<string, number>>((m, s) => ((m[s.kind] = (m[s.kind] ?? 0) + 1), m), {}),
  open: !!a.open,
}));
const openArea = world.areas.open?.open;
const openFacts = openArea ? {
  size: `${world.areas.open!.w} x ${world.areas.open!.h}`,
  districts: openArea.districts.length,
  pois: openArea.pois.length,
  poiKinds: openArea.pois.reduce<Record<string, number>>((m, p) => ((m[p.kind] = (m[p.kind] ?? 0) + 1), m), {}),
  buildings: openArea.buildings.length,
  roads: openArea.roads.nodes?.length ?? 0,
  interiors: areas.filter((a) => !a.open).length,
  climbs: openArea.climbs?.length ?? 0,
  secrets: openArea.secrets?.length ?? 0,
} : null;
const plan = spec.open ? missionPlan(spec) : null;

/* ------------------------------------------------- engine-written instructions */

/** The engine's instruction and target for every quest stage, read from a sim with the stage injected. */
function instructions(): Record<string, { instruction: string; target: string }[]> {
  const out: Record<string, { instruction: string; target: string }[]> = {};
  for (const q of spec.quests) {
    out[q.id] = q.stages.map((_, k) => {
      try {
        const sim = createSim({ spec, world, seed: run.seed, autostart: true, balance: run.balance });
        sim.inject({ quests: { [q.id]: k }, noTutorial: true });
        const v = sim.state.quests.find((x) => x.id === q.id);
        return { instruction: v?.instruction ?? "", target: v?.target ? `${v.target.label} (${v.target.area} ${Math.round(v.target.x)},${Math.round(v.target.y)})` : "" };
      } catch (e) {
        return { instruction: `(could not read: ${(e as Error).message.slice(0, 80)})`, target: "" };
      }
    });
  }
  return out;
}
const instr = instructions();

/* -------------------------------------------------------------------- assets */

let assets: AssetTable | { error: string };
try {
  assets = assetTable(spec, run.assets, repoRoot);
} catch (e) {
  assets = { error: String((e as Error).stack ?? e).slice(0, 600) };
}

/* -------------------------------------------------------------------- output */

const name = (id: string) => spec.npcs.find((n) => n.id === id)?.name ?? id;
const regionName = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
const gateText = (g: { kind: string; ref: string; n: number }) => `${g.kind}${g.ref ? ` ${g.ref}` : ""}${g.n > 1 ? ` x${g.n}` : ""}`;
const objText = (o: GameSpec["quests"][number]["stages"][number]["objective"]) => `${o.type} ${o.ref}${o.to ? ` -> ${o.to}` : ""}${o.n > 1 ? ` x${o.n}` : ""}`;

const json = {
  dir: run.dir, slug: run.slug, gameId: run.gameId, jobId: run.jobId, prompt: run.prompt, cost: run.cost, changes: run.changes,
  meta: { title: spec.meta.title, kind: kindOf(spec), view: spec.meta.view, render: spec.meta.render, camera: spec.meta.camera ?? null, genre: run.genre, family: spec.open?.family ?? null, size: spec.open?.size ?? null, seed: run.seed, difficulty: spec.meta.difficulty, minutes: spec.meta.minutes, mature: !!spec.meta.mature, themes: spec.meta.themes ?? [] },
  balance: run.balance,
  verify: { static: staticV, full: fullV },
  plainText: plain,
  world: { areas, check, openFacts, openCheck: openCheck ? { ok: openCheck.ok, issues: openCheck.issues, supply: openCheck.supply, reach: openCheck.reach } : null },
  plan: plan ? { won: plan.won, paced: plan.paced, complete: plan.complete, steps: plan.steps, missions: plan.missions.map((m) => ({ quest: m.quest, kind: m.kind, giver: m.giver, at: m.at, district: m.district, money: m.money })) } : null,
  instructions: instr,
  assets,
  wallMs: 0,
};

const md: string[] = [];
md.push(`# Inspect: ${spec.meta.title}`, "");
md.push(table(["", ""], [
  ["kind", kindOf(spec)], ["view / render / camera", `${spec.meta.view} / ${spec.meta.render} / ${spec.meta.camera ?? "(default)"}`],
  ["genre (sheet)", run.genre || "-"], ["open family / size", spec.open ? `${spec.open.family} / ${spec.open.size}` : "-"],
  ["seed (play page)", run.seed], ["difficulty / minutes", `${spec.meta.difficulty} / ${spec.meta.minutes}`],
  ["mature / themes", `${!!spec.meta.mature} / ${(spec.meta.themes ?? []).join(", ") || "-"}`],
  ["game / job", `${run.gameId || "-"} / ${run.jobId || "-"}`], ["cost", run.cost !== undefined ? `$${run.cost.toFixed(2)}` : "-"],
  ["shipped balance", JSON.stringify(run.balance)], ["tagline", spec.meta.tagline], ["goal", spec.text.goal],
], 400));
if (run.prompt) md.push(`Prompt: ${run.prompt}`, "");
if (run.changes.length) md.push("What the build changed:", "", ...run.changes.map((c) => `- ${c}`), "");

// At a glance.
const sev = (v: VerifyRun | null, s: string) => v ? v.issues.filter((i) => i.severity === s && !i.fixed).length : 0;
const at = AssetCounts();
md.push("## At a glance", "");
md.push(`- Verify now, static: ${staticV.ok ? "ok" : "NOT ok"}; ${sev(staticV, "error")} errors, ${sev(staticV, "warn")} warnings, ${staticV.issues.filter((i) => i.fixed).length} code fixes it would apply${staticV.changed.length ? ` (changes ${staticV.changed.join(", ")})` : ""}.`);
if (fullV) md.push(`- Verify now, full: ${fullV.ok ? "ok" : "NOT ok"}; ${sev(fullV, "error")} errors, ${sev(fullV, "warn")} warnings; ${fullV.playtests.filter((p) => p.outcome === "won").length}/${fullV.playtests.length} playtests won; balance found ${JSON.stringify(fullV.balance)} (shipped ${JSON.stringify(run.balance)}).`);
md.push(`- Plain-text issues: ${plain.length}${plain.length ? ` (${[...new Set(plain.map((p) => p.code))].join(", ")})` : ""}.`);
md.push(`- World check: ${check.ok ? "ok" : `${check.issues.length} issues (${[...new Set(check.issues.map((i) => i.kind))].join(", ")})`}.`);
if (plan) md.push(`- Mission plan: ${plan.won ? "a winning path" : "NO winning path"}; ${plan.missions.length} missions on it.`);
md.push(`- Assets: ${at}`, "");

function AssetCounts(): string {
  if ("error" in assets) return `table failed: ${assets.error.split("\n")[0]}`;
  const c = assets.counts;
  const kinds = new Map<string, number>();
  for (const r of assets.rows) for (const f of r.flags) kinds.set(f.replace(/ \(.*$/, "").replace(/^shared with .*/, "shared").replace(/^kind: .*/, "kind"), (kinds.get(f.replace(/ \(.*$/, "").replace(/^shared with .*/, "shared").replace(/^kind: .*/, "kind")) ?? 0) + 1);
  return `${c.slots} slots, ${c.generated} generated, ${c.missing} missing, ${c.flagged} flagged (${[...kinds.entries()].map(([k, n]) => `${k} ${n}`).join(", ") || "none"}).`;
}

function issueTable(v: VerifyRun) {
  const order = { error: 0, warn: 1, info: 2 } as const;
  const rows = [...v.issues].sort((a, b) => order[a.severity] - order[b.severity]).map((i) => [i.severity, i.code, i.fixed ? "fixed" : "", i.path, i.message, i.hint ?? ""]);
  return table(["severity", "code", "fixed", "path", "message", "hint"], rows, 300);
}
md.push("## Verify, static only", "", `${staticV.ms} ms. ${staticV.error ? `**Threw:** ${staticV.error}` : ""}`, "", issueTable(staticV));
if (fullV) {
  md.push("## Verify, full (re-run now)", "", `${fullV.ms} ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). ${fullV.error ? `**Threw:** ${fullV.error}` : ""}`, "");
  md.push(table(["seed", "skill", "outcome", "seconds", "deaths", "quests done", "stuck"], fullV.playtests.map((p) => [p.seed, p.skill, p.outcome, p.seconds, p.deaths, p.questsDone.join(", "), p.stuck ? `${p.stuck.area} ${p.stuck.x},${p.stuck.y}: ${p.stuck.objective}: ${p.stuck.note}` : ""]), 300));
  md.push(issueTable(fullV));
}
md.push("## Plain-text issues", "", table(["code", "path", "message", "hint"], plain.map((p) => [p.code, p.path, p.message, p.hint]), 300));

md.push("## World", "", `buildWorld(spec, ${run.seed}): ${areas.length} areas. Checker: ${check.ok ? "ok" : "issues below"}.`, "");
if (openFacts) md.push(table(["", ""], Object.entries(openFacts).map(([k, v]) => [k, v])));
md.push(table(["area", "region", "view", "size", "rooms", "spawns"], areas.map((a) => [a.id, a.region, a.view, `${a.w}x${a.h}`, a.rooms, Object.entries(a.byKind).map(([k, n]) => `${k} ${n}`).join(", ")])));
if (check.issues.length) md.push("World checker issues:", "", table(["area", "kind", "what"], check.issues.map((i) => [i.area, i.kind, i.what]), 300));
if (openCheck) {
  md.push(`Open-world reach: ${openCheck.reach.closed} tiles reachable with every gate closed, ${openCheck.reach.open} with gates opened.`, "");
  if (openCheck.supply.length) md.push("Block supply against estimated demand:", "", table(Object.keys(openCheck.supply[0]!), openCheck.supply.map((s) => Object.values(s))));
}

md.push(spec.open ? "## Districts" : "## Regions", "");
md.push(table(["region", "layout / biome", "difficulty", "connections (gate)", "enemies (weight)", "boss", "landmarks", spec.open ? "district" : "beats"], spec.regions.map((r) => [
  `${r.name} (${r.id})${r.id === spec.start ? " START" : ""}`, `${r.layout} / ${r.biome}`, r.difficulty,
  r.connections.map((c) => `${c.to}${c.gate ? ` [${gateText(c.gate)}]` : ""}`).join(", "),
  r.enemies.map((e) => `${e.enemy} ${e.weight}${e.when && e.when !== "any" ? ` ${e.when}` : ""}`).join(", "), r.boss,
  r.landmarks.map((l) => l.id).join(", "),
  spec.open ? (r.district ? `${r.district.style}, density ${r.district.density}, traffic ${r.district.traffic}, peds ${r.district.peds}${r.district.safe ? ", safe" : ""}${r.district.turf ? `, turf ${r.district.turf}` : ""}` : "") : r.beats.map((b) => b.beat).join(" > "),
]), 300));

md.push(spec.open ? "## Missions and quests" : "## Quests", "");
if (plan) md.push(`Mission plan: ${plan.won ? "won" : "no winning path"} (${plan.paced ? "paced" : "ordinary"}${plan.complete ? "" : ", incomplete"}); order: ${plan.missions.map((m) => m.quest).join(" > ")}.`, "");
for (const q of spec.quests) {
  const m = q.mission;
  md.push(`### ${q.title} (${q.id})`, "", [
    m ? `${m.kind} mission${m.act ? `, act ${m.act}` : ""}, from ${m.giver ? name(m.giver) : m.at ? `place ${m.at}` : "-"}, reward tier ${m.reward}${m.repeat ? ", repeatable" : ""}${m.requires.length ? `, requires ${m.requires.map(gateText).join(" & ")}` : ""}${m.rep.length ? `, rep ${m.rep.map((r) => `${r.faction} ${r.n > 0 ? "+" : ""}${r.n}`).join(", ")}` : ""}.` : `${q.main ? "main" : "side"} quest${q.auto ? ", starts by itself" : ""}${q.next ? `, then ${q.next}` : ""}.`,
    q.desc ? ` ${q.desc}` : "",
  ].join(""), "");
  md.push(table(["#", "objective", "stage text (model)", "engine instruction", "target", "timer", "fail"], q.stages.map((s, k) => [
    k + 1, objText(s.objective), s.text, instr[q.id]?.[k]?.instruction ?? "", instr[q.id]?.[k]?.target ?? "", s.timer ?? "", (s.fail ?? []).map((f) => `${f.kind}${f.ref ? ` ${f.ref}` : ""}${f.n ? ` ${f.n}` : ""}`).join(", "),
  ]), 200));
}

md.push("## Bosses", "", table(["boss", "title", "region", "toughness", "movement", "phases: attacks"], spec.bosses.map((b) => [
  `${b.name} (${b.id})`, b.title, spec.regions.filter((r) => r.boss === b.id).map((r) => r.id).join(", ") || spec.quests.filter((q) => q.stages.some((s) => s.objective.ref === b.id)).map((q) => `quest ${q.id}`).join(", ") || "-",
  b.toughness, b.movement, b.phases.map((p, i) => `${i + 1} (to ${p.untilHpPct}%): ${p.attacks.map((a) => `${a.pattern} p${a.power}s${a.speed}`).join(", ")}`).join("; "),
]), 300));
md.push("## Enemies", "", table(["enemy", "archetype", "toughness / speed / power", "element", "faction", "regions"], spec.enemies.map((e) => [
  `${e.name} (${e.id})`, e.archetype, `${e.toughness} / ${e.speed} / ${e.power}`, e.element, e.faction ?? "", spec.regions.filter((r) => r.enemies.some((x) => x.enemy === e.id)).map((r) => r.id).join(", "),
])));
md.push("## People", "", table(["npc", "role", "region", "dialogue", "shop", "gives missions"], spec.npcs.map((n) => [
  `${n.name} (${n.id})`, n.role, regionName(n.region), n.dialogue, n.shop.map((s) => `${s.item} ${s.price}`).join(", "), spec.quests.filter((q) => q.mission?.giver === n.id).map((q) => q.id).join(", "),
]), 200));

md.push("## Assets", "");
if ("error" in assets) md.push(`Asset table failed: ${assets.error}`, "");
else {
  md.push(`${AssetCounts()} Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.`, "");
  const flagged = assets.rows.filter((r) => r.flags.length);
  md.push("### Flagged slots", "", table(["slot", "for", "asset", "source", "hue", "text", "best", "flags"], flagged.map((r) => [r.slot, r.what, `${r.asset}${r.assetName ? ` (${r.assetName})` : ""}`, r.source, r.hue ?? "", r.textScore ?? "", r.best ? `${r.best.id} ${r.best.text}` : "", r.flags.join("; ")]), 200));
  const ent = assets.rows.filter((r) => !r.flags.length && /^(player|npc|boss|enemy|vehicle|creature|ped|weapon|item):?/.test(r.slot));
  md.push("### Other entity slots", "", table(["slot", "for", "asset", "source", "hue", "text"], ent.map((r) => [r.slot, r.what, `${r.asset}${r.assetName ? ` (${r.assetName})` : ""}`, r.source, r.hue ?? "", r.textScore ?? ""])));
  const worldRows = assets.rows.filter((r) => !r.flags.length && !ent.includes(r));
  md.push(`### World slots (${worldRows.length} unflagged)`, "", table(["slot", "asset", "alts"], worldRows.map((r) => [r.slot, `${r.asset}${r.assetName ? ` (${r.assetName})` : ""}`, r.alts])));
  if (assets.extra.length) md.push(`Bundle slots the need list does not name (${assets.extra.length}): ${assets.extra.slice(0, 60).join(", ")}${assets.extra.length > 60 ? ", …" : ""}`, "");
}

md.push("## Player-facing text", "", "Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.", "");
md.push(code(dumpText(spec).replace(/^# .*\n/, "")));

json.wallMs = Math.round(performance.now() - t0);
writeFileSync(join(run.dir, "inspect.json"), JSON.stringify(json, null, 1));
writeFileSync(join(run.dir, "inspect.md"), md.join("\n") + "\n");
log(`wrote ${join(run.dir, "inspect.md")} and inspect.json in ${Math.round(json.wallMs / 1000)}s`);
