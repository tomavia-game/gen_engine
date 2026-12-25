export const TELEMETRY_PREF_KEY = "gx.telemetry";

type PrefStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface ConsentEnv {
  navigator?: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null;
  window?: { doNotTrack?: string | null } | null;
  storage?: () => PrefStorage | null | undefined;
}

function browserEnv(): ConsentEnv {
  const g = globalThis as { navigator?: ConsentEnv["navigator"]; window?: ConsentEnv["window"]; localStorage?: PrefStorage };
  return { navigator: g.navigator ?? null, window: g.window ?? null, storage: () => g.localStorage };
}

const on = (v: unknown) => v === "1" || v === "yes";

export function browserSaysNo(env: ConsentEnv = browserEnv()): boolean {
  try {
    const n = env.navigator;
    if (n && (on(n.doNotTrack) || n.globalPrivacyControl === true)) return true;
    return !!env.window && on(env.window.doNotTrack);
  } catch {
    return true;
  }
}

export function loadTelemetryPref(env: ConsentEnv = browserEnv()): "on" | "off" | null {
  try {
    const v = env.storage?.()?.getItem(TELEMETRY_PREF_KEY);
    return v === "off" || v === "on" ? v : null;
  } catch {
    return null;
  }
}

export function setTelemetryPref(value: boolean, env: ConsentEnv = browserEnv()): void {
  try {
    env.storage?.()?.setItem(TELEMETRY_PREF_KEY, value ? "on" : "off");
  } catch {
  }
}

export function telemetryAllowed(env: ConsentEnv = browserEnv()): boolean {
  return !browserSaysNo(env) && loadTelemetryPref(env) !== "off";
}
