import { describe, expect, it } from "vitest";
import { browserSaysNo, loadTelemetryPref, setTelemetryPref, telemetryAllowed, TELEMETRY_PREF_KEY, whyNotAllowed, type ConsentEnv } from "./consent";

function memory(initial?: string) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(TELEMETRY_PREF_KEY, initial);
  return {
    map,
    storage: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    },
  };
}

const broken = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceeded");
  },
  removeItem: () => undefined,
};

describe("telemetry consent", () => {
  const prefs: (string | undefined)[] = [undefined, "on", "off", "garbage"];
  const signals: { name: string; env: Omit<ConsentEnv, "storage">; says: boolean }[] = [
    { name: "no signal", env: { navigator: {}, window: {} }, says: false },
    { name: "navigator.doNotTrack", env: { navigator: { doNotTrack: "1" }, window: {} }, says: true },
    { name: "window.doNotTrack", env: { navigator: {}, window: { doNotTrack: "1" } }, says: true },
    { name: "Global Privacy Control", env: { navigator: { globalPrivacyControl: true }, window: {} }, says: true },
    { name: "doNotTrack 0", env: { navigator: { doNotTrack: "0" }, window: { doNotTrack: "unspecified" } }, says: false },
  ];

  for (const sig of signals) {
    for (const pref of prefs) {
      it(`${sig.name}, stored ${pref ?? "nothing"}`, () => {
        const { storage } = memory(pref);
        const env: ConsentEnv = { ...sig.env, storage: () => storage };
        expect(browserSaysNo(env)).toBe(sig.says);
        expect(telemetryAllowed(env)).toBe(pref === "on" || (pref !== "off" && !sig.says));
      });
    }
  }

  it("says why nothing is recorded", () => {
    const asks = { doNotTrack: "1" };
    const why = (navigator: ConsentEnv["navigator"], pref?: string) => whyNotAllowed({ navigator, storage: () => memory(pref).storage });
    expect(why({})).toBeNull();
    expect(why(asks)).toBe("browser");
    expect(why(asks, "on")).toBeNull();
    expect(why(asks, "off")).toBe("switched_off");
    expect(why({}, "off")).toBe("switched_off");
  });

  it("broken or missing storage means no stored choice", () => {
    expect(loadTelemetryPref({ storage: () => broken })).toBeNull();
    expect(telemetryAllowed({ navigator: {}, storage: () => broken })).toBe(true);
    expect(telemetryAllowed({ navigator: {}, storage: () => { throw new Error("denied"); } })).toBe(true);
    expect(telemetryAllowed({ navigator: {}, storage: () => null })).toBe(true);
    expect(() => setTelemetryPref(false, { storage: () => broken })).not.toThrow();
  });

  it("remembers the switch", () => {
    const { storage, map } = memory();
    const env: ConsentEnv = { navigator: {}, storage: () => storage };
    setTelemetryPref(false, env);
    expect(map.get(TELEMETRY_PREF_KEY)).toBe("off");
    expect(telemetryAllowed(env)).toBe(false);
    setTelemetryPref(true, env);
    expect(loadTelemetryPref(env)).toBe("on");
    expect(telemetryAllowed(env)).toBe(true);
  });

  it("works in Node with no browser globals", () => {
    expect(() => telemetryAllowed()).not.toThrow();
  });
});
