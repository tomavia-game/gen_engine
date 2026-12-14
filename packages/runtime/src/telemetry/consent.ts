/**
 * Whether this browser may send play telemetry (docs/feedback/streams/h-telemetry.md, decision 7).
 *
 * Off when the player switched it off in the pause menu (`localStorage` "gx.telemetry" = "off"),
 * or when the browser sends do-not-track or Global Privacy Control. The browser's signal wins:
 * a stored "on" does not override it, because the signal is the person's standing choice for
 * every site and the pause-menu row cannot be switched on while it is set. Storage that
 * fails (private mode, blocked site data) counts as "no stored choice", never as "on".
 *
 * The player's own off switch is the only thing telemetry ever stores on the device.
 */

export const TELEMETRY_PREF_KEY = "gx.telemetry";

type PrefStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** What the checks read; tests inject it, the browser uses the globals. */
export interface ConsentEnv {
  navigator?: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null;
  window?: { doNotTrack?: string | null } | null;
  /** Getter so that a throwing `localStorage` accessor is caught too. */
  storage?: () => PrefStorage | null | undefined;
}

function browserEnv(): ConsentEnv {
  const g = globalThis as { navigator?: ConsentEnv["navigator"]; window?: ConsentEnv["window"]; localStorage?: PrefStorage };
  return { navigator: g.navigator ?? null, window: g.window ?? null, storage: () => g.localStorage };
}

const on = (v: unknown) => v === "1" || v === "yes";

/** True when the browser asks sites not to track (do-not-track or Global Privacy Control). */
export function browserSaysNo(env: ConsentEnv = browserEnv()): boolean {
  try {
    const n = env.navigator;
    if (n && (on(n.doNotTrack) || n.globalPrivacyControl === true)) return true;
    return !!env.window && on(env.window.doNotTrack);
  } catch {
    // A browser whose signal cannot be read is treated as saying no.
    return true;
  }
}

/** The player's stored choice: "on", "off", or null when there is none (or storage fails). */
export function loadTelemetryPref(env: ConsentEnv = browserEnv()): "on" | "off" | null {
  try {
    const v = env.storage?.()?.getItem(TELEMETRY_PREF_KEY);
    return v === "off" || v === "on" ? v : null;
  } catch {
    return null;
  }
}

/** Remember the player's choice on this device. A blocked storage keeps it for this page only (the caller holds it). */
export function setTelemetryPref(value: boolean, env: ConsentEnv = browserEnv()): void {
  try {
    env.storage?.()?.setItem(TELEMETRY_PREF_KEY, value ? "on" : "off");
  } catch {
    /* storage blocked: the choice lasts while the page is open */
  }
}

/** May this browser send play telemetry now? */
export function telemetryAllowed(env: ConsentEnv = browserEnv()): boolean {
  return !browserSaysNo(env) && loadTelemetryPref(env) !== "off";
}
