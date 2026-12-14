// report.md (and report.json) for play-live.mjs: the run in order, the findings, the totals.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { sizeLines } from "./size.mjs";

const cell = (t) => String(t ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

export function writeReport(run, out) {
  const s = run.lastSnap;
  const firstTick = run.firstTick ?? s?.tick ?? 0;
  // A run over several saved states: each state has its own clock, so the time played is their sum (the
  // last one up to where the run stopped).
  const segs = run.segments ?? [];
  for (const g of segs) if (g.endTick === undefined && s && g.startTick !== undefined) g.sim = +((s.tick - g.startTick) / 60).toFixed(1);
  const simSec = segs.length ? segs.reduce((a, g) => a + (g.sim ?? 0), 0) : s ? (s.tick - firstTick) / 60 : 0;
  const wall = (run.wallMs ?? 0) / 1000;
  const dom = [...run.dom.values()];
  const questsDone = s?.quests?.filter((q) => q.state === "done").length ?? 0;
  const firstInjection = run.injected.find((i) => !i.state);
  const ending = run.beats.find((b) => /^ending_/.test(b.beat));
  const end = run.ending;
  const L = [];
  L.push(`# Live playthrough: ${run.gameTitle || run.title || run.gameId}`);
  L.push("");
  L.push(`- Page: ${run.url.replace(/\?.*$/, "")} (game ${run.gameId})`);
  L.push(`- View: ${run.view}${run.open ? `, open world (${run.family})` : ""}; renderer ${run.renderers.map((r) => r.kind + (r.fallback ? " (fallback)" : "")).join(" -> ") || "?"}; camera ${run.camera}; size ${run.size}${run.playSize ? ` (played at ${run.playSize})` : ""}${run.touch ? " (touch)" : ""}`);
  if (run.bindings) L.push(`- Key bindings (${run.bindings.source}): ${Object.keys(run.bindings.changed).length ? Object.entries(run.bindings.changed).map(([a, c]) => `${a} pressed as ${c || "(unbound)"}`).join(", ") : "the defaults"}`);
  L.push(`- Mode: ${run.mode}${run.fromState ? `; started from ${run.fromState}` : ""}; started ${run.startedAt}`);
  if (run.passive?.length) L.push(`- Passive: never attacked; waited at ${run.passive.map((p) => `${p.area} ${p.x},${p.y} (away from ${p.from.join(", ") || "?"})`).join("; ")}`);
  L.push(`- Played ${simSec.toFixed(0)} sim seconds in ${(wall / 60).toFixed(1)} wall minutes (${wall ? (simSec / wall).toFixed(2) : "?"} sim s per wall s)${segs.length ? ` over ${segs.length} saved state(s)` : ""}${run.budgetHit ? "; stopped by the budget" : ""}${run.stopped ? `; stopped from outside (${run.stopped})` : ""}${run.crash ? "; the script crashed (see below)" : ""}`);
  L.push(...sizeLines(run.sizes));
  const fps = run.beats.map((b) => b.fps).filter((x) => x > 0).sort((a, b) => a - b);
  if (fps.length) L.push(`- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median ${fps[Math.floor(fps.length / 2)]} fps (min ${fps[0]}, max ${fps[fps.length - 1]}); software WebGL, so judge durations by sim time`);
  // A quest counts as done only when its last stage is; the stages passed and where each open quest stands
  // say how far play got inside one (Last Light Ice's live run: 0 done, at step 2 of 3 of the first).
  const stagesPassed = run.beats.filter((b) => b.beat === "quest_advanced" || b.beat === "quest_done").length;
  const open = (s?.quests ?? []).filter((q) => q.state === "active").map((q) => `${q.id} at step ${q.stage + 1}${q.steps ? ` of ${q.steps}` : ""} (${q.progress}/${q.goal}: ${cell(q.instruction).slice(0, 80)})`);
  L.push(`- Quest stages passed: ${stagesPassed}${open.length ? `; open: ${open.join("; ")}` : ""}`);
  L.push(`- Quests done: ${questsDone}; ${firstInjection ? `first injected jump at sim ${firstInjection.sim}s (${firstInjection.stuckAt ?? ""})` : "no injected jump"}`);
  L.push(`- Ending: ${ending ? `${ending.beat.replace("ending_", "")} at sim ${ending.sim}s${run.injected.length ? ` (with ${run.injected.length} injected jump(s))` : " (played through without injection)"}` : "not reached"}`);
  if (end) L.push(`- End card (${end.result}, sim ${end.sim}s): "${cell(end.card).slice(0, 300)}"${end.endText ? `; the game's end text: "${cell(end.endText).slice(0, 200)}"` : ""}`);
  if (run.restartAfterEnd) L.push(`- FINDING: ${run.restartAfterEnd.what} at sim ${run.restartAfterEnd.sim}s`);
  if (run.gaveUp) L.push(`- Gave up at: "${run.gaveUp.guide}" (${run.gaveUp.area} ${run.gaveUp.pos?.join(",")})`);
  L.push(`- Deaths: ${run.deaths.length} (by the sim's death event); hazard touches put back on safe ground: ${run.hazards?.length ?? 0}; stuck points: ${run.stuck.length}; injected jumps: ${run.injected.length}; screenshots: ${run.shots}`);
  if (run.bossTouches?.length) L.push(`- Boss touch: ${run.bossTouches.map((b) => `${b.boss}: ${b.result} (${b.hpBefore} -> ${b.hpAfter})`).join("; ")}`);
  L.push(`- Errors: ${run.errors.length} console/page errors; ${run.failedRequests.length} failed requests; ${dom.length} distinct HUD findings`);
  L.push("");
  if (run.segments?.length) {
    L.push("## Saved states played");
    L.push("");
    L.push("| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |");
    L.push("|---|---|---|---|---|---|---|");
    for (const g of run.segments) L.push(`| ${cell(g.file)} | ${cell(g.mission || "-")} | ${g.sim ?? ""} | ${g.passed ? "yes" : "no"} | ${g.jumps ?? Math.max(0, run.injected.length - (g.injectedBefore ?? 0))} | ${cell(g.result ?? (run.stopped ? "(stopped from outside)" : "(budget)"))} | ${cell(g.what).slice(0, 120)} |`);
    L.push("");
  }
  L.push("## Run");
  L.push("");
  L.push("| Shot | Sim s | Beat | Area | Guide / note |");
  L.push("|---|---|---|---|---|");
  for (const b of run.beats) {
    if (b.beat === "periodic" && !b.shot) continue;
    L.push(`| ${b.shot ? `[${b.shot}](${b.shot})` : ""} | ${b.sim ?? ""} | ${cell(b.beat)} | ${cell(b.area)}${b.region && b.region !== b.area ? ` / ${cell(b.region)}` : ""} | ${cell(b.note || b.guide?.text).slice(0, 220)} |`);
  }
  L.push("");
  if (run.trips?.length) {
    // The handling record (stream C): every marker travelled to, how, how long, and the knocks taken.
    L.push("## Travel");
    L.push("");
    L.push("| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |");
    L.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const t of run.trips) L.push(`| ${t.from.x},${t.from.y} | ${cell(t.label) || `${t.to.x},${t.to.y}`} | ${t.routeTiles} | ${t.how} | ${t.sim} | ${t.rodeSec} | ${t.footSec} | ${t.sim ? (t.routeTiles / t.sim).toFixed(1) : ""} | ${t.crashes} | ${t.skids} | ${t.condition} | ${t.reached ? "yes" : "no"} |`);
    L.push("");
  }
  L.push("## Findings");
  L.push("");
  const rows = [];
  for (const e of dedupe(run.errors, (x) => x.text.slice(0, 160))) rows.push(["error", e.kind, `tick ${e.tick}${e.n > 1 ? ` (x${e.n})` : ""}`, e.text.slice(0, 300), ""]);
  for (const r of dedupe(run.failedRequests, (x) => x.url)) rows.push(["network", r.status ? `HTTP ${r.status}` : r.why, `tick ${r.tick}${r.n > 1 ? ` (x${r.n})` : ""}`, r.url, ""]);
  for (const d of dom) rows.push(["hud", d.kind, `first tick ${d.tick}, seen ${d.count}x`, `${d.what}${d.rect ? ` @${d.rect.x},${d.rect.y} ${d.rect.w}x${d.rect.h}` : ""}`, d.first]);
  for (const st of run.stuck) rows.push(["stuck", `episode ${st.episode}`, `sim ${st.sim}s`, `${st.area}${st.region ? `/${st.region}` : ""} at ${st.pos?.join(",")}: "${st.guide ?? "(no guide)"}"${st.how ? ` how "${st.how}"` : ""}; ${st.dist === null ? "no marker in this area" : `${st.dist} tiles from ${st.target?.label ?? "the marker"}`}${st.noRoute ? " (no walkable way to it on the live map)" : ""}; tried ${st.tried.join(", ")}`, st.shot]);
  for (const j of run.injected) rows.push(["injected", "jump", `sim ${j.sim}s`, j.what, ""]);
  for (const d of run.deaths) rows.push(["death", d.boss ? `boss ${d.boss}` : "death", `sim ${d.sim}s`, `${d.area}${d.region ? `/${d.region}` : ""} at ${d.pos?.join(",")}: ${d.text || "(no death text)"}${d.nearest ? `; nearest foe ${d.nearest}` : ""}`, ""]);
  for (const b of run.bossTouches ?? []) rows.push(["boss touch", b.boss, `sim ${b.sim}s (${b.sinceIntro} s after the intro)`, `${b.result}: health ${b.hpBefore} -> ${b.hpAfter}, ${b.hits} hit(s) for ${b.damage} while touching; boss phase ${b.bossPhase}, health ${b.bossHp}, telegraphs ${b.bossTells}`, ""]);
  for (const z of run.hazards ?? []) rows.push(["hazard", "touch", `sim ${z.sim}s`, `${z.area} from ${z.from?.join(",")} put back at ${z.to.join(",")}, health ${z.hp}`, ""]);
  for (const r of run.renderers.slice(1)) rows.push(["renderer", r.fallback ? "fallback" : "switch", `tick ${r.tick}`, `now ${r.kind}`, ""]);
  if (run.crash) rows.push(["script", "crash", "", run.crash.split("\n")[0], "crash.png"]);
  if (!rows.length) L.push("None.");
  else {
    L.push("| Type | What | When | Detail | Shot |");
    L.push("|---|---|---|---|---|");
    for (const r of rows) L.push(`| ${r.map(cell).join(" | ")} |`);
  }
  L.push("");
  L.push("## Totals");
  L.push("");
  L.push(`- Sim time played: ${simSec.toFixed(0)} s (${(simSec / 60).toFixed(1)} min); wall time ${(wall / 60).toFixed(1)} min`);
  L.push(`- Got without injection: ${firstInjection ? `until sim ${firstInjection.sim}s, "${firstInjection.stuckAt ?? ""}"` : `the whole run (${questsDone} quests done)`}`);
  L.push(`- Ending reached: ${ending ? `${ending.beat.replace("ending_", "")}, ${run.injected.length ? "with injected jumps" : "by play alone"}` : "no"}`);
  L.push(`- Events seen: ${Object.entries(run.counts || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  writeFileSync(join(out, "report.md"), L.join("\n") + "\n");
  const json = { ...run, dom, lastSnap: undefined, simSec, wallSec: wall };
  writeFileSync(join(out, "report.json"), JSON.stringify(json, null, 1));
}

function dedupe(list, key) {
  const m = new Map();
  for (const x of list) {
    const k = key(x);
    if (m.has(k)) m.get(k).n++;
    else m.set(k, { ...x, n: 1 });
  }
  return [...m.values()];
}
