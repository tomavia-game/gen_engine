import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES, FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, Sim, SimEvent, SimState } from "@gen/spec";
import { BACKUP_SUFFIX, SAVED_TOAST, SaveSlot, createSaves, saveKey, specHash, type SaveStorage } from "./saves";

const city = OPEN_FIXTURES.open_saltmarrow!;

class MapStorage implements SaveStorage {
  map = new Map<string, string>();
  quota = Infinity;
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    let used = v.length;
    for (const [key, val] of this.map) if (key !== k) used += val.length;
    if (used > this.quota) throw new Error("QuotaExceededError");
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

/** Just enough of a Sim for the save controller: a serialisable counter. */
function fakeSim(spec: GameSpec): Sim & { n: number } {
  const sim = {
    spec,
    world: { seed: 1, areas: {}, startArea: "", startAnchor: "" },
    n: 0,
    state: { open: { clock: { day: 2 }, region: "harbor_row" } } as unknown as SimState,
    step() {},
    drainEvents: () => [],
    inject() {},
    save: () => JSON.stringify({ n: sim.n }),
    load(s: string) {
      const d = JSON.parse(s) as { n?: number };
      if (typeof d.n !== "number") throw new Error("bad save");
      sim.n = d.n;
    },
    solidAt: () => false,
  };
  return sim;
}

describe("save slot", () => {
  it("hashes specs stably and tells them apart", () => {
    expect(specHash(city)).toBe(specHash(JSON.parse(JSON.stringify(city)) as GameSpec));
    expect(specHash(city)).not.toBe(specHash({ ...city, meta: { ...city.meta, title: city.meta.title + "!" } }));
    expect(specHash(city)).toMatch(/^[0-9a-f]{16}$/);
    // A version that differs only in its controls is the same game to a save (design review 1, item 6).
    expect(specHash({ ...city, controls: { keyboard: { interact: ["KeyN"] } } })).toBe(specHash(city));
  });

  it("keys saves by game id, else by a slug of the title", () => {
    expect(saveKey(city, "g_123")).toBe("gen:save:g_123");
    expect(saveKey(city)).toBe("gen:save:t-saltmarrow-after-dark");
  });

  it("writes, reads back and keeps the previous save as the backup", () => {
    const st = new MapStorage();
    let t = 100;
    const slot = new SaveSlot({ spec: city, seed: 7, gameId: "g1", storage: st, now: () => t });
    expect(slot.read()).toBeNull();
    expect(slot.write("A", "Day 1, Old Quarter")).toBe(true);
    t = 200;
    expect(slot.write("B", "Day 2, Harbor Row")).toBe(true);
    const s = slot.read()!;
    expect(s).toMatchObject({ v: 1, game: "g1", version: "draft", seed: 7, sim: "B", label: "Day 2, Harbor Row", savedAt: 200 });
    expect(JSON.parse(st.getItem("gen:save:g1" + BACKUP_SUFFIX)!).sim).toBe("A");
  });

  it("falls back to the backup when the slot is damaged", () => {
    const st = new MapStorage();
    const slot = new SaveSlot({ spec: city, seed: 7, gameId: "g1", storage: st });
    slot.write("A", "one");
    slot.write("B", "two");
    st.setItem("gen:save:g1", "{not json");
    expect(slot.read()?.sim).toBe("A");
  });

  it("refuses a save from a different spec or seed", () => {
    const st = new MapStorage();
    new SaveSlot({ spec: city, seed: 7, gameId: "g1", storage: st }).write("A", "x");
    expect(new SaveSlot({ spec: city, seed: 8, gameId: "g1", storage: st }).read()).toBeNull();
    const changed = { ...city, meta: { ...city.meta, tagline: "changed" } };
    expect(new SaveSlot({ spec: changed, seed: 7, gameId: "g1", storage: st }).read()).toBeNull();
    expect(new SaveSlot({ spec: city, seed: 7, gameId: "g1", storage: st }).read()?.sim).toBe("A");
  });

  it("runs without storage, and when storage throws", () => {
    const none = new SaveSlot({ spec: city, seed: 7, storage: null });
    expect(none.write("A", "x")).toBe(false);
    expect(none.read()).toBeNull();
    const broken: SaveStorage = {
      getItem: () => { throw new Error("SecurityError"); },
      setItem: () => { throw new Error("SecurityError"); },
      removeItem: () => { throw new Error("SecurityError"); },
    };
    const b = new SaveSlot({ spec: city, seed: 7, storage: broken });
    expect(b.write("A", "x")).toBe(false);
    expect(b.read()).toBeNull();
    expect(() => b.clear()).not.toThrow();
  });

  it("drops the backup to make room when the quota is full", () => {
    const st = new MapStorage();
    const slot = new SaveSlot({ spec: city, seed: 7, gameId: "g1", storage: st });
    slot.write("A".repeat(400), "x");
    slot.write("B".repeat(400), "x");
    st.quota = 1200;
    expect(slot.write("C".repeat(400), "x")).toBe(true);
    expect(slot.read()?.sim.startsWith("C")).toBe(true);
  });
});

describe("game saves in the shell", () => {
  it("only open worlds save", () => {
    const sim = fakeSim(FIXTURES.top_lanternfox!);
    expect(createSaves({ spec: FIXTURES.top_lanternfox!, seed: 1, sim: () => sim, loaded: () => {} })).toBeNull();
  });

  it("writes on a save event, adds a Saved toast, and continues from it", () => {
    const st = new MapStorage();
    const sim = fakeSim(city);
    let loaded = 0;
    const saves = createSaves({ spec: city, seed: 7, gameId: "g1", storage: st, sim: () => sim, loaded: () => loaded++ })!;
    expect(saves.peek()).toBeNull();
    sim.n = 5;
    const events: SimEvent[] = [{ t: "save", label: "Day 3, Harbor Row, 4 of 6 story missions" }];
    saves.handle(events);
    expect(events[1]).toEqual({ t: "toast", text: SAVED_TOAST });
    expect(saves.peek()?.label).toBe("Day 3, Harbor Row, 4 of 6 story missions");

    // Reload the page: a new sim from the same spec and seed, then Continue.
    const fresh = fakeSim(city);
    const again = createSaves({ spec: city, seed: 7, gameId: "g1", storage: st, sim: () => fresh, loaded: () => loaded++ })!;
    expect(again.continueGame()).toBe(true);
    expect(fresh.n).toBe(5);
    expect(loaded).toBe(1);
  });

  it("labels a save from the state when the event has none", () => {
    const st = new MapStorage();
    const sim = fakeSim(city);
    const saves = createSaves({ spec: city, seed: 7, storage: st, sim: () => sim, loaded: () => {} })!;
    saves.handle([{ t: "save", label: "" }]);
    expect(saves.peek()?.label).toBe("Day 2, Harbor Row");
  });

  it("shows no toast when the write fails, and keeps the game when a save cannot load", () => {
    const sim = fakeSim(city);
    const saves = createSaves({ spec: city, seed: 7, storage: null, sim: () => sim, loaded: () => {} })!;
    const events: SimEvent[] = [{ t: "save", label: "x" }];
    saves.handle(events);
    expect(events).toHaveLength(1);

    const st = new MapStorage();
    const s2 = createSaves({ spec: city, seed: 7, gameId: "g", storage: st, sim: () => sim, loaded: () => {} })!;
    s2.slot.write(JSON.stringify({ broken: true }), "x");
    sim.n = 9;
    expect(s2.continueGame()).toBe(false);
    expect(sim.n).toBe(9);
  });
});

/**
 * What a revision does to saved progress (docs/feedback/streams/e-revise.md, design-review-1
 * ruling 6). The page loads the new version under the same game id (PlayClient passes the
 * version number), so the slot is the same; what decides is the spec hash and the seed.
 */
describe("saves across a revision", () => {
  const revised: GameSpec = { ...city, meta: { ...city.meta, tagline: city.meta.tagline + " (edit 1)" } };

  it("a save of the old version is neither loaded nor offered in the revised version", () => {
    const st = new MapStorage();
    const sim = fakeSim(city);
    const v1 = createSaves({ spec: city, seed: 7, gameId: "g1", version: "1", storage: st, sim: () => sim, loaded: () => {} })!;
    sim.n = 5;
    v1.handle([{ t: "save", label: "Day 3" }]);
    expect(v1.peek()).not.toBeNull();

    // Same game id, the revision's version and spec, same seed (a revision keeps the seed).
    const fresh = fakeSim(revised);
    let loaded = 0;
    const v2 = createSaves({ spec: revised, seed: 7, gameId: "g1", version: "2", storage: st, sim: () => fresh, loaded: () => loaded++ })!;
    expect(v2.peek()).toBeNull(); // no Continue on the title screen
    expect(v2.continueGame()).toBe(false);
    expect(fresh.n).toBe(0);
    expect(loaded).toBe(0);
    // The old save stays in storage until the new version's first save replaces it.
    expect(st.getItem("gen:save:g1")).toContain('"version":"1"');
    fresh.n = 1;
    v2.handle([{ t: "save", label: "Day 1" }]);
    expect(v2.peek()?.label).toBe("Day 1");
  });

  it("the version number alone does not decide: a new version with the very same spec keeps the save", () => {
    // Why the creator is told "starts over" for a revision but not for a version that changes
    // nothing the hash covers (stream D's controls; a balance edit that only moves bundle.balance).
    const st = new MapStorage();
    const sim = fakeSim(city);
    const v1 = createSaves({ spec: city, seed: 7, gameId: "g1", version: "1", storage: st, sim: () => sim, loaded: () => {} })!;
    sim.n = 4;
    v1.handle([{ t: "save", label: "Day 2" }]);
    const fresh = fakeSim(city);
    const v2 = createSaves({ spec: city, seed: 7, gameId: "g1", version: "2", storage: st, sim: () => fresh, loaded: () => {} })!;
    expect(v2.continueGame()).toBe(true);
    expect(fresh.n).toBe(4);
  });

  it("regional games keep no saves at all, so a revision has no progress to lose", () => {
    for (const spec of Object.values(FIXTURES)) {
      if (spec.open) continue;
      expect(createSaves({ spec, seed: 1, gameId: "g1", version: "2", storage: new MapStorage(), sim: () => fakeSim(spec), loaded: () => {} })).toBeNull();
    }
  });
});
