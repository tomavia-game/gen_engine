/**
 * Issue #143: weather "fog" as fog. It was drawn as big soft sprites in the palette's haze colour
 * spawned around the focus, which in the chase and first-person cameras hung between the lens and
 * the player as brown smudges. Fog is now distance haze: the scene fog closes in (far things fade
 * into it) while the ground round the player stays clear, in a grey taken from the sky's own fog
 * colour (grey-white by day, dark blue-grey at night), plus a few thin, faint banks lying on the
 * ground away from the player (weather.ts). The fog horn's "thicker fog" is a shorter haze distance.
 *
 * Pure numbers, so they are tested without WebGL; OpenWorld3D.applyDay applies them.
 */
import { mix } from "../../assets/color";

/** Tiles round the camera's focus (the player) that the haze never touches, in every camera: threats stay readable. */
export const FOG_CLEAR = 4;
/** Near-to-far span of the haze at full strength, tiles: past it the street is fog-coloured. */
export const FOG_SPAN = 14;
/**
 * The same for the overhead camera, which looks down on a small piece of the street: depth grows only
 * up the screen, so a shorter span lets the haze show over the far half of the view.
 */
export const FOG_SPAN_OVERHEAD = 6;
/** Seconds for the haze to roll most of the way in or out (a time constant). */
export const FOG_ROLL_S = 5;
/** The fog's own colour by day and by night, before the scene's sky colour is mixed in. */
export const FOG_DAY = 0xc9ced4;
export const FOG_NIGHT = 0x3b4456;
/** How much of the fog's own colour replaces the scene's at full strength. */
const FOG_TINT = 0.8;

/**
 * How thick the haze is for the sim's weather and lighting, 0 (none) to 1. Fog alone is a
 * mist; fog in a dark mood (the fog horn sets "eerie") is the full bank.
 */
export function fogTarget(weather: string | undefined, lighting: string | undefined): number {
  if (weather !== "fog") return 0;
  return lighting === "eerie" || lighting === "dark" || lighting === "night" ? 1 : 0.6;
}

/** One frame of the haze rolling toward its target. */
export function easeFog(cur: number, target: number, dt: number): number {
  const k = 1 - Math.exp(-Math.max(0, dt) / FOG_ROLL_S);
  const v = cur + (target - cur) * k;
  return Math.abs(v - target) < 1e-3 ? target : v;
}

/**
 * The haze's start and end distance from the camera. `near`/`far` are the clear-weather values,
 * `focus` the camera's distance to the player (the overhead camera's `dist`, the chase boom, 0 in
 * first person). Three's fog reads view depth, which is never more than the distance, so a point
 * within FOG_CLEAR of the player is never fogged.
 */
export function hazeRange(near: number, far: number, focus: number, amt: number, span = FOG_SPAN): { near: number; far: number } {
  if (!(amt > 0)) return { near, far };
  const a = Math.min(1, amt);
  const clear = focus + FOG_CLEAR;
  const n = Math.max(clear, near + (clear - near) * a);
  const f = far + (n + span - far) * a;
  return { near: n, far: Math.max(n + 6, Math.min(far, f)) };
}

/** The haze colour: the scene's fog colour (from the sky and the palette) taken toward a neutral grey for the hour. */
export function hazeColor(sceneFog: number, night: number, amt: number): number {
  if (!(amt > 0)) return sceneFog;
  const own = mix(FOG_DAY, FOG_NIGHT, Math.max(0, Math.min(1, night)));
  return mix(sceneFog, own, FOG_TINT * Math.min(1, amt));
}
