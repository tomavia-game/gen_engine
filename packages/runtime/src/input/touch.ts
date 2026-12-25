import { Button, type GameSpec, type SimState } from "@gen/spec";
import { heldBlockItems } from "./camera";
import { usesTwinStick } from "./relevance";
import type { DriveControl, OpenIntent } from "./openBindings";
import { handlingFor } from "../feel";

export type TouchLayoutMode = "foot" | "drive" | "build";

export interface TouchControl {
  id: "brake" | "handbrake" | "exit" | "horn" | "fire" | "place" | "mine" | "next" | "prev" | "leave" | "reload" | "map" | "craft" | "build" | "sneak" | "view";
  label: string;
  icon: string;
  bit?: number;
  drive?: DriveControl;
  intent?: OpenIntent;
  at: [number, number];
  size: "big" | "small";
}

export interface TouchLayout {
  mode: TouchLayoutMode;
  stick: "move" | "steer";
  tapToTarget: boolean;
  buttons: TouchControl[];
  top: TouchControl[];
  classic: boolean;
}

export const OPEN_BIG_SLOTS: [number, number][] = [[4.4, 4.4], [10.0, 2.9]];
export const OPEN_SMALL_SLOTS: [number, number][] = [[3.0, 10.2], [7.9, 8.6], [12.6, 7.0], [15.3, 2.9]];
export const FOOT_EXTRA: [number, number][] = [[3.0, 14.4], [7.6, 13.2], [12.2, 11.8]];
export const FOOT_EXTRA_TWIN: [number, number][] = [[15.9, 12.8], [20.0, 10.6], [20.4, 6.4]];
const TOP: [number, number][] = [[2.6, 2.6], [6.6, 2.6], [10.6, 2.6], [14.6, 2.6]];

export function touchMode(state: SimState): TouchLayoutMode {
  if (state.open?.vehicle) return "drive";
  if (state.open?.build) return "build";
  return "foot";
}

export function touchLayout(state: SimState, spec: GameSpec): TouchLayout {
  const mode = touchMode(state);
  const open = state.open;
  const top: TouchControl[] = [];
  const addTop = (c: Omit<TouchControl, "at" | "size">) => top.push({ ...c, at: TOP[top.length]!, size: "small" });
  addTop({ id: "map", label: "Map", icon: "route", intent: "map" });
  const crafts = (open?.recipes.length ?? 0) > 0 || (spec.recipes?.length ?? 0) > 0;
  addTop({ id: "craft", label: crafts ? "Craft" : "Bag", icon: crafts ? "campfire" : "gem", intent: "craft" });
  if (mode !== "drive" && heldBlockItems(spec, state).length > 0) addTop({ id: "build", label: mode === "build" ? "Done" : "Build", icon: "plus", intent: "build" });
  if (mode === "foot" && spec.meta.view !== "side") addTop({ id: "view", label: "Camera", icon: "center", intent: "view" });

  if (mode === "drive") {
    const armed = !!open?.vehicle?.weapon || (open?.arsenal?.weapons.length ?? 0) > 0;
    const buttons: TouchControl[] = [
      { id: "brake", label: "Brake", icon: "down", drive: "brake", at: OPEN_BIG_SLOTS[0]!, size: "big" },
      { id: "handbrake", label: "Drift", icon: "dash", bit: Button.Dash, at: OPEN_BIG_SLOTS[1]!, size: "big" },
      { id: "exit", label: "Get out", icon: "door", bit: Button.Interact, at: OPEN_SMALL_SLOTS[0]!, size: "small" },
      { id: "horn", label: "Horn", icon: "sound", bit: Button.Jump, at: OPEN_SMALL_SLOTS[1]!, size: "small" },
    ];
    if (armed) buttons.push({ id: "fire", label: "Fire", icon: "shot", bit: Button.Attack, at: OPEN_SMALL_SLOTS[2]!, size: "small" });
    return { mode, stick: "steer", tapToTarget: false, buttons, top, classic: false };
  }
  if (mode === "build") {
    const several = heldBlockItems(spec, state).length > 1;
    const buttons: TouchControl[] = [
      { id: "place", label: "Place", icon: "plus", bit: Button.Attack, at: OPEN_BIG_SLOTS[0]!, size: "big" },
      { id: "mine", label: "Mine", icon: "bomb", bit: Button.Secondary, at: OPEN_BIG_SLOTS[1]!, size: "big" },
    ];
    if (several) {
      buttons.push({ id: "next", label: "Next", icon: "chevron", bit: Button.Next, at: OPEN_SMALL_SLOTS[0]!, size: "small" });
      buttons.push({ id: "prev", label: "Prev", icon: "chevron", bit: Button.Prev, at: OPEN_SMALL_SLOTS[1]!, size: "small" });
    }
    buttons.push({ id: "leave", label: "Done", icon: "check", intent: "build", at: OPEN_SMALL_SLOTS[2]!, size: "small" });
    return { mode, stick: "move", tapToTarget: true, buttons, top: top.filter((t) => t.id !== "build"), classic: false };
  }
  const buttons: TouchControl[] = [];
  const extra = usesTwinStick(spec) ? FOOT_EXTRA_TWIN : FOOT_EXTRA;
  const guns = open?.arsenal?.weapons.length ?? 0;
  if (guns > 0) buttons.push({ id: "reload", label: "Reload", icon: "restart", bit: Button.Reload, at: extra[0]!, size: "small" });
  if (guns > 1) buttons.push({ id: "next", label: "Swap", icon: "chevron", bit: Button.Next, at: extra[1]!, size: "small" });
  const crouch = !!handlingFor(spec)?.move.crouch;
  if (state.player.abilities.includes("sneak") || crouch) {
    buttons.push({ id: "sneak", label: crouch ? "Crouch" : "Sneak", icon: "down", intent: "sneak", at: extra[buttons.length]!, size: "small" });
  }
  return { mode, stick: "move", tapToTarget: false, buttons, top, classic: true };
}
