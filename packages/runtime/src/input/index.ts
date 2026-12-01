import type { View } from "@gen/spec";
import type { InputKind, InputSource } from "../contracts";
import { createDomInput } from "./dom";

export interface InputOptions {
  /** Element that receives keyboard focus and pointer events (the game container). */
  target: HTMLElement;
  view: View;
  /** Top view: aim with the mouse / right stick when the game uses twin-stick aiming. */
  twinStick: boolean;
  /** Device to assume before any input arrives. Defaults to touch on coarse-pointer devices, else keyboard. */
  initialKind?: InputKind;
}

/**
 * Keyboard, mouse, gamepad and touch input.
 *
 * The returned object is also a `GameInput` (see `isGameInput`): the HUD uses
 * its extra methods to switch between game and menu mode, receive menu
 * navigation, tell it which buttons the game uses, and feed touch controls.
 * Mouse aim (`read(aimFrom)`) is in CSS pixels relative to `target`.
 */
export function createInput(options: InputOptions): InputSource {
  return createDomInput(options);
}

export { createDomInput, isGameInput, UI_ATTR, SCROLL_ATTR } from "./dom";
export type { GameInput, TouchFeed } from "./dom";
export { InputCore, ALL_BUTTONS } from "./core";
export type { InputMode } from "./core";
export { readPads } from "./gamepad";
export type { PadLike, PadState } from "./gamepad";
export { radialDeadZone, clampUnit } from "./stick";
export { relevantButtons, usesTwinStick } from "./relevance";
export * from "./bindings";
export * from "./openBindings";
export type { RawControls } from "./core";
export { readFrame, rotateByYaw, resolveIntent, heldBlockItems, type FrameContext } from "./camera";
export { driveIntent, driveVector, DRIVE_TUNING, type DriveIntent, type DriveState } from "./drive";
export { touchLayout, touchMode, type TouchControl, type TouchLayout, type TouchLayoutMode } from "./touch";
export { openControlGroups, type ControlGroup, type ControlRow } from "./reference";
