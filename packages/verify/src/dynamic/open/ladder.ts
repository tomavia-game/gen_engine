/**
 * The survival ladder run (docs/OPENWORLD.md, "Proving completable within the time
 * budget", step 2): from a fresh start, play the story missions in order with real
 * physics until the last tool tier on the ladder is crafted, within OPEN_CAPS.ladder.
 * Gathering and crafting are the content of a survival game, so they are proven by
 * playing, not by injection.
 */
import type { BuiltWorld, GameSpec, Issue } from "@gen/spec";
import { createSim } from "@gen/sim";
import { issue } from "../shared";
import { OpenBot, type OpenBotOptions } from "./bot";
import { missionDirector } from "./director";
import type { OpenRunResult } from "./types";

export const LADDER_CAP = 1800;

export interface LadderRun extends OpenRunResult {
  seed: number;
  /** The tool items of the ladder, lowest tier first, and the ones crafted (in order). */
  tiers: string[];
  reached: string[];
  /** Simulated second each tier was first held. */
  at: Record<string, number>;
  /** Missions passed on the way. */
  missions: string[];
}

/** The ladder: for each tool kind a gate needs, the tool items by tier up to the highest gate tier (or the highest tool). */
export function ladderTools(spec: GameSpec): string[] {
  const tools = spec.items.filter((i) => i.kind === "tool");
  const gateTier = new Map<string, number>();
  for (const r of spec.regions) for (const c of r.connections) if (c.gate?.kind === "tool") gateTier.set(c.gate.ref ?? "", Math.max(gateTier.get(c.gate.ref ?? "") ?? 0, c.gate.n ?? 1));
  const kinds = gateTier.size ? [...gateTier.keys()] : [...new Set(tools.map((t) => t.ref ?? ""))];
  const out: string[] = [];
  for (const k of kinds) {
    const top = gateTier.get(k) ?? Math.max(...tools.filter((t) => t.ref === k).map((t) => t.n ?? 1));
    const byTier = tools.filter((t) => t.ref === k && (t.n ?? 1) <= top && spec.recipes?.some((r) => r.item === t.id)).sort((a, b) => (a.n ?? 1) - (b.n ?? 1));
    out.push(...byTier.map((t) => t.id));
  }
  return out;
}

/** Play the story missions from a fresh start until every ladder tool has been held. Null when the game has no ladder. */
export function runLadder(spec: GameSpec, world: BuiltWorld, seed: number, o: Partial<OpenBotOptions> = {}, cap = LADDER_CAP): LadderRun | null {
  const tiers = ladderTools(spec);
  if (!tiers.length) return null;
  const sim = createSim({ spec, world, seed, autostart: true });
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed, ...o });
  const story = spec.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale")).map((q) => q.id);
  const at: Record<string, number> = {};
  const reached: string[] = [];
  const note = () => {
    for (const t of tiers) if (!at[t] && (sim.state.player.inventory[t] ?? 0) > 0) {
      at[t] = Math.round(sim.state.tick / 6) / 10;
      reached.push(t);
      bot.say(`ladder: ${t} held`);
    }
  };
  bot.listeners.push((e) => { if (e.t === "pickup" || e.t === "craft") note(); });
  const next = () => story.find((q) => sim.state.quests.find((x) => x.id === q)?.state !== "done") ?? "";
  let current = "";
  const directors = new Map<string, ReturnType<typeof missionDirector>>();
  bot.director = (b) => {
    const q = next();
    if (q !== current) current = q;
    if (!q) return { goal: { kind: "stuck", why: "ladder", note: "every story mission is done but a ladder tool was never held" }, label: "ladder" };
    let d = directors.get(q);
    if (!d) directors.set(q, (d = missionDirector(q)));
    return d(b);
  };
  bot.accept = (q) => q === next();
  const res = bot.run(() => {
    note();
    return tiers.every((t) => at[t] !== undefined);
  }, cap);
  const missions = sim.state.quests.filter((q) => q.state === "done").map((q) => q.id);
  return { ...res, seed, tiers, reached, at, missions };
}

export function ladderIssues(spec: GameSpec, run: LadderRun): Issue[] {
  if (run.outcome === "done") return [];
  const missing = run.tiers.filter((t) => !run.reached.includes(t));
  const name = (id: string) => spec.items.find((i) => i.id === id)?.name ?? id;
  const st = run.stuck;
  const where = st ? `${spec.regions.find((r) => r.id === st.district)?.name ?? st.district} (${st.area} at x ${st.x}, y ${st.y})` : "an unknown place";
  const qi = st ? spec.quests.findIndex((q) => st.objective.startsWith(`${q.id} `)) : -1;
  const m = st ? /stage (\d+)/.exec(st.objective) : null;
  const path = qi >= 0 ? (m ? `quests[${qi}].stages[${Number(m[1]) - 1}]` : `quests[${qi}]`) : "recipes";
  return [issue(run.outcome === "error" ? "playtest.open_bot_error" : "playtest.open_ladder", path,
    `The survival ladder run (seed ${run.seed}) from a fresh start ${run.outcome === "timeout" ? `ran out of its ${Math.round(run.seconds)}s` : `stopped (${run.outcome})`} before the ${missing.map(name).join(", ")} ${missing.length === 1 ? "was" : "were"} made; reached: ${run.reached.map(name).join(", ") || "none"}. It was at ${where}, working on ${st?.objective ?? "?"}: ${st?.note ?? ""}.`,
    "Make each tier quicker to reach: more of the needed blocks near home and near the seal (abundance), fewer inputs per recipe, or a mission stage that points at the next tool sooner.")];
}
