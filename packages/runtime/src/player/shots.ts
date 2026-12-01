/**
 * Verification mode: fast-forward the sim with a simple scripted input and
 * capture three moments (title, early play, later play) with the real
 * renderer, for the pipeline's visual check and thumbnails. No audio.
 */
import { Button, NO_INPUT, type BuiltWorld, type InputFrame, type Sim, type SimEvent, type SimState } from "@gen/spec";
import type { Renderer } from "../contracts";

export interface ShotPlan {
  label: string;
  /** Sim seconds of scripted play before this capture (after the previous one). */
  seconds: number;
}

export const DEFAULT_SHOTS: ShotPlan[] = [
  { label: "title", seconds: 0.5 },
  { label: "early", seconds: 8 },
  { label: "later", seconds: 40 },
];

/** A deterministic, low-skill input: move forward, jump and attack on a rhythm, clear menus. */
export function scriptedInput(tick: number, state: SimState, side: boolean): InputFrame {
  const f: InputFrame = { ...NO_INPUT };
  switch (state.mode) {
    case "title":
      // Hold the title long enough for its capture, then start.
      return tick >= 60 && tick % 30 === 0 ? { ...f, ui: { type: "start" } } : f;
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
  for (const p of plan) {
    const total = Math.max(SETTLE, Math.round(p.seconds * 60));
    for (let i = 0; i < total; i++) {
      sim.step(scriptedInput(tick++, sim.state, side));
      const events: SimEvent[] = sim.drainEvents();
      if (sim.state.areaId !== area && world.areas[sim.state.areaId]) {
        area = sim.state.areaId;
        await renderer.setArea(world.areas[area]!);
      }
      if (sim.state.mode === "won" || sim.state.mode === "lost") break;
      // Only the tail is rendered: enough for the camera and effects to settle.
      if (i >= total - SETTLE) renderer.frame(sim.state, events, 1, 1 / 60);
    }
    shots.push({ label: p.label, blob: await renderer.capture(maxWidth) });
  }
  return shots;
}
