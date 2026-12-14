/**
 * Where a touch button sits for the player's touch options (`ControlsSpec.touch`: the side
 * of the move stick and the button size). Pure, so the geometry is tested
 * (`touchPlace.test.ts`) and both touch layers (`TouchControls.tsx`, `open/OpenTouch.tsx`)
 * place buttons the same way.
 *
 * Slots are given as today: `[x, y]` in em from the bottom-right safe corner, x to the
 * centre of the button and y to its bottom edge (`.gx-tbtn` pulls the box half its width to
 * the right with a negative margin). With the stick on the right the cluster is mirrored to
 * the bottom-left safe corner; a size scales the slot offsets and the buttons alike, so
 * buttons that do not overlap at medium do not overlap at any size, and every button
 * stays inside its safe corner. The default (left, medium) is today's style, unchanged.
 */
import { TOUCH_DEFAULTS, type ResolvedControls } from "@gen/spec";

export type TouchLayoutOptions = ResolvedControls["touch"];

/** Button scale per size: small about 0.85, large about 1.2. */
export const TOUCH_SCALE: Record<TouchLayoutOptions["size"], number> = { small: 0.85, medium: 1, large: 1.2 };

/** Diameter of a touch button in em at medium (`.gx-tbtn`, `.gx-tbtn.is-big` in styles.ts). */
export const TOUCH_BUTTON_EM = { small: 3.9, big: 5.2 } as const;

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function touchOptions(touch: Partial<TouchLayoutOptions> | null | undefined): TouchLayoutOptions {
  return { ...TOUCH_DEFAULTS, ...(touch ?? {}) };
}

/** The side of each stick: the move stick on the chosen side; the twin-stick aim stick on the other. */
export function stickSides(touch: TouchLayoutOptions): { move: "left" | "right"; aim: "left" | "right" } {
  return touch.stick === "right" ? { move: "right", aim: "left" } : { move: "left", aim: "right" };
}

/** The inline style of a touch button at a slot. */
export function touchButtonStyle(at: readonly [number, number], big: boolean, touch: TouchLayoutOptions): Record<string, string> {
  if (touch.stick !== "right" && touch.size === "medium") {
    return { right: `calc(var(--gx-er) + ${at[0]}em)`, bottom: `calc(var(--gx-eb) + ${at[1]}em)` };
  }
  const s = TOUCH_SCALE[touch.size];
  const d = r3(TOUCH_BUTTON_EM[big ? "big" : "small"] * s);
  const h = r3(d / 2);
  const left = touch.stick === "right";
  return {
    [left ? "left" : "right"]: `calc(var(--gx-e${left ? "l" : "r"}) + ${r3(at[0] * s)}em)`,
    bottom: `calc(var(--gx-eb) + ${r3(at[1] * s)}em)`,
    width: `${d}em`,
    height: `${d}em`,
    margin: left ? `-${h}em 0 0 -${h}em` : `-${h}em -${h}em 0 0`,
  };
}

/** The circle a button covers, in em from its safe corner (x toward the middle, y up). For tests and checks. */
export function touchButtonCircle(at: readonly [number, number], big: boolean, touch: TouchLayoutOptions): { x: number; y: number; r: number } {
  const s = TOUCH_SCALE[touch.size];
  const r = (TOUCH_BUTTON_EM[big ? "big" : "small"] * s) / 2;
  return { x: at[0] * s, y: at[1] * s + r, r };
}
