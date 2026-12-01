/**
 * Verification mode: fast-forward the sim with a simple scripted input and
 * capture three gameplay moments (start of play, a later traversal moment,
 * and a fight when one can be reached) with the real renderer, for the
 * pipeline's visual check and thumbnails. No audio.
 */
import { Button, NO_INPUT, type BuiltWorld, type InputFrame, type Sim, type SimEvent, type SimState } from "@gen/spec";
import type { Renderer } from "../contracts";

export interface ShotPlan {
  label: string;
  /** Sim seconds of scripted play before this capture (after the previous one). */
  seconds: number;
  /** Capture as soon as this holds (after a short settle), searching up to `seconds`. */
  until?: (s: SimState) => boolean;
}

/** A fight is on: a hostile within a few screens of the player, a boss, or a telegraph on screen. */
export function inFight(s: SimState): boolean {
  const p = s.entities.find((e) => e.id === s.player.entity);
  if (!p) return false;
  for (const e of s.entities) {
    if (e.telegraphs.length && Math.abs(e.x - p.x) < 10 && Math.abs(e.y - p.y) < 6) return true;
    if (e.kind === "boss" && e.hp > 0 && Math.abs(e.x - p.x) < 10 && Math.abs(e.y - p.y) < 6) return true;
    if ((e.kind === "enemy" || e.kind === "boss") && e.hp > 0 && Math.abs(e.x - p.x) < 6 && Math.abs(e.y - p.y) < 4) return true;
  }
  return false;
}

export const DEFAULT_SHOTS: ShotPlan[] = [
  { label: "start", seconds: 2 },
  { label: "traverse", seconds: 22 },
  { label: "fight", seconds: 45, until: inFight },
];

/** A deterministic, low-skill input: move forward, jump and attack on a rhythm, clear menus. */
export function scriptedInput(tick: number, state: SimState, side: boolean): InputFrame {
  const f: InputFrame = { ...NO_INPUT };
  switch (state.mode) {
    case "title":
      return tick % 30 === 0 ? { ...f, ui: { type: "start" } } : f;
    case "intro":
      return tick % 20 === 0 ? { ...f, ui: { type: "dialogue_advance" } } : f;
    case "dialogue": {
      if (tick % 20 !== 0) return f;
      const d = state.dialogue;
      if (d && d.choices.length) {
        const i = Math.max(0, d.choices.findIndex((c) => c.enabled));
        return { ...f, ui: { type: "dialogue_choice", index: i } };
      }
      return { ...f, ui: { type: "dialogue_advance" } };
    }
    case "levelup":
      return tick % 20 === 0 ? { ...f, ui: { type: "pick_upgrade", index: 0 } } : f;
    case "shop":
      return tick % 20 === 0 ? { ...f, ui: { type: "close" } } : f;
    case "dead":
      return tick % 30 === 0 ? { ...f, ui: { type: "respawn" } } : f;
    default:
      break;
  }
  let buttons = 0;
  if (tick % 24 < 4) buttons |= Button.Attack;
  if (tick % 150 === 75) buttons |= Button.Interact;
  if (side) {
    const back = tick % 420 > 360;
    f.moveX = back ? -1 : 1;
    if (tick % 45 < 14) buttons |= Button.Jump;
    if (tick % 200 === 100) buttons |= Button.Dash;
  } else {
    const a = Math.floor(tick / 120) * 1.3;
    f.moveX = Math.cos(a);
    f.moveY = Math.sin(a);
    f.aimX = f.moveX;
    f.aimY = f.moveY;
    if (tick % 180 === 90) buttons |= Button.Dash;
  }
  f.buttons = buttons;
  return f;
}

export interface ShotDeps {
  sim: Sim;
  world: BuiltWorld;
  renderer: Renderer;
  plan?: ShotPlan[];
  maxWidth?: number;
}

/** Frames rendered before each capture so camera smoothing, fades and particles settle. */
const SETTLE = 40;

export async function runShots({ sim, world, renderer, plan = DEFAULT_SHOTS, maxWidth = 1280 }: ShotDeps): Promise<{ label: string; blob: Blob }[]> {
  const side = world.areas[world.startArea]?.view !== "top";
  const shots: { label: string; blob: Blob }[] = [];
  let tick = 0;
  let area = sim.state.areaId;
  // Recent events are kept so the rendered tail still shows dust, sparks and numbers.
  const step = async (render: boolean): Promise<boolean> => {
    sim.step(scriptedInput(tick++, sim.state, side));
    const events: SimEvent[] = sim.drainEvents();
    if (sim.state.areaId !== area && world.areas[sim.state.areaId]) {
      area = sim.state.areaId;
      await renderer.setArea(world.areas[area]!);
    }
    if (render) renderer.frame(sim.state, events, 1, 1 / 60);
    return sim.state.mode !== "won" && sim.state.mode !== "lost";
  };
  for (const p of plan) {
    const total = Math.max(SETTLE, Math.round(p.seconds * 60));
    let alive = true;
    if (p.until) {
      // Search for the moment; then keep rendering a little so the camera catches up and effects show.
      let found = -1;
      for (let i = 0; i < total && alive; i++) {
        alive = await step(found >= 0 || i >= total - SETTLE);
        if (found < 0 && p.until(sim.state)) found = i;
        if (found >= 0 && i - found >= SETTLE) break;
      }
    } else {
      for (let i = 0; i < total && alive; i++) alive = await step(i >= total - SETTLE);
    }
    shots.push({ label: p.label, blob: await renderer.capture(maxWidth) });
  }
  return shots;
}
