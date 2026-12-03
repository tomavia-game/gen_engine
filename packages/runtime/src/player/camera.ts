/**
 * F1 (docs/FLESHOUT.md): which camera a 3D open world uses. The game starts in
 * `spec.meta.camera` (absent means overhead) unless the player picked one on this
 * device (pause menu or the cycle key), which is remembered like the 3D or 2D choice.
 * Only enabled `CAMERA_MODES` are offered; the overhead camera always is.
 */
import { CAMERA_MODES, type CameraMode, type GameSpec } from "@gen/spec";

const CAMERA_KEY = "gx.camera";

/** The camera modes this build offers, in the order the cycle key steps through them. */
export function cameraModes(): CameraMode[] {
  return (Object.keys(CAMERA_MODES) as CameraMode[]).filter((m) => (CAMERA_MODES[m] as { enabled?: boolean }).enabled !== false);
}

function valid(m: unknown): m is CameraMode {
  return typeof m === "string" && (cameraModes() as string[]).includes(m);
}

/** The mode a game starts in: the player's remembered choice, else the game's, else overhead. */
export function initialCamera(spec: GameSpec, pref: string | null): CameraMode {
  if (valid(pref)) return pref;
  const m = spec.meta.camera;
  return valid(m) ? m : "overhead";
}

/** The mode after `m` for the cycle key. */
export function nextCamera(m: CameraMode): CameraMode {
  const all = cameraModes();
  const i = all.indexOf(m);
  return all[(i + 1) % all.length] ?? "overhead";
}

/** The remembered choice on this device, or null. Storage that fails means no choice. */
export function loadCameraPref(): string | null {
  try {
    return globalThis.localStorage?.getItem(CAMERA_KEY) ?? null;
  } catch {
    return null;
  }
}

export function saveCameraPref(m: CameraMode): void {
  try {
    globalThis.localStorage?.setItem(CAMERA_KEY, m);
  } catch {
    /* storage blocked: the choice lasts for this session */
  }
}
