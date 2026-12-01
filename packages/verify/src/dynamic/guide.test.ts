/**
 * The guide tells the truth: a follower that only ever goes where `state.guide`
 * points, and does the obvious thing on arrival (talk to the person, use the
 * object, fight the foe, push the block onto the plate, buy what the sentence
 * says, walk through the exit), wins both reference games on generated worlds.
 * If the guide ever points somewhere useless, the follower stalls and this fails.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type SimState } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { Bot } from "./bot";
import type { Task } from "./types";

/** The obvious task for where the guide points. */
function taskFor(spec: GameSpec, st: SimState): Task {
  const g = st.guide!;
  const me = st.entities.find((e) => e.id === st.player.entity)!;
  const why = `guide: ${g.instruction}`;
  const t = g.target;
  if (!t) return { kind: "hold", area: st.areaId, x: me.x, y: me.y, why };
  const e = t.entity !== undefined ? st.entities.find((x) => x.id === t.entity) : undefined;
  if (e?.kind === "npc") {
    const buy = /^Buy (.+?) from /.exec(g.instruction);
    if (buy) {
      const name = buy[1]!.replace(/^(the|a|an) /, "");
      const item = spec.items.find((i) => i.name === name)?.id ?? "";
      return { kind: "buy", area: st.areaId, npc: e.ref, item, x: e.x, y: e.y, why };
    }
    return { kind: "talk", area: st.areaId, npc: e.ref, x: e.x, y: e.y, why };
  }
  if (e?.kind === "boss") return { kind: "boss", area: st.areaId, ref: e.ref, x: e.x, y: e.y, why };
  if (e?.kind === "enemy") return { kind: "hunt", area: st.areaId, refs: [e.ref], x: e.x, y: e.y, why };
  if (e?.kind === "pickup") return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: 0.4, why };
  if (e?.kind === "object") {
    if (e.variant === "pressure_plate" && /^Push the block/.test(g.instruction)) {
      let block = { x: e.x, y: e.y };
      let bd = Infinity;
      for (const b of st.entities) {
        if (b.variant !== "push_block") continue;
        const d = Math.hypot(b.x - e.x, b.y - e.y);
        if (d < bd) {
          bd = d;
          block = { x: b.x, y: b.y };
        }
      }
      return { kind: "push", area: st.areaId, plate: { x: e.x, y: e.y }, block, why };
    }
    if (e.variant === "pressure_plate") return { kind: "hold", area: st.areaId, x: e.x, y: e.y, why };
    return { kind: "use", area: st.areaId, ref: e.ref, x: e.x, y: e.y, why };
  }
  if (t.label.startsWith("the way to ")) return { kind: "go", area: st.areaId, x: t.x, y: t.y, r: 0, why, exit: true };
  return { kind: "go", area: st.areaId, x: t.x, y: spec.meta.view === "side" ? t.y + 0.5 : t.y, r: 1.5, why };
}

function follow(fixture: string, seed: number): { won: boolean; steps: string[]; note: string } {
  const spec = parseSpec(FIXTURES[fixture]);
  const world = buildWorld(spec, seed);
  const sim = createSim({ spec, world, seed });
  sim.inject({ godMode: true });
  const bot = new Bot(sim, spec, { seed, fearless: true, maxDodges: 0, maxSeconds: 1200 });
  // Dialogue choices: the one the guide quotes, else the first available.
  bot.brain.choose = (_id, choices) => {
    const quoted = /choose "([^"]+)"/.exec(sim.state.guide?.instruction ?? "")?.[1];
    const i = quoted ? choices.findIndex((c) => c.enabled && c.text === quoted) : -1;
    return i >= 0 ? i : Math.max(0, choices.findIndex((c) => c.enabled));
  };
  const steps: string[] = [];
  const key = () => {
    const g = sim.state.guide;
    return g ? `${g.instruction}|${g.target?.label ?? ""}|${g.target?.entity ?? ""}` : "none";
  };
  let same = 0;
  let last = "";
  while (sim.state.tick < 1200 * 60) {
    const st = sim.state;
    if (st.mode === "won" || st.mode === "lost") break;
    if (st.mode !== "playing" || !st.guide) {
      bot.runUntil(() => sim.state.mode === "playing" && !!sim.state.guide, 5);
      continue;
    }
    const k = key();
    if (k === last) same++;
    else {
      same = 0;
      last = k;
      steps.push(`${(st.tick / 60).toFixed(0)}s ${st.guide.instruction}${st.guide.reason ? ` [${st.guide.reason}]` : ""}`);
    }
    // One guide step that never changes for this long is a guide that points somewhere useless.
    if (same > 40) return { won: false, steps, note: `stuck on: ${k}` };
    const task = taskFor(spec, st);
    if (task.kind === "buy") bot.brain.wantBuy = task.item;
    bot.runUntil(() => key() !== k || sim.state.mode === "won", 3, task);
  }
  return { won: sim.state.mode === "won", steps, note: `${sim.state.mode} at ${(sim.state.tick / 60).toFixed(0)}s` };
}

describe("guide truthfulness", () => {
  for (const fixture of ["side_emberwake", "top_lanternfox"]) {
    for (const seed of [FIXTURES[fixture]!.meta.seed, 2]) {
      it(`a follower of the guide wins ${fixture} (seed ${seed})`, () => {
        const r = follow(fixture, seed);
        if (process.env.GUIDE_TRACE) console.log(`${fixture} ${seed}: ${r.note}\n${r.steps.join("\n")}`);
        expect(r.won, `${r.note}\n${r.steps.join("\n")}`).toBe(true);
      }, 240_000);
    }
  }
});
