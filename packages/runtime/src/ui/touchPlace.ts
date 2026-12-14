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

/**
 * How far the widest touch cluster reaches from its safe corner at medium, in em: across to
 * a button's far edge and up to its top. Every slot table (TouchControls' and the open
 * world's, input/touch.ts) lies within it; `touchPlace.test.ts` holds that.
 */
export const TOUCH_REACH_EM = { x: 22.35, y: 18.3 } as const;

/** Room the move stick's resting spot takes from its edge, in em (its centre 8em in, radius 4.2em: TouchControls `Stick`). */
export const STICK_REST_EM = 12.2;

/**
 * The font size for touch buttons at a size larger than medium, or undefined (small and
 * medium are drawn as before). Large buttons scale up only as far as the screen has room:
 * the widest cluster stays inside the safe area across and up, and, without a twin-stick
 * aim stick under the buttons, clear of the move stick's resting spot on the other side,
 * but never below medium for that. Every length of a button is in its own em, so the
 * cluster shrinks as a whole and no two buttons come closer than at medium. A phone held
 * upright is where this bites (a 320 px wide screen fits large buttons about medium-sized).
 */
export function touchFitSize(touch: TouchLayoutOptions, twin: boolean): string | undefined {
  const s = TOUCH_SCALE[touch.size];
  if (s <= 1) return undefined;
  // The safe insets as styles.ts defines --gx-el and the rest, written out: a mirrored layout names only the side it is anchored to.
  const inset = (side: "left" | "right" | "top" | "bottom", min: string) => `max(${min}, env(safe-area-inset-${side}))`;
  const across = `(100cqw - ${inset("left", "1em")} - ${inset("right", "1em")})`;
  const fitX = `calc(${across} / ${r3(TOUCH_REACH_EM.x * s)})`;
  const fitY = `calc((100cqh - ${inset("top", ".9em")} - ${inset("bottom", ".9em")}) / ${r3(TOUCH_REACH_EM.y * s)})`;
  const near = twin ? "1em" : `max(${r3(1 / s)}em, min(1em, calc((${across} - ${STICK_REST_EM}em) / ${r3(TOUCH_REACH_EM.x * s)})))`;
  return `min(${near}, ${fitX}, ${fitY})`;
}

/** The circle a button covers, in em from its safe corner (x toward the middle, y up). For tests and checks. */
export function touchButtonCircle(at: readonly [number, number], big: boolean, touch: TouchLayoutOptions): { x: number; y: number; r: number } {
  const s = TOUCH_SCALE[touch.size];
  const r = (TOUCH_BUTTON_EM[big ? "big" : "small"] * s) / 2;
  return { x: at[0] * s, y: at[1] * s + r, r };
}
