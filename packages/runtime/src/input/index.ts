import type { View } from "@gen/spec";
import type { InputSource } from "../contracts";

export interface InputOptions {
  /** Element that receives keyboard focus and pointer events (the game container). */
  target: HTMLElement;
  view: View;
  /** Top view: aim with the mouse / right stick when the game uses twin-stick aiming. */
  twinStick: boolean;
}

/** Keyboard, mouse, gamepad and touch input. Stub: replaced by the input work. */
export function createInput(_options: InputOptions): InputSource {
  throw new Error("input not implemented yet");
}
