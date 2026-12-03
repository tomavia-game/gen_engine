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

/** The ladder: for each tool kind a gate needs, the tool items by tier up to the highest gate tier; none without tool gates. */
export function ladderTools(spec: GameSpec): string[] {
  const tools = spec.items.filter((i) => i.kind === "tool");
  const gateTier = new Map<string, number>();
  for (const r of spec.regions) for (const c of r.connections) if (c.gate?.kind === "tool") gateTier.set(c.gate.ref ?? "", Math.max(gateTier.get(c.gate.ref ?? "") ?? 0, c.gate.n ?? 1));
  // Only the tools a gate asks for: with no tool gate (or only an axe gate) nothing waits on a pick, and a game
  // whose gates the ladder opened has no ladder left to prove.
  const kinds = [...gateTier.keys()];
  const out: string[] = [];
  for (const k of kinds) {
    const top = gateTier.get(k)!;
    const byTier = tools.filter((t) => t.ref === k && (t.n ?? 1) <= top && spec.recipes?.some((r) => r.item === t.id)).sort((a, b) => (a.n ?? 1) - (b.n ?? 1));
    // One rung per tier: a game with a "Wooden Pick" and a "Wood Pick" of the same tier has one first rung, and
    // either of them stands on it (`ladderHeld`).
    const seen = new Set<number>();
    for (const t of byTier) {
      const n = t.n ?? 1;
      if (seen.has(n)) continue;
      seen.add(n);
      out.push(t.id);
    }
  }
  return out;
}

/** Is this rung reached: the tool itself in the bag, or another tool of its kind at its tier or above? */
export function ladderHeld(spec: GameSpec, inventory: Record<string, number>, tool: string): boolean {
  if ((inventory[tool] ?? 0) > 0) return true;
  const t = spec.items.find((i) => i.id === tool);
  if (!t || t.kind !== "tool") return false;
  return spec.items.some((i) => i.kind === "tool" && i.ref === t.ref && (i.n ?? 1) >= (t.n ?? 1) && (inventory[i.id] ?? 0) > 0);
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
    for (const t of tiers) if (!at[t] && ladderHeld(spec, sim.state.player.inventory, t)) {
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
  // Blocking only when a missing tool opens a gate on the way to the finale; a slow climb to a tool only a side
  // district asks for is worth knowing, not a reason to reject the game.
  const onWay = finaleGates(spec);
  const tool = (id: string) => spec.items.find((i) => i.id === id);
  const blocks = missing.some((id) => onWay.some((g) => g.ref === tool(id)?.ref && (g.n ?? 1) >= (tool(id)?.n ?? 1)));
  const name = (id: string) => spec.items.find((i) => i.id === id)?.name ?? id;
  const st = run.stuck;
  const where = st ? `${spec.regions.find((r) => r.id === st.district)?.name ?? st.district} (${st.area} at x ${st.x}, y ${st.y})` : "an unknown place";
  const qi = st ? spec.quests.findIndex((q) => st.objective.startsWith(`${q.id} `)) : -1;
  const m = st ? /stage (\d+)/.exec(st.objective) : null;
  const path = qi >= 0 ? (m ? `quests[${qi}].stages[${Number(m[1]) - 1}]` : `quests[${qi}]`) : "recipes";
  return [issue(run.outcome === "error" ? "playtest.open_bot_error" : "playtest.open_ladder", path,
    `The survival ladder run (seed ${run.seed}) from a fresh start ${run.outcome === "timeout" ? `ran out of its ${Math.round(run.seconds)}s` : `stopped (${run.outcome})`} before the ${missing.map(name).join(", ")} ${missing.length === 1 ? "was" : "were"} made; reached: ${run.reached.map(name).join(", ") || "none"}. It was at ${where}, working on ${st?.objective ?? "?"}: ${st?.note ?? ""}.`,
    "Make each tier quicker to reach: more of the needed blocks near home and near the seal (abundance), fewer inputs per recipe, or a mission stage that points at the next tool sooner.", blocks ? undefined : "warn")];
}

/** Tool gates on the connections between the start district and the finale's district (fewest crossings). */
export function finaleGates(spec: GameSpec): { ref?: string; n?: number }[] {
  const fin = spec.quests.find((q) => q.mission?.kind === "finale");
  if (!fin) return [];
  const regionOfRef = (ref: string) => spec.regions.find((r) => r.id === ref || r.boss === ref || r.landmarks.some((l) => l.id === ref))?.id
    ?? spec.npcs.find((n) => n.id === ref)?.region ?? spec.objects.find((o) => o.id === ref)?.region;
  const target = fin.stages.map((st) => regionOfRef(st.objective.ref) ?? regionOfRef(st.objective.to)).filter(Boolean).pop()
    ?? regionOfRef(fin.mission?.giver ?? "") ?? regionOfRef(fin.mission?.at ?? "");
  if (!target) return [];
  // Breadth-first over connections both ways, remembering the connection used.
  const prev = new Map<string, { from: string; gate?: { kind: string; ref?: string; n?: number } }>([[spec.start, { from: "" }]]);
  const queue = [spec.start];
  while (queue.length) {
    const r = queue.shift()!;
    if (r === target) break;
    const edges = [
      ...(spec.regions.find((x) => x.id === r)?.connections ?? []).map((c) => ({ to: c.to, gate: c.gate })),
      ...spec.regions.flatMap((x) => x.connections.filter((c) => c.to === r).map((c) => ({ to: x.id, gate: c.gate }))),
    ];
    for (const e of edges) {
      if (prev.has(e.to)) continue;
      prev.set(e.to, { from: r, gate: e.gate });
      queue.push(e.to);
    }
  }
  const out: { ref?: string; n?: number }[] = [];
  for (let r = target; prev.get(r)?.from; r = prev.get(r)!.from) {
    const g = prev.get(r)!.gate;
    if (g?.kind === "tool") out.push(g);
  }
  return out;
}
