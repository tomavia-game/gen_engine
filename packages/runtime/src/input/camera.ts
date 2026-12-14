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
import { BLOCKS, Button, CAMERA, type GameSpec, type InputFrame, type SimState, type UiCommand } from "@gen/spec";
import type { InputSource, Renderer } from "../contracts";
import type { GameInput } from "./dom";
import { driveIntent, driveVector } from "./drive";
import type { OpenIntent } from "./openBindings";
import { optionCommand, promptStack } from "./prompts";
import type { Vec } from "./stick";

export interface FrameContext {
  renderer: Pick<Renderer, "screenToWorld" | "view" | "turnCamera" | "turnCameraBy" | "lookBy" | "lookRate"> | null;
  state: SimState;
  spec: GameSpec;
  /** The player's screen position for mouse aiming (as for `InputSource.read`). */
  aimFrom?: { x: number; y: number };
  /** F1: the camera key (Y) was pressed: step to the next camera mode (player/camera.ts). */
  onCycleCamera?: () => void;
  /** F1: the view's size in CSS pixels, for the screen centre the crosshair marks. */
  viewSize?: { w: number; h: number };
}

/**
 * F1: the sim heading (`InputFrame.look`, radians, atan2 of world y over x) of a camera
 * yaw (0 looks north, clockwise on screen). Same as render3d/open/rig.ts `lookHeading`.
 */
export function lookHeading(yaw: number): number {
  const h = yaw - Math.PI / 2;
  return Math.atan2(Math.sin(h), Math.cos(h));
}

/**
 * F1: the cell in front of the player in look mode, as a world point: where the
 * crosshair meets the ground, held between one tile and the block reach along the look
 * (straight ahead when the crosshair is above the horizon).
 */
export function lookCursor(px: number, py: number, look: number, hit: { x: number; y: number } | null): { x: number; y: number } {
  const fx = Math.cos(look), fy = Math.sin(look);
  let d = hit ? (hit.x - px) * fx + (hit.y - py) * fy : BLOCKS.reach;
  if (!(d > 0.05)) d = BLOCKS.reach;
  d = Math.max(1, Math.min(BLOCKS.reach, d));
  return { x: px + fx * d, y: py + fy * d };
}

/** Camera turn per pixel of right-button drag: a drag across a 1280-pixel window turns it about 1.3 turns. */
export const DRAG_RAD_PER_PX = 0.0065;

/** The open-world parts of `GameInput`; absent on the fallback keyboard input. */
type OpenInput = InputSource & Pick<GameInput, "setProfile" | "setDriving" | "takeIntent" | "controls" | "pointer" | "touchTarget" | "twinStick"> & Partial<Pick<GameInput, "setLook" | "setPromptContext" | "setBuilding">>;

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
    case "option:1":
    case "option:2":
      return optionCommand(promptStack(state, spec), intent === "option:1" ? 1 : 2);
    case "sneak":
    case "view":
      return null;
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
/**
 * #17: walking through a door changes the camera (an interior's rig is north-up, the street's
 * keeps its own turn, chase and first person face the other way), so the key that walked the
 * player out can point straight back in. Movement held through an area change is ignored until
 * it is let go; the next press moves by the new camera. Per input source, so two players do not
 * share it.
 */
const doorHolds = new WeakMap<InputSource, { area: string; hold: boolean }>();

function heldThroughDoor(input: InputSource, area: string, moving: boolean): boolean {
  let h = doorHolds.get(input);
  if (!h) doorHolds.set(input, (h = { area, hold: false }));
  if (area !== h.area) {
    h.area = area;
    h.hold = moving;
  } else if (!moving) h.hold = false;
  return h.hold;
}

export function readFrame(input: InputSource, ctx: FrameContext): InputFrame {
  const { spec, state, renderer } = ctx;
  if (!spec.open) return input.read(ctx.aimFrom);
  const game = openInput(input);
  if (!game) return input.read(ctx.aimFrom);
  game.setProfile("open");
  const open = state.open;
  const vehicle = open?.vehicle ?? null;
  game.setDriving(!!vehicle);
  // Design review 15: build mode has its own buttons (Place, Mine) as a vehicle has (Get out, Handbrake, Horn).
  game.setBuilding?.(!!open?.build);
  // G2: the prompt on screen decides what Space, B, X, Y, T and U do this tick (prompts.ts).
  const stack = promptStack(state, spec);
  game.setPromptContext?.({ jump: stack.jump, padOptions: stack.padOptions });
  const frame = input.read(ctx.aimFrom);
  const c = game.controls();
  const view0 = renderer?.view?.();
  // F1: a chase or first-person camera looks with the mouse, the right stick or a drag.
  const looking = !!view0 && !!view0.mode && view0.mode !== "overhead" && typeof renderer?.lookBy === "function";
  game.setLook?.(looking);
  const turnable = typeof renderer?.turnCamera === "function";

  if (looking) {
    const L = CAMERA.look;
    renderer!.lookBy!(c.look.x * L.mouse + c.touchLook.x * L.touch, -(c.look.y * L.mouse + c.touchLook.y * L.touch));
    // Held rates: Z and X, the right stick (it looks in every aim mode; attacks follow the look),
    // and the twin-stick touch stick.
    const yawRate = c.turnKeys * L.key + (c.padAim.x + c.touchAim.x) * L.stick;
    const pitchRate = -(c.padAim.y + c.touchAim.y) * L.stick;
    renderer!.lookRate?.(yawRate, pitchRate);
    frame.aimX = 0;
    frame.aimY = 0;
  } else if (turnable) {
    // Camera turn: Z and X, or the right stick when it does not aim (twin-stick aims with it).
    const stickTurn = !game.twinStick && Math.abs(c.padAim.x) > Math.abs(c.padAim.y) * 0.5 ? c.padAim.x : 0;
    renderer!.turnCamera!(c.turnKeys || stickTurn);
    if (c.dragTurn) renderer!.turnCameraBy?.(c.dragTurn * DRAG_RAD_PER_PX);
    if (!game.twinStick) {
      frame.aimX = 0;
      frame.aimY = 0;
    }
  }

  const yaw = renderer?.view?.().yaw ?? 0;
  if (looking) frame.look = lookHeading(yaw);

  // Movement: heading-relative driving when a pedal is down, else camera-relative.
  const ve = vehicle ? state.entities.find((e) => e.id === vehicle.entity) : undefined;
  const intent = ve ? driveIntent(c) : null;
  if (ve && vehicle && intent) {
    const v = driveVector(intent, { heading: ve.dir, speed: vehicle.speed, maxSpeed: vehicle.maxSpeed });
    frame.moveX = v.x;
    frame.moveY = v.y;
  } else if (heldThroughDoor(input, state.areaId, frame.moveX !== 0 || frame.moveY !== 0)) {
    frame.moveX = 0;
    frame.moveY = 0;
  } else {
    const m = rotateByYaw(frame.moveX, frame.moveY, yaw);
    frame.moveX = m.x;
    frame.moveY = m.y;
  }

  // Cursor: the world point under the mouse, or the cell tapped in build mode; in look
  // mode the cell in front, under the crosshair (F1).
  const pointer = looking ? null : game.pointer;
  const pe0 = looking ? state.entities.find((e) => e.id === state.player.entity) : undefined;
  if (looking) {
    const vs = ctx.viewSize;
    const hit = renderer && vs ? renderer.screenToWorld(vs.w / 2, vs.h / 2) : null;
    if (pe0 && frame.look !== undefined) frame.cursor = lookCursor(pe0.x, pe0.y, frame.look, hit);
  } else if (renderer && pointer) frame.cursor = renderer.screenToWorld(pointer.x, pointer.y);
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
      if (i === "view") {
        ctx.onCycleCamera?.();
        continue;
      }
      if (i === "option:1" || i === "option:2") {
        const cmd = optionCommand(stack, i === "option:1" ? 1 : 2);
        if (cmd) {
          frame.ui = cmd;
          break;
        }
        continue;
      }
      const cmd = resolveIntent(i, state, spec);
      if (cmd) {
        frame.ui = cmd;
        break;
      }
    }
  }
  // In a vehicle the Jump bit is the horn. On foot it climbs, jumps across, vaults, rides
  // zip lines and drops (X1 exploration); a game without exploration has no jump, so drop it.
  if (!vehicle && !spec.open.explore) frame.buttons &= ~Button.Jump;
  return frame;
}
