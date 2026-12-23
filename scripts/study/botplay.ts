import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { specHash, saveKey } from "../../packages/runtime/src/player/saves.ts";
import type { GameSpec } from "../../packages/spec/src/index.ts";
import { argv, kindOf, loadRun } from "./node/run-dir.ts";
import { patchBots } from "./node/tap.ts";
import { playRegional, type RegionalRun, type Skill } from "./node/regional.ts";
import { playOpen, type MissionRun, type OpenReport } from "./node/open.ts";
import { code, mmss, table } from "./node/md.ts";

const { opt, flag, positional } = argv();
const dirArg = positional[0];
if (!dirArg) {
  console.error("usage: botplay.ts <run-dir> [--seeds 1,2] [--skills low,mid,high] [--wall s] [--ladder-wall s] [--boss-attempts n] [--no-extras]");
  process.exit(2);
}
const run = loadRun(dirArg);
const spec = run.spec;
const open = !!spec.open;
const extraSeeds = (opt("seeds") ?? (open ? "" : "1,2")).split(",").filter(Boolean).map(Number);
const seeds = [run.seed, ...extraSeeds.filter((s) => s !== run.seed)];
const skills = (opt("skills") ?? "low,mid,high").split(",").filter(Boolean) as Skill[];
const wallMs = Number(opt("wall") ?? (open ? 180 : 300)) * 1000;
const t0 = performance.now();
patchBots();
const hash = specHash(run.rawSpec as GameSpec);
const slotKey = saveKey(spec, run.gameId);
const log = (s: string) => console.log(s);
log(`${spec.meta.title}: ${kindOf(spec)}, play-page seed ${run.seed}, balance ${JSON.stringify(run.balance)}`);

const statesDir = join(run.dir, "states");
const written = new Set<string>();
function writeState(s: { key: string; tick: number; label: string; save: string; quest: string; stage: number; seed: number; from: string; start?: { injection: unknown }; placement?: unknown }): string {
  if (s.seed !== run.seed) return "";
  mkdirSync(statesDir, { recursive: true });
  let name = s.key;
  if (written.has(name)) name = `${s.key}~${s.from}`;
  if (written.has(name)) return `states/${name}.json`;
  written.add(name);
  const file = `states/${name}.json`;
  writeFileSync(join(run.dir, file), JSON.stringify({
    format: "gen-study-state/1",
    game: { id: run.gameId, version: run.version, seed: run.seed, specHash: hash, title: spec.meta.title },
    quest: s.quest, stage: s.stage, label: s.label, tick: s.tick, from: s.from, saveKey: slotKey,
    ...(s.start ? { injection: s.start.injection, placement: s.placement } : {}),
    sim: s.save,
  }));
  return file;
}

const md: string[] = [];
const head = (title: string) => md.push(`# Bot play: ${spec.meta.title}`, "", `${kindOf(spec)}. Game ${run.gameId || "-"}, job ${run.jobId || "-"}, play-page seed ${run.seed}, balance ${JSON.stringify(run.balance)}. ${title}`, "");

let out: Record<string, unknown>;
if (!open) {
  const runs: RegionalRun[] = [];
  const traces = join(run.dir, "traces");
  mkdirSync(traces, { recursive: true });
  playRegional(spec, { seeds, skills, wallMs, balance: run.balance, bossAttempts: Number(opt("boss-attempts") ?? 2), liveSeed: run.seed }, (r, trace) => {
    const file = `traces/${r.skill}-s${r.seed}.jsonl`;
    writeFileSync(join(run.dir, file), trace.map((p) => JSON.stringify(p)).join("\n") + "\n");
    r.trace = { file, points: trace.length };
    const saves = r.saves ?? [];
    delete r.saves;
    const states = saves.map((s) => writeState({ ...s, quest: "", stage: 0, seed: r.seed, from: "play" }));
    runs.push({ ...r, ...(states.length ? { states } : {}) } as RegionalRun);
    log(`seed ${r.seed}${r.liveSeed ? "*" : ""} ${r.skill}: ${r.outcome} after ${r.seconds}s, ${r.deaths} deaths, ${r.damageTaken} damage, quests ${r.questsDone.length}/${r.questsTotal}, ${r.wallMs} ms${r.stuck ? ` | stuck in ${r.stuck.where}: ${r.stuck.note}` : ""}`);
  });
  out = { kind: "regional", title: spec.meta.title, gameId: run.gameId, seed: run.seed, balance: run.balance, runs, wallMs: Math.round(performance.now() - t0) };
  regionalMd(runs);
} else {
  const rep = playOpen(spec, {
    seeds, liveSeed: run.seed, balance: run.balance, wallMs, ladderWallMs: Number(opt("ladder-wall") ?? 900) * 1000, extras: !flag("no-extras"),
    writeState: (s) => writeState(s), progress: log,
  });
  out = { kind: "open", title: spec.meta.title, gameId: run.gameId, seed: run.seed, balance: run.balance, ...rep, wallMs: Math.round(performance.now() - t0) };
  openMd(rep);
}
writeFileSync(join(run.dir, "botplay.json"), JSON.stringify(out, null, 1));
writeFileSync(join(run.dir, "botplay.md"), md.join("\n") + "\n");
log(`wrote ${join(run.dir, "botplay.md")} and botplay.json in ${Math.round((performance.now() - t0) / 1000)}s`);

function deathRows(ds: { t: number; area: string; region: string; x: number; y: number; by: string; text: string; doing: string; mission?: string; where?: string }[]) {
  return table(["t", "where", "nearest threat when last hurt", "doing", "death text"], ds.map((d) => [mmss(d.t), d.where ?? `${d.region} (${d.area} at ${d.x},${d.y})`, d.by, d.mission ? `${d.mission}: ${d.doing}` : d.doing, d.text]), 120);
}

function regionalMd(runs: RegionalRun[]) {
  head(`${runs.length} full playthroughs (${skills.join(", ")} skill on seeds ${seeds.join(", ")}; * is the play page's seed). Wall cap ${wallMs / 1000}s each.`);
  md.push("## Runs", "");
  md.push(table(["seed", "skill", "outcome", "sim time", "deaths", "damage", "kills", "quests", "bosses won", "wall ms", "stuck / note"],
    runs.map((r) => [`${r.seed}${r.liveSeed ? "*" : ""}`, r.skill, r.outcome, `${mmss(r.seconds)} (cap ${mmss(r.cap)})`, r.deaths, r.damageTaken, r.kills, `${r.questsDone.length}/${r.questsTotal}`,
      `${r.bosses.filter((b) => b.won).length}/${spec.bosses.length}`, r.wallMs, r.stuck ? `${r.stuck.where}: ${r.stuck.note}` : r.error ?? ""])));
  const notWon = runs.filter((r) => r.outcome !== "won");
  const live = runs.filter((r) => r.liveSeed);
  md.push(`**Headline:** on the play page's seed ${live.filter((r) => r.outcome === "won").length} of ${live.length} skills won (${live.map((r) => `${r.skill} ${r.outcome} in ${mmss(r.seconds)}, ${r.deaths} deaths`).join("; ")}). Over all seeds ${runs.length - notWon.length} of ${runs.length} runs won${notWon.length ? `; not won: ${notWon.map((r) => `${r.skill}/s${r.seed} ${r.outcome}`).join(", ")}` : ""}. Deaths over all runs: ${runs.reduce((a, r) => a + r.deaths, 0)}. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.`, "");
  const by = new Map<string, number>();
  for (const r of runs) for (const d of r.deathsAt) by.set(d.where.split(" at ")[0]!, (by.get(d.where.split(" at ")[0]!) ?? 0) + 1);
  if (by.size) md.push("Deaths by place over all runs: " + [...by.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ") + ".", "");
  for (const r of runs) {
    md.push(`## Seed ${r.seed}${r.liveSeed ? " (play page)" : ""}, ${r.skill} skill: ${r.outcome}`, "");
    md.push(`${mmss(r.seconds)} of play, ${r.deaths} deaths, ${r.damageTaken} damage taken, ${r.kills} kills, quests done: ${r.questsDone.join(", ") || "none"}. Trace: ${r.trace?.file} (${r.trace?.points} points).`, "");
    md.push("Regions in the order first entered:", "", table(["region", "seconds", "damage", "% of max hp", "deaths"], r.regions.map((g) => [`${g.name} (${g.id})`, g.seconds, g.damage, g.damagePct, g.deaths])));
    if (r.bosses.length) md.push("Bosses:", "", table(["boss", "won", "seconds", "hp lost %", "attempts"], r.bosses.map((b) => [`${b.name} (${b.id})`, b.won, b.seconds, b.hpLostPct, b.attempts])));
    const missed = spec.bosses.filter((b) => !r.bosses.some((x) => x.id === b.id));
    if (missed.length) md.push(`Bosses never met: ${missed.map((b) => b.name).join(", ")}.`, "");
    if (r.deathsAt.length) md.push("Deaths:", "", deathRows(r.deathsAt));
    if (r.stuck) md.push(`**Stuck** in ${r.stuck.where} (${r.stuck.area} at ${r.stuck.x},${r.stuck.y}) on "${r.stuck.objective}": ${r.stuck.note}`, "");
    if (r.error) md.push(`**Error:** ${r.error}`, "");
    if (r.log?.length) md.push("Last decision-log lines:", "", code(r.log.join("\n")));
    const st = (r as RegionalRun & { states?: string[] }).states;
    if (st?.length) md.push(`States saved: ${st.join(", ")}.`, "");
  }
}

function unseen(r: MissionRun): number[] {
  const seen = new Set(r.stages.map((s) => s.stage));
  const last = r.outcome === "done" ? r.stageCount : Math.max(0, ...seen);
  return Array.from({ length: last }, (_, i) => i + 1).filter((n) => !seen.has(n));
}

function missionRow(r: MissionRun) {
  const seen = r.stages.map((s) => s.stage);
  const stage = `${seen.join(",") || "none"} of ${r.stageCount}`;
  return [r.quest + (r.replay ? " (replay)" : ""), r.kind, r.from, r.outcome, `${r.seconds}s / ${r.cap}s`, r.cpuMs, r.retries, r.deaths, r.drove, stage,
    [r.stuck ? `${r.stuck.objective}: ${r.stuck.note}` : r.error ?? "", r.note ? `NOTE: ${r.note}` : ""].filter(Boolean).join(" ")];
}

function openMd(rep: OpenReport) {
  head(`Story missions chained in story order, then side missions and activities from their starts. Wall cap ${wallMs / 1000}s per mission.`);
  md.push(`Plan: ${rep.plan.won ? "a winning path exists" : "**no winning path**"} (${rep.plan.paced ? "paced" : "ordinary"} search${rep.plan.complete ? "" : ", incomplete"}), ${rep.plan.steps} steps; missions on the plan: ${rep.plan.missions.join(", ")}.`, "");
  const story = rep.runs.filter((r) => r.kind === "story" || r.kind === "finale");
  const extra = rep.runs.filter((r) => !(r.kind === "story" || r.kind === "finale"));
  const storyQuests = [...new Set(story.map((r) => r.quest))];
  const passed = storyQuests.filter((q) => story.some((r) => r.quest === q && r.outcome === "done"));
  const chainBroke = story.find((r) => !r.replay && r.outcome !== "done");
  md.push(`**Headline:** story ${passed.length}/${storyQuests.length} missions passed${chainBroke ? `; the chain first broke at ${chainBroke.quest} (${chainBroke.outcome})` : ", the whole chain in one go"}; side ${extra.filter((r) => r.outcome === "done").length}/${extra.length} passed. Deaths: ${rep.runs.reduce((a, r) => a + r.deaths, 0)}. Traffic: ${rep.traffic.cars ? `${Math.round(rep.traffic.share * 100)}% of ${rep.traffic.cars} driven-car samples moving` : "no driven cars sampled"}.`, "");
  md.push("## Missions", "", "`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).", "");
  md.push(table(["mission", "kind", "from", "outcome", "sim time / cap", "cpu ms", "retries", "deaths", "drove s", "stages seen", "stuck / note"], rep.runs.map(missionRow), 200));
  if (rep.unstarted.length) md.push("Not played (no start): " + rep.unstarted.map((u) => `${u.quest} (${u.why})`).join("; "), "");
  if (rep.ladder) {
    const l = rep.ladder;
    md.push("## Survival ladder", "", `From a fresh start through the story until every tool tier is held: **${l.capped ? "cap" : l.outcome}** after ${l.seconds}s (${l.wallMs} ms wall). Tiers ${l.tiers.join(" > ")}; reached ${l.reached.map((t) => `${t} at ${l.at[t]}s`).join(", ") || "none"}; missions passed on the way: ${l.missions.join(", ") || "none"}.`, "");
    if (l.stuck) md.push(`Stuck: ${l.stuck.objective}: ${l.stuck.note} (${l.stuck.area} at ${l.stuck.x},${l.stuck.y})`, "");
    if (l.log.length) md.push(code(l.log.join("\n")));
  } else if (rep.ladder === null) md.push("Survival ladder: no tool tiers to climb.", "");
  if (rep.escapes.length) {
    md.push("## Escape probes", "", table(["stars", "outrun only", "outcome", "seconds", "stuck"], rep.escapes.map((e) => [e.stars, e.outrun, e.outcome, e.seconds, e.stuck ? `${e.stuck.objective}: ${e.stuck.note}` : ""])));
  }
  md.push("## Each mission", "");
  for (const r of rep.runs) {
    md.push(`### ${r.title} (${r.quest}, ${r.kind}${r.replay ? ", replayed from the plan" : ""}): ${r.outcome}`, "");
    if (r.note) md.push(`Note: ${r.note}.`, "");
    if (r.stages.length) md.push(table(["stage", "began at s", "instruction", "retries"], r.stages.map((s) => [`${s.stage}/${r.stageCount}`, s.at, s.instruction, s.retries ?? 0]), 200));
    else md.push("No stage began (the mission was never taken).", "");
    const skipped = r.stages.length ? unseen(r) : [];
    if (skipped.length) md.push(`Stages never seen active: ${skipped.join(", ")} (${r.outcome === "done" ? "each passed the tick it began: its objective already held" : "passed the tick they began"}).`, "");
    if (r.deathsAt.length) md.push("Deaths:", "", deathRows(r.deathsAt));
    if (r.stuck) md.push(`**${r.outcome}** at ${r.stuck.district || "?"} (${r.stuck.area} at ${r.stuck.x},${r.stuck.y}) while "${r.stuck.objective}": ${r.stuck.note}`, "");
    if (r.error) md.push(`Error: ${r.error}`, "");
    if (r.log?.length) md.push("Last decision-log lines:", "", code(r.log.join("\n")));
    if (r.states.filter(Boolean).length) md.push(`States: ${r.states.filter(Boolean).join(", ")}`, "");
  }
  md.push("## Loading a state in the real player", "", "See the header of scripts/study/botplay.ts. In short, on the game's play page:", "",
    code("const p = document.querySelector('[data-gen-player]').__genPlayer;\nconst st = /* states/<file>.json */;\np.sim.load(st.sim);\np.loaded();"));
}
