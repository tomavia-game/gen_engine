/**
 * F1 (docs/FLESHOUT.md): which camera a 3D open world uses. The game starts in
 * `spec.meta.camera` (absent means overhead) unless the player picked one for this
 * game on this device (pause menu or the cycle key). The choice is remembered per game
 * (keyed like the browser save: published id, else title slug), so changing the camera
 * in one game never overrides another creator's choice. The old device-wide key
 * (`gx.camera`) is ignored and cleared on the next save.
 * Only enabled `CAMERA_MODES` are offered; the overhead camera always is.
 */
import { CAMERA_MODES, type CameraMode, type GameSpec } from "@gen/spec";
import { saveKey } from "./saves";

/** The pre-fix device-wide key: read by nothing, removed when a per-game choice is saved. */
const LEGACY_CAMERA_KEY = "gx.camera";

/** The storage key of one game's camera choice. */
export function cameraKey(spec: GameSpec, gameId?: string): string {
  return `${LEGACY_CAMERA_KEY}:${saveKey(spec, gameId)}`;
}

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

/** The choice remembered for this game on this device, or null. Storage that fails means no choice. */
export function loadCameraPref(spec: GameSpec, gameId?: string): string | null {
  try {
    return globalThis.localStorage?.getItem(cameraKey(spec, gameId)) ?? null;
  } catch {
    return null;
  }
}

export function saveCameraPref(m: CameraMode, spec: GameSpec, gameId?: string): void {
  try {
    globalThis.localStorage?.setItem(cameraKey(spec, gameId), m);
    globalThis.localStorage?.removeItem(LEGACY_CAMERA_KEY);
  } catch {
    /* storage blocked: the choice lasts for this session */
  }
}
