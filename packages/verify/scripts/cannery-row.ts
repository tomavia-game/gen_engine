/**
 * Study finding (round A, finding 6): "Fog and Rye" (cannery-row), an open-world city made as tough, shipped with
 * victor_krall at health x1.34, damage x0.32 from the mid-bot auto-balance, and the bot never died. This prints
 * the practised profile's verdict on the shipped multipliers, then what the open-world human pass steers the boss
 * to at each difficulty (the fixture cloned with meta.difficulty set; mission playtests from its own seed first).
 *
 *   tsx scripts/cannery-row.ts [difficulty,...]
 *
 * One JSON line per row: { row, difficulty, profile, midBalance, balance, boss, verdict, passMs, playtestMs, note }.
 */
import { readFileSync } from "node:fs";
import "../src/index";
import { parseSpec, type Difficulty } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../src/open/plan";
import { openPlaytests } from "../src/dynamic/open/playtest";
import { openHumanPass } from "../src/dynamic/open/human";

const raw = JSON.parse(readFileSync(new URL("../src/dynamic/open/fixtures/cannery-row.a.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
const diffs = (process.argv[2] ?? "shipped,tough,standard,relaxed").split(",");
for (const row of diffs) {
  const difficulty = (row === "shipped" ? "tough" : row) as Difficulty;
  const base = raw.spec as { meta: Record<string, unknown> };
  const spec = parseSpec({ ...structuredClone(base), meta: { ...structuredClone(base.meta), difficulty } });
  const worldFor = (s: number) => buildWorld(spec, s);
  const plan = missionPlan(spec);
  const t0 = performance.now();
  // The shipped row plays with the shipped multipliers (no mid-bot balancing); the others balance as verify does.
  const rep = openPlaytests(spec, worldFor, { seeds: [spec.meta.seed], plan, escape: false, extras: false, ...(row === "shipped" ? { withBalance: raw.balance } : {}) });
  const playtestMs = Math.round(performance.now() - t0);
  const failed = rep.runs.filter((r) => (r.kind === "story" || r.kind === "finale") && r.outcome !== "done").map((r) => `${r.quest}:${r.outcome}${r.stuck ? ` (${r.stuck.note.slice(0, 120)})` : ""}`);
  const p = openHumanPass({ spec, worldFor, runs: rep.runs, balance: rep.balance, plan, difficulty, steer: row !== "shipped", replay: false }, 25_000);
  console.log(JSON.stringify({
    row, difficulty, profile: p.profile, midBalance: rep.balance, balance: p.balance, boss: p.bosses, passMs: p.ms, playtestMs, fightSeconds: p.timing.fightSeconds,
    chains: p.fights.map((f) => f.attempts.map((a) => `${a.won ? "W" : "L"}${Math.round(a.seconds)}s/${Math.round(a.hpLostPct)}%/b${Math.round(a.bossLeftPct)}`).join(" ")),
    failed, issues: p.issues.filter((i) => i.code.startsWith("human.")).map((i) => `${i.code}: ${i.message}`),
  }));
}
