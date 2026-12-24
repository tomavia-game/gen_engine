import { TOUCH_DEFAULTS, type ResolvedControls } from "@gen/spec";

export type TouchLayoutOptions = ResolvedControls["touch"];

export const TOUCH_SCALE: Record<TouchLayoutOptions["size"], number> = { small: 0.85, medium: 1, large: 1.2 };

export const TOUCH_BUTTON_EM = { small: 3.9, big: 5.2 } as const;

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function touchOptions(touch: Partial<TouchLayoutOptions> | null | undefined): TouchLayoutOptions {
  return { ...TOUCH_DEFAULTS, ...(touch ?? {}) };
}

export function stickSides(touch: TouchLayoutOptions): { move: "left" | "right"; aim: "left" | "right" } {
  return touch.stick === "right" ? { move: "right", aim: "left" } : { move: "left", aim: "right" };
}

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

export const TOUCH_REACH_EM = { x: 22.35, y: 18.3 } as const;

export const STICK_REST_EM = 12.2;

export function touchFitSize(touch: TouchLayoutOptions, twin: boolean): string | undefined {
  const s = TOUCH_SCALE[touch.size];
  if (s <= 1) return undefined;
  const inset = (side: "left" | "right" | "top" | "bottom", min: string) => `max(${min}, env(safe-area-inset-${side}))`;
  const across = `(100cqw - ${inset("left", "1em")} - ${inset("right", "1em")})`;
  const fitX = `calc(${across} / ${r3(TOUCH_REACH_EM.x * s)})`;
  const fitY = `calc((100cqh - ${inset("top", ".9em")} - ${inset("bottom", ".9em")}) / ${r3(TOUCH_REACH_EM.y * s)})`;
  const near = twin ? "1em" : `max(${r3(1 / s)}em, min(1em, calc((${across} - ${STICK_REST_EM}em) / ${r3(TOUCH_REACH_EM.x * s)})))`;
  return `min(${near}, ${fitX}, ${fitY})`;
}

export function touchButtonCircle(at: readonly [number, number], big: boolean, touch: TouchLayoutOptions): { x: number; y: number; r: number } {
  const s = TOUCH_SCALE[touch.size];
  const r = (TOUCH_BUTTON_EM[big ? "big" : "small"] * s) / 2;
  return { x: at[0] * s, y: at[1] * s + r, r };
}
