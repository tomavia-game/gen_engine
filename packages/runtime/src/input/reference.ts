/**
 * The controls list for open worlds, as data for the HUD's "What now?" panel and the
 * pause menu (docs/OPENWORLD.md, "Input"). Rows come from the same tables the input
 * layer acts on (`controlLabel`), grouped by situation so a player in a car reads how
 * to drive, and one on foot how to fight and build. Pure.
 */
import { Button, type CameraMode, type GameSpec, type SimState, type View } from "@gen/spec";
import type { InputKind } from "../contracts";
import type { Action } from "./bindings";
import { controlLabel, type OpenAction } from "./openBindings";
import { heldBlockItems } from "./camera";

export interface ControlRow {
  action: Action | "move" | "aim" | OpenAction;
  /** What it does, in plain words. */
  name: string;
  /** Keys or buttons, first is the main one. */
  labels: string[];
}

export interface ControlGroup {
  title: "On foot" | "Driving" | "Building" | "Menus";
  rows: ControlRow[];
  /** The group that matches what the player is doing now; the HUD lists it first. */
  current: boolean;
}

/**
 * Controls of an open world for a device. `relevant` is the HUD's button mask (which
 * classic actions the game uses); `twinStick` whether the game aims with a second stick.
 */
export function openControlGroups(
  spec: GameSpec, state: SimState, kind: InputKind, view: View, relevant: number, twinStick: boolean,
  /** F1: the camera in use; "chase" and "first" look with the mouse, stick or a drag. */
  camera: CameraMode = "overhead",
): ControlGroup[] {
  const looking = camera !== "overhead" && spec.meta.render === "3d";
  const label = (a: ControlRow["action"]) => controlLabel(a, kind, view, "open");
  const row = (action: ControlRow["action"], name: string): ControlRow => ({ action, name, labels: label(action) });
  const has = (bit: number) => (relevant & bit) !== 0;
  const open = state.open;
  const arsenal = !!spec.open?.arsenal;
  const vehicles = (spec.vehicles?.length ?? 0) > 0;
  const blocks = (spec.blocks?.length ?? 0) > 0;
  const groups: ControlGroup[] = [];

  const foot: ControlRow[] = [row("move", "Move")];
  if (looking) foot.push(row("camera", "Look and aim"));
  else if (twinStick || kind === "keyboard") foot.push(row(kind === "keyboard" ? "target" : "aim", "Aim"));
  if (has(Button.Attack)) foot.push(row("attack", arsenal ? "Fire" : "Attack"));
  if (has(Button.Secondary)) foot.push(row("secondary", blocks ? "Secondary, mine" : "Secondary"));
  if (has(Button.Special)) foot.push(row("special", "Special"));
  if (has(Button.Dash)) foot.push(row("dash", "Sprint or dodge"));
  foot.push(row("interact", vehicles ? "Talk, use, get in" : "Talk, use"));
  // G2: the prompt stack's other choices, climbing and sneaking, only when the game has them.
  if ((spec.jobs?.length ?? 0) > 0 || (spec.properties?.length ?? 0) > 0 || !!spec.open?.life) {
    if (kind === "touch") foot.push(row("option", "Other choices: tap the line"));
    else {
      foot.push(row("option", "Second choice at a prompt"));
      foot.push(row("option2", "Third choice at a prompt"));
    }
  }
  if (has(Button.Jump)) foot.push(row("jump", "Jump, climb"));
  if (has(Button.Sneak)) foot.push(row("sneak", "Sneak (on or off)"));
  if (has(Button.Item)) foot.push(row("item", "Use item"));
  if (arsenal) {
    foot.push(row("reload", "Reload"));
    foot.push(row("next", "Next weapon"));
    if (kind !== "touch") foot.push(row("wheel", "Weapon wheel"));
    if (kind === "keyboard") foot.push(row("select", "Pick a weapon"));
  }
  if (!looking && kind !== "touch" && spec.meta.render === "3d") foot.push(row("camera", "Turn the camera"));
  if (spec.meta.render === "3d") foot.push(row("view", "Change the camera"));
  groups.push({ title: "On foot", rows: foot, current: !open?.vehicle && !open?.build });

  if (vehicles) {
    const drive: ControlRow[] = kind === "touch"
      ? [row("steer", "Point where to drive"), row("brake", "Brake, hold to reverse"), row("handbrake", "Drift"), row("exit", "Get out"), row("horn", "Horn")]
      : [
        row("accelerate", "Accelerate"),
        row("brake", "Brake, hold to reverse"),
        row("steer", kind === "gamepad" ? "Steer (or point where to go)" : "Steer"),
        row("handbrake", "Handbrake"),
        row("exit", "Get out"),
        row("horn", "Horn"),
      ];
    if (has(Button.Attack) || arsenal) drive.push({ action: "attack", name: "Fire from the vehicle", labels: kind === "gamepad" ? ["X"] : label("attack") });
    groups.push({ title: "Driving", rows: drive, current: !!open?.vehicle });
  }

  if (blocks) {
    const build: ControlRow[] = [
      row("build", "Build mode"),
      row("place", "Place a block"),
      row("mine", "Mine"),
      row(looking ? "camera" : "target", looking ? "Look at the cell" : kind === "gamepad" ? "Face the cell to build on" : "Pick the cell"),
    ];
    if (heldBlockItems(spec, state).length > 1 || kind !== "touch") build.push(row(kind === "keyboard" ? "select" : "next", "Pick a block"));
    groups.push({ title: "Building", rows: build, current: !!open?.build });
  }

  const menus: ControlRow[] = [row("map", "Map")];
  menus.push(row("craft", (spec.recipes?.length ?? 0) > 0 ? "Crafting" : "Bag"));
  if (kind === "keyboard" && (spec.recipes?.length ?? 0) > 0) menus.push(row("inventory", "Bag"));
  if (kind !== "touch") menus.push(row("pause", "Pause"));
  groups.push({ title: "Menus", rows: menus, current: false });

  return groups.sort((a, b) => Number(b.current) - Number(a.current));
}
