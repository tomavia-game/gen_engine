import { BLOCKS, Button, CAMERA, type GameSpec, type InputFrame, type SimState, type UiCommand } from "@gen/spec";
import type { InputSource, Renderer } from "../contracts";
import type { GameInput } from "./dom";
import { driveIntent, driveVector } from "./drive";
import type { OpenIntent } from "./openBindings";
import { optionCommand, promptStack } from "./prompts";
import type { Vec } from "./stick";
import { handlingFor } from "../feel";
import { LookShaper } from "./feelLook";

export interface FrameContext {
  renderer: Pick<Renderer, "screenToWorld" | "view" | "turnCamera" | "turnCameraBy" | "lookBy" | "lookRate"> | null;
  state: SimState;
  spec: GameSpec;
  aimFrom?: { x: number; y: number };
  onCycleCamera?: () => void;
  viewSize?: { w: number; h: number };
}

export function lookHeading(yaw: number): number {
  const h = yaw - Math.PI / 2;
  return Math.atan2(Math.sin(h), Math.cos(h));
}

export function lookCursor(px: number, py: number, look: number, hit: { x: number; y: number } | null): { x: number; y: number } {
  const fx = Math.cos(look), fy = Math.sin(look);
  let d = hit ? (hit.x - px) * fx + (hit.y - py) * fy : BLOCKS.reach;
  if (!(d > 0.05)) d = BLOCKS.reach;
  d = Math.max(1, Math.min(BLOCKS.reach, d));
  return { x: px + fx * d, y: py + fy * d };
}

export const DRAG_RAD_PER_PX = 0.0065;

type OpenInput = InputSource & Pick<GameInput, "setProfile" | "setDriving" | "takeIntent" | "controls" | "pointer" | "touchTarget" | "twinStick"> & Partial<Pick<GameInput, "setLook" | "setPromptContext" | "setBuilding" | "clearSneak">>;

const STEP = 1 / 60;
const shapers = new WeakMap<InputSource, LookShaper>();

function shaperFor(input: InputSource, look: LookShaper["look"]): LookShaper {
  let s = shapers.get(input);
  if (!s || s.look !== look) shapers.set(input, (s = new LookShaper(look)));
  return s;
}

function openInput(input: InputSource): OpenInput | null {
  const i = input as Partial<OpenInput>;
  return typeof i.controls === "function" && typeof i.setProfile === "function" ? (input as OpenInput) : null;
}

export function rotateByYaw(x: number, y: number, yaw: number): Vec {
  if (!yaw) return { x, y };
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: x * c - y * s, y: x * s + y * c };
}

export function heldBlockItems(spec: GameSpec, state: SimState): string[] {
  const inv = state.player.inventory;
  return spec.items.filter((i) => i.kind === "block" && (inv[i.id] ?? 0) > 0).map((i) => i.id);
}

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
  game.setBuilding?.(!!open?.build);
  const stack = promptStack(state, spec);
  const H = handlingFor(spec);
  const hops = !!H && (!!H.move.jump || !!H.move.mantle);
  game.setPromptContext?.({ jump: stack.jump, padOptions: stack.padOptions, hop: hops });
  const frame = input.read(ctx.aimFrom);
  const c = game.controls();
  const view0 = renderer?.view?.();
  const looking = !!view0 && !!view0.mode && view0.mode !== "overhead" && typeof renderer?.lookBy === "function";
  game.setLook?.(looking);
  const turnable = typeof renderer?.turnCamera === "function";

  if (looking && H && !vehicle) {
    const L = CAMERA.look;
    const aim = state.feel?.aim ?? 0;
    const shaper = shaperFor(input, H.camera.look);
    const k = shaper.scale(aim);
    renderer!.lookBy!((c.look.x * L.mouse + c.touchLook.x * L.touch) * k, -(c.look.y * L.mouse + c.touchLook.y * L.touch) * k);
    const s = shaper.stick(c.padAim.x + c.touchAim.x, c.padAim.y + c.touchAim.y, STEP, aim);
    renderer!.lookRate?.(c.turnKeys * L.key * k + s.x * L.stick, -s.y * L.stick);
    frame.aimX = 0;
    frame.aimY = 0;
  } else if (looking) {
    const L = CAMERA.look;
    renderer!.lookBy!(c.look.x * L.mouse + c.touchLook.x * L.touch, -(c.look.y * L.mouse + c.touchLook.y * L.touch));
    const yawRate = c.turnKeys * L.key + (c.padAim.x + c.touchAim.x) * L.stick;
    const pitchRate = -(c.padAim.y + c.touchAim.y) * L.stick;
    renderer!.lookRate?.(yawRate, pitchRate);
    frame.aimX = 0;
    frame.aimY = 0;
  } else if (turnable) {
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

  const pointer = looking ? null : game.pointer;
  const pe0 = looking ? state.entities.find((e) => e.id === state.player.entity) : undefined;
  if (looking) {
    const vs = ctx.viewSize;
    const hit = renderer && vs ? renderer.screenToWorld(vs.w / 2, vs.h / 2) : null;
    if (pe0 && frame.look !== undefined) frame.cursor = lookCursor(pe0.x, pe0.y, frame.look, hit);
  } else if (renderer && pointer) frame.cursor = renderer.screenToWorld(pointer.x, pointer.y);
  else if (renderer && open?.build && game.touchTarget) frame.cursor = renderer.screenToWorld(game.touchTarget.x, game.touchTarget.y);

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
  if (!vehicle && !spec.open.explore && !hops) frame.buttons &= ~Button.Jump;
  if (H && !vehicle && frame.buttons & Button.Sneak && frame.buttons & (Button.Dash | Button.Jump) && state.feel?.stance === "crouch") {
    game.clearSneak?.();
    frame.buttons &= ~Button.Sneak;
  }
  return frame;
}
