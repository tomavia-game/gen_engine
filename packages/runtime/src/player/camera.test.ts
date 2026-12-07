/** #23: the camera choice is remembered per game, never across games. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { cameraKey, initialCamera, loadCameraPref, saveCameraPref } from "./camera";

const city: GameSpec = { ...OPEN_FIXTURES.open_saltmarrow!, meta: { ...OPEN_FIXTURES.open_saltmarrow!.meta, camera: "chase" } };
const vale: GameSpec = { ...OPEN_FIXTURES.open_sundered_vale!, meta: { ...OPEN_FIXTURES.open_sundered_vale!.meta, camera: "first" } };

describe("per-game camera choice", () => {
  const map = new Map<string, string>();
  const g = globalThis as { localStorage?: unknown };
  const had = g.localStorage;
  beforeEach(() => {
    map.clear();
    g.localStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    };
  });
  afterEach(() => {
    g.localStorage = had;
  });

  it("a choice saved for one game id does not change another game's starting camera", () => {
    saveCameraPref("overhead", city, "cnfgameaaaa");
    expect(initialCamera(city, loadCameraPref(city, "cnfgameaaaa"))).toBe("overhead");
    expect(initialCamera(vale, loadCameraPref(vale, "xaegamebbbb"))).toBe("first");
    // The same spec published under another id keeps its creator's camera too.
    expect(initialCamera(city, loadCameraPref(city, "othergame"))).toBe("chase");
  });

  it("without a published id the choice is keyed by title, like the browser save", () => {
    saveCameraPref("first", city);
    expect(loadCameraPref(city)).toBe("first");
    expect(loadCameraPref(vale)).toBeNull();
    expect(cameraKey(city)).not.toBe(cameraKey(vale));
  });

  it("the old device-wide key is ignored and cleared on the next save", () => {
    map.set("gx.camera", "overhead");
    expect(initialCamera(vale, loadCameraPref(vale, "xaegamebbbb"))).toBe("first");
    saveCameraPref("chase", vale, "xaegamebbbb");
    expect(map.has("gx.camera")).toBe(false);
  });
});
