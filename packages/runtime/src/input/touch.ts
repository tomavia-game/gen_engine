/**
 * Touch layouts for open worlds (docs/OPENWORLD.md, "Input"). Pure data: which
 * on-screen controls to show for the situation and what each one feeds into
 * `GameInput.touch`. The HUD draws them (it owns the DOM); the input layer owns what
 * they mean, so a layout change never needs a HUD change.
 *
 * Three layouts, all for two thumbs, the left thumb always on the stick:
 * - foot: the classic buttons, plus reload and next weapon with an arsenal, the sneak
 *   toggle with the `sneak` ability, and a top row with map, crafting (or bag), build
 *   and the camera view.
 * - drive: the left stick points where to go (push further to go faster); under the
 *   right thumb a big brake (hold to reverse) and a big drift (handbrake), get out,
 *   horn, and fire when the vehicle or the arsenal has a gun.
 * - build: place and mine under the right thumb, next and previous block, leave
 *   build mode; tapping the world targets the cell (`touch.tap`).
 */
import { Button, type GameSpec, type SimState } from "@gen/spec";
import { heldBlockItems } from "./camera";
import { usesTwinStick } from "./relevance";
import type { DriveControl, OpenIntent } from "./openBindings";

export type TouchLayoutMode = "foot" | "drive" | "build";

export interface TouchControl {
  id: "brake" | "handbrake" | "exit" | "horn" | "fire" | "place" | "mine" | "next" | "prev" | "leave" | "reload" | "map" | "craft" | "build" | "sneak" | "view";
  /** Short label under the button (also its aria label). */
  label: string;
  /** Suggested icon from the HUD's icon set. */
  icon: string;
  /** Held while pressed: feed `touch.button(bit, down)`. */
  bit?: number;
  /** Driving control while pressed: feed `touch.drive(control, down)`. */
  drive?: DriveControl;
  /** On tap: feed `touch.intent(intent)`. */
  intent?: OpenIntent;
  /**
   * Position of the button centre in em from the bottom-right safe corner (as the
   * HUD's classic slots), or for the top row, from the top-right corner.
   */
  at: [number, number];
  size: "big" | "small";
}

export interface TouchLayout {
  mode: TouchLayoutMode;
  /** What the left stick does: walk (camera-relative) or steer (point where to drive). */
  stick: "move" | "steer";
  /** Taps on the world pick the build cell (`touch.tap`). */
  tapToTarget: boolean;
  /** Right-thumb cluster, bottom right. */
  buttons: TouchControl[];
  /** Small buttons along the top right, away from both thumbs. */
  top: TouchControl[];
  /**
   * Classic actions the HUD should still show from its own foot layout (attack, dash,
   * secondary, special, interact, item), or none in the drive and build layouts.
   */
  classic: boolean;
}

/** Slots in em from the bottom-right corner; the same spacing as the HUD's classic slots. */
export const OPEN_BIG_SLOTS: [number, number][] = [[4.4, 4.4], [10.0, 2.9]];
export const OPEN_SMALL_SLOTS: [number, number][] = [[3.0, 10.2], [7.9, 8.6], [12.6, 7.0], [15.3, 2.9]];
/** Foot layout extras sit above the classic small slots so they never cover one. */
export const FOOT_EXTRA: [number, number][] = [[3.0, 14.4], [7.6, 13.2], [12.2, 11.8]];
/** With the twin-stick aim stick the classic small buttons sit higher (TouchControls TWIN_SLOTS); the extras go to their left, clear of the mission panel above. */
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
  // G2: the camera cycle (Y, RS) on touch, on foot; the renderer ignores it when it has one view.
  if (mode === "foot" && spec.meta.view !== "side") addTop({ id: "view", label: "View", icon: "center", intent: "view" });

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
  // G2: sneaking is a toggle on every device (the input layer holds Button.Sneak while it is on).
  if (state.player.abilities.includes("sneak")) {
    buttons.push({ id: "sneak", label: "Sneak", icon: "down", intent: "sneak", at: extra[buttons.length]!, size: "small" });
  }
  return { mode, stick: "move", tapToTarget: false, buttons, top, classic: true };
}
