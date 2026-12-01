/**
 * Custom behaviours: the spec's small state machines, interpreted safely.
 *
 * - Each tick: check the current state's transitions (first match wins, at most
 *   MAX_HOPS hops), run its `tick` steps every `every` seconds, then apply the
 *   movement mode the steps chose.
 * - Attacks (shoot_at_player, shoot_ring, explode) always telegraph first.
 * - A step budget per tick bounds the work; a behaviour that throws, loops or
 *   names a missing state is disabled and the enemy falls back to its archetype.
 * - When no movement step is active the archetype keeps driving movement, so a
 *   behaviour can be layered on top of it.
 */
import { Flag, type Behavior } from "@gen/spec";
import type { Entity } from "../entity";
import { setAnim, setFlag, Team } from "../entity";
import type { Game } from "../game";
import { aimAtPlayer, centerY, endTell, enemyShot, halt, startTell, steer, tellReady, walkSide } from "../ai/helpers";
import { explode } from "../combat/zones";
import { kill } from "../combat/damage";
import { spawnEnemy } from "../spawn";
import { giveItem } from "./items";
import { setFlagValue } from "./index";

const MAX_STEPS = 24;
const MAX_HOPS = 4;

type State = Behavior["states"][number];
type Step = State["enter"][number];
type Transition = State["transitions"][number];

export function initBehavior(g: Game, e: Entity, id: string): void {
  const def = g.spec.behaviors.find((b) => b.id === id);
  if (!def || !def.states.length) {
    g.warnOnce(`beh:${id}`, `unknown behaviour "${id}"; using the archetype`);
    return;
  }
  e.beh = { id, st: def.states[0]!.id, t: 0, every: 0, move: "", speed: 1, off: false, pending: null, minions: [], steps: 0 };
  e.ai.homeX = e.x;
  e.ai.homeY = e.y;
  try {
    runSteps(g, e, def.states[0]!.enter);
  } catch (err) {
    disable(g, e, err);
  }
}

function disable(g: Game, e: Entity, err: unknown): void {
  if (!e.beh) return;
  e.beh.off = true;
  e.beh.pending = null;
  e.telegraphs.length = 0;
  g.warnOnce(`behoff:${e.beh.id}`, `behaviour "${e.beh.id}" disabled: ${err instanceof Error ? err.message : String(err)}`);
}

/** Returns true when the behaviour drove movement this tick (the archetype is skipped). */
export function runBehavior(g: Game, e: Entity): boolean {
  const b = e.beh!;
  try {
    const def = g.spec.behaviors.find((x) => x.id === b.id);
    if (!def) throw new Error("definition missing");
    const found = def.states.find((s) => s.id === b.st);
    if (!found) throw new Error(`state "${b.st}" missing`);
    let state: State = found;
    b.steps = 0;
    b.t += g.dt;
    if (!b.pending) {
      for (let hop = 0; ; hop++) {
        const tr: Transition | undefined = state.transitions.find((t) => when(g, e, t));
        if (!tr) break;
        if (hop >= MAX_HOPS) throw new Error("transitions loop");
        const next: State | undefined = def.states.find((s) => s.id === tr.to);
        if (!next) throw new Error(`state "${tr.to}" missing`);
        b.st = next.id;
        b.t = 0;
        b.every = 0;
        b.move = "";
        state = next;
        runSteps(g, e, next.enter);
      }
    }
    e.ai.hit = false;
    b.every -= g.dt;
    if (b.every <= 0 && !b.pending) {
      b.every = state.every;
      runSteps(g, e, state.tick);
    }
    if (b.pending) {
      halt(e, g);
      runPending(g, e);
      return true;
    }
    return move(g, e);
  } catch (err) {
    disable(g, e, err);
    return false;
  }
}

function lit(g: Game, e: Entity): boolean {
  const s = g.d.state;
  if (s.lighting !== "dark" && s.lighting !== "night" && s.lighting !== "eerie") return true;
  for (const x of s.entities as Entity[]) {
    if (x.light <= 0 || x === e || !x.alive) continue;
    if ((x.x - e.x) ** 2 + (x.y - e.y) ** 2 <= x.light * x.light) return true;
  }
  return e.light > 0;
}

function when(g: Game, e: Entity, t: Transition): boolean {
  const b = e.beh!;
  const d: number = e.ai.pdist ?? 99;
  switch (t.when) {
    case "player_near":
      return d < (t.n || 4);
    case "player_far":
      return d > (t.n || 8);
    case "timer":
      return b.t >= t.n;
    case "hp_below":
      return (e.hp / e.maxHp) * 100 < t.n;
    case "hit":
      return !!e.ai.hit;
    case "flag_set":
      return !!g.d.state.flags[t.ref];
    case "flag_clear":
      return !g.d.state.flags[t.ref];
    case "player_attacking":
      return !!g.d.pl.swing || g.d.slots.some((s) => s.cd > s.cdMax - 0.15 && s.cdMax > 0);
    case "always":
      return true;
    case "minions_dead":
      return (b.minions as number[]).every((id) => !g.get(id)?.alive);
    case "in_light":
      return lit(g, e);
    case "in_dark":
      return !lit(g, e);
    default:
      throw new Error(`unknown transition "${t.when}"`);
  }
}

function runSteps(g: Game, e: Entity, steps: readonly Step[]): void {
  const b = e.beh!;
  for (const st of steps) {
    if (++b.steps > MAX_STEPS) throw new Error("step budget exceeded");
    step(g, e, st);
  }
}

function step(g: Game, e: Entity, st: Step): void {
  const b = e.beh!;
  const cy = centerY(g, e);
  switch (st.do) {
    case "move_toward_player":
      b.move = "toward";
      b.speed = st.n || 1;
      break;
    case "move_away_from_player":
      b.move = "away";
      b.speed = st.n || 1;
      break;
    case "move_home":
      b.move = "home";
      b.speed = st.n || 1;
      break;
    case "stop":
      b.move = "stop";
      break;
    case "face_player":
      e.facing = (e.ai.pdx ?? 0) >= 0 ? 1 : -1;
      break;
    case "shoot_at_player":
      b.pending = { do: "shot", n: Math.max(1, Math.min(7, st.n || 1)) };
      startTell(e, g, "behavior_shot", "line", e.x, cy, 8, 0.35, aimAtPlayer(e), e.tellTime);
      break;
    case "shoot_ring":
      b.pending = { do: "ring", n: Math.max(4, Math.min(16, st.n || 8)) };
      startTell(e, g, "behavior_ring", "ring", e.x, cy, 1.5, 0.3, 0, e.tellTime);
      break;
    case "explode":
      b.pending = { do: "explode", n: Math.max(1, Math.min(4, st.n || 2)) };
      startTell(e, g, "behavior_explode", "circle", e.x, cy, b.pending.n, 0, 0, Math.max(0.6, e.tellTime));
      break;
    case "spawn_minion": {
      const ref = st.ref || g.spec.enemies.find((x) => x.id === e.ref)?.minion || "";
      const live = (b.minions as number[]).filter((id) => g.get(id)?.alive);
      b.minions = live;
      for (let i = 0; i < Math.max(1, st.n || 1) && live.length < 4; i++) {
        if (!ref || ref === e.ref) break;
        const m = spawnEnemy(g, ref, e.x + (g.rand() - 0.5) * 1.5, e.y, true);
        if (m) live.push(m.id);
      }
      break;
    }
    case "say":
      if (st.text) g.emit({ t: "toast", text: st.text });
      break;
    case "set_flag":
      setFlagValue(g, st.ref, true);
      break;
    case "clear_flag":
      setFlagValue(g, st.ref, false);
      break;
    case "heal_self":
      e.hp = Math.min(e.maxHp, e.hp + Math.max(1, Math.round((e.maxHp * (st.n || 25)) / 100)));
      break;
    case "become_invulnerable":
      e.invulnT = 1e9;
      setFlag(e, Flag.Shielded, true);
      break;
    case "become_vulnerable":
      e.invulnT = 0;
      setFlag(e, Flag.Shielded, false);
      break;
    case "hide":
      setFlag(e, Flag.Hidden, true);
      break;
    case "show":
      setFlag(e, Flag.Hidden, false);
      break;
    case "light_on":
      e.light = st.n || 3;
      break;
    case "light_off":
      e.light = 0;
      break;
    case "give_item":
      if (st.ref) giveItem(g, st.ref, Math.max(1, st.n || 1), { x: e.x, y: e.y });
      break;
    case "emit_sparks":
      g.emit({ t: "attack", id: e.id, weapon: "sparks", kind: "sparks", x: e.x, y: cy, dir: 0, combo: 0 });
      break;
    case "play_tell":
      startTell(e, g, "behavior", "circle", e.x, cy, 1, 0, 0, st.n || 0.6);
      break;
    default:
      throw new Error(`unknown step "${(st as Step).do}"`);
  }
}

function runPending(g: Game, e: Entity): void {
  const b = e.beh!;
  const tg = e.telegraphs[e.telegraphs.length - 1];
  if (!tg) {
    b.pending = null;
    return;
  }
  tg.x = e.x;
  tg.y = centerY(g, e);
  if (b.pending.do === "shot" && tg.t < 0.7) tg.dir = aimAtPlayer(e);
  if (!tellReady(tg)) return;
  endTell(e, tg, 0.2);
  const p = b.pending;
  b.pending = null;
  setAnim(e, "attack");
  if (p.do === "shot") {
    for (let k = 0; k < p.n; k++) enemyShot(e, g, tg.dir + (p.n > 1 ? (k / (p.n - 1) - 0.5) * 0.5 : 0));
  } else if (p.do === "ring") {
    for (let k = 0; k < p.n; k++) enemyShot(e, g, (k / p.n) * Math.PI * 2);
  } else if (p.do === "explode") {
    explode(g, e.x, centerY(g, e), p.n, e.dmg * 1.5, Team.Hostile, e.atkElement, e.id);
    kill(g, e, e.id);
  }
}

function move(g: Game, e: Entity): boolean {
  const b = e.beh!;
  if (!b.move) return false;
  const speed = (e.ai.speed ?? 3) * b.speed;
  const p = g.player;
  const py = g.side ? p.y - p.h / 2 : p.y;
  if (b.move === "stop") {
    halt(e, g);
    setAnim(e, "idle");
    return true;
  }
  let tx = p.x;
  let ty = py;
  if (b.move === "home") {
    tx = e.ai.homeX;
    ty = g.side ? e.ai.homeY - e.h / 2 : e.ai.homeY;
  } else if (b.move === "away") {
    const d = Math.hypot(e.ai.pdx ?? 1, e.ai.pdy ?? 0) || 1;
    tx = e.x - ((e.ai.pdx ?? 1) / d) * 3;
    ty = centerY(g, e) - ((e.ai.pdy ?? 0) / d) * 3;
  }
  if (g.side && e.gravity) {
    if (e.grounded) walkSide(e, g, Math.abs(tx - e.x) < 0.2 ? 0 : Math.sign(tx - e.x), speed);
  } else steer(e, g, tx, ty, speed);
  setAnim(e, "move");
  return true;
}
