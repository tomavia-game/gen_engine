import { CAMERA_MODES, type CameraMode, type GameSpec } from "@gen/spec";
import { saveKey } from "./saves";

const LEGACY_CAMERA_KEY = "gx.camera";

export function cameraKey(spec: GameSpec, gameId?: string): string {
  return `${LEGACY_CAMERA_KEY}:${saveKey(spec, gameId)}`;
}

export function cameraModes(): CameraMode[] {
  return (Object.keys(CAMERA_MODES) as CameraMode[]).filter((m) => (CAMERA_MODES[m] as { enabled?: boolean }).enabled !== false);
}

function valid(m: unknown): m is CameraMode {
  return typeof m === "string" && (cameraModes() as string[]).includes(m);
}

export function initialCamera(spec: GameSpec, pref: string | null): CameraMode {
  if (valid(pref)) return pref;
  const m = spec.meta.camera;
  return valid(m) ? m : "overhead";
}

export function nextCamera(m: CameraMode): CameraMode {
  const all = cameraModes();
  const i = all.indexOf(m);
  return all[(i + 1) % all.length] ?? "overhead";
}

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
  }
}
