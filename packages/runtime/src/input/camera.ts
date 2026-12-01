/**
 * Open-world input between the devices and the sim (docs/OPENWORLD.md, "Input").
 * The player shell calls `readFrame` once per sim tick instead of `input.read`:
 *
 * - Games without `spec.open`: exactly `input.read(aimFrom)`, nothing else.
 * - Open worlds: the "open" binding profile; movement and stick aim rotated from
 *   camera space into world space by `renderer.view().yaw`, so "up" is always away
 *   from the camera; driving controls turned into the vehicle model's steering
 *   direction (drive.ts); `InputFrame.cursor` from the mouse or a build-mode tap;
 *   menu keys (map, craft, build, number keys) resolved into UI commands against the
 *   state; the camera-turn input handed to the renderer.
 *
 * The sim stays in world coordinates: this module only builds the `InputFrame`.
 */
import { Button, type GameSpec, type InputFrame, type SimState, type UiCommand } from "@gen/spec";
import type { InputSource, Renderer } from "../contracts";
import type { GameInput } from "./dom";
import { driveIntent, driveVector } from "./drive";
import type { OpenIntent } from "./openBindings";
import type { Vec } from "./stick";

export interface FrameContext {
  renderer: Pick<Renderer, "screenToWorld" | "view" | "turnCamera" | "turnCameraBy"> | null;
  state: SimState;
  spec: GameSpec;
  /** The player's screen position for mouse aiming (as for `InputSource.read`). */
  aimFrom?: { x: number; y: number };
}

/** Camera turn per pixel of right-button drag: a drag across a 1280-pixel window turns it about 1.3 turns. */
export const DRAG_RAD_PER_PX = 0.0065;

/** The open-world parts of `GameInput`; absent on the fallback keyboard input. */
type OpenInput = InputSource & Pick<GameInput, "setProfile" | "setDriving" | "takeIntent" | "controls" | "pointer" | "touchTarget" | "twinStick">;

function openInput(input: InputSource): OpenInput | null {
  const i = input as Partial<OpenInput>;
  return typeof i.controls === "function" && typeof i.setProfile === "function" ? (input as OpenInput) : null;
}

/**
 * Rotate a camera-space vector into world space. `yaw` is the camera heading in
 * radians, clockwise on screen (y down) from north: at yaw 0 "up" is north (-y), at
 * pi/2 "up" is east (+x). The length is kept.
 */
export function rotateByYaw(x: number, y: number, yaw: number): Vec {
  if (!yaw) return { x, y };
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: x * c - y * s, y: x * s + y * c };
}

/** Block items the player holds, in spec order: the build hotbar. */
export function heldBlockItems(spec: GameSpec, state: SimState): string[] {
  const inv = state.player.inventory;
  return spec.items.filter((i) => i.kind === "block" && (inv[i.id] ?? 0) > 0).map((i) => i.id);
}

/** Turn an intent into the UI command it means right now, or null when it means nothing. */
export function resolveIntent(intent: OpenIntent, state: SimState, spec: GameSpec): UiCommand | null {
  const open = state.open;
  if (!open) return null;
  const toggle = (menu: "map" | "inventory" | "craft"): UiCommand => ({ type: "menu", menu: open.menu === menu ? "" : menu });
  switch (intent) {
    case "map":
      return toggle("map");
    case "inventory":
      return toggle("inventory");
    case "craft":
      // One key for both screens: crafting where the game has recipes, the bag otherwise.
      return toggle(open.recipes.length > 0 || (spec.recipes?.length ?? 0) > 0 ? "craft" : "inventory");
    case "build": {
      if (open.build) return { type: "build", item: "" };
      const items = heldBlockItems(spec, state);
      return items.length ? { type: "build", item: items[0]! } : null;
    }
    default: {
      const n = Number(intent.slice("select:".length));
      if (open.build) {
        const item = heldBlockItems(spec, state)[n];
        return item ? { type: "build", item } : null;
      }
      const weapon = open.arsenal?.weapons[n];
      return weapon ? { type: "select_weapon", weapon } : null;
    }
  }
}

/**
 * The shell's one call per sim tick. See the module comment; `ctx.renderer` may be
 * null before the renderer exists (the frame is then not rotated and has no cursor).
 */
export function readFrame(input: InputSource, ctx: FrameContext): InputFrame {
  const { spec, state, renderer } = ctx;
  if (!spec.open) return input.read(ctx.aimFrom);
  const game = openInput(input);
  if (!game) return input.read(ctx.aimFrom);
  game.setProfile("open");
  const open = state.open;
  const vehicle = open?.vehicle ?? null;
  game.setDriving(!!vehicle);
  const frame = input.read(ctx.aimFrom);
  const c = game.controls();
  const yaw = renderer?.view?.().yaw ?? 0;
  const turnable = typeof renderer?.turnCamera === "function";

  // Camera turn: Z and X, or the right stick when it does not aim (twin-stick aims with it).
  if (turnable) {
    const stickTurn = !game.twinStick && Math.abs(c.padAim.x) > Math.abs(c.padAim.y) * 0.5 ? c.padAim.x : 0;
    renderer!.turnCamera!(c.turnKeys || stickTurn);
    if (c.dragTurn) renderer!.turnCameraBy?.(c.dragTurn * DRAG_RAD_PER_PX);
    if (!game.twinStick) {
      frame.aimX = 0;
      frame.aimY = 0;
    }
  }

  // Movement: heading-relative driving when a pedal is down, else camera-relative.
  const ve = vehicle ? state.entities.find((e) => e.id === vehicle.entity) : undefined;
  const intent = ve ? driveIntent(c) : null;
  if (ve && vehicle && intent) {
    const v = driveVector(intent, { heading: ve.dir, speed: vehicle.speed, maxSpeed: vehicle.maxSpeed });
    frame.moveX = v.x;
    frame.moveY = v.y;
  } else {
    const m = rotateByYaw(frame.moveX, frame.moveY, yaw);
    frame.moveX = m.x;
    frame.moveY = m.y;
  }

  // Cursor: the world point under the mouse, or the cell tapped in build mode.
  const pointer = game.pointer;
  if (renderer && pointer) frame.cursor = renderer.screenToWorld(pointer.x, pointer.y);
  else if (renderer && open?.build && game.touchTarget) frame.cursor = renderer.screenToWorld(game.touchTarget.x, game.touchTarget.y);

  // Aim: the mouse aims at the world point under it; sticks are rotated like movement.
  if (frame.aimX !== 0 || frame.aimY !== 0) {
    const pe = state.entities.find((e) => e.id === state.player.entity);
    if (pointer && frame.cursor && pe) {
      frame.aimX = frame.cursor.x - pe.x;
      frame.aimY = frame.cursor.y - pe.y;
    } else {
      const a = rotateByYaw(frame.aimX, frame.aimY, yaw);
      frame.aimX = a.x;
      frame.aimY = a.y;
    }
  }

  // Menu keys become UI commands, one per tick, after anything the HUD queued.
  if (!frame.ui) {
    for (let i = game.takeIntent(); i; i = game.takeIntent()) {
      const cmd = resolveIntent(i, state, spec);
      if (cmd) {
        frame.ui = cmd;
        break;
      }
    }
  }
  // In a vehicle the Jump bit is the horn; on foot the top-view sim has no jump, so drop it.
  if (!vehicle) frame.buttons &= ~Button.Jump;
  return frame;
}
