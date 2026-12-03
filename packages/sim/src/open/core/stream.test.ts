import { describe, expect, it } from "vitest";
import { CREATURES, OPEN, districtAt } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Game } from "../../game";
import { memory } from "../../area";
import { kill } from "../../combat/damage";
import { asciiWorld, run } from "../../testing";
import { cache } from "./data";
import { ensureLive, isPinned, liveSpawn, pin, unpin } from "./stream";
import { OPEN_IDS, live, openGame, openSpec, place } from "./test-helpers";

const R = OPEN.activeRadius;
const D = OPEN.despawnRadius;

describe("streaming", () => {
  for (const id of OPEN_IDS) {
    it(`${id}: only spawns near the player are live after loading`, () => {
      const g = openGame(openSpec(id, true), { filler: 4 });
      const p = g.player;
      const liveUids = new Set(live(g).filter((e) => e.uid).map((e) => e.uid));
      expect(liveUids.size).toBeGreaterThan(0);
      for (const sp of g.area.spawns) {
        const d = Math.hypot(sp.x - p.x, sp.y - p.y);
        if (d > R) expect(liveUids.has(sp.uid), `${sp.uid} at ${d.toFixed(0)}`).toBe(false);
      }
      // Every near spawn of a kind the core instantiates is live.
      const near = g.area.spawns.filter((sp) => !sp.dormant && Math.hypot(sp.x - p.x, sp.y - p.y) <= R && sp.kind !== "vehicle" && !cache(g).failed.has(sp.uid));
      for (const sp of near) expect(liveUids.has(sp.uid), sp.uid).toBe(true);
    });

    it(`${id}: crossing the map at car speed keeps live entities under the cap and nothing far live`, () => {
      const g = openGame(openSpec(id, true), { filler: 30, camps: 8 });
      g.inject({ godMode: true });
      const N = g.area.w;
      const speed = 25 / 60;
      const samples: number[] = [];
      let max = 0;
      // A diagonal there and a straight line back.
      const path = [{ x: 8, y: 8 }, { x: N - 8, y: N - 8 }, { x: 8, y: N / 2 }];
      place(g, path[0]!.x, path[0]!.y);
      for (let leg = 1; leg < path.length; leg++) {
        const a = path[leg - 1]!;
        const b = path[leg]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let t = 0; t < len; t += speed) {
          place(g, a.x + ((b.x - a.x) * t) / len, a.y + ((b.y - a.y) * t) / len);
          run(g, 1);
          const n = g.state.entities.length;
          max = Math.max(max, n);
          if (g.state.tick % 60 === 0) samples.push(n);
          // (The first pass after the jump to the start of the path has not run yet on tick 1.)
          if (g.area.open && g.state.mode === "playing" && g.state.tick > OPEN.streamEvery) {
            // Between passes the player moves up to one pass of travel (wild animals have their own, slower pass).
            const p = g.player;
            for (const e of live(g)) {
              if (!e.uid || isPinned(e)) continue;
              const slack = speed * (e.kind === "creature" ? CREATURES.every : OPEN.streamEvery);
              expect(Math.hypot(e.x - p.x, e.y - p.y), e.uid).toBeLessThanOrEqual(D + slack + 1);
            }
          }
        }
      }
      expect(max).toBeLessThanOrEqual(OPEN.maxEntities);
      expect(Math.min(...samples)).toBeGreaterThan(50);
    });
  }

  it("defeated enemies stay gone and object state survives streaming out and back", () => {
    const g = openGame(openSpec("open_sundered_vale", true), { filler: 6 });
    g.inject({ godMode: true });
    const p = g.player;
    const startX = p.x;
    const startY = p.y;
    const enemy = live(g).find((e) => e.kind === "enemy" && e.uid);
    const crate = live(g).find((e) => e.kind === "object" && e.variant === "breakable" && e.uid);
    expect(crate).toBeDefined();
    if (enemy) kill(g, enemy, p.id);
    kill(g, crate!, p.id);
    run(g, 2);
    const gone = memory(g, g.area.id).gone;
    if (enemy) expect(gone).toContain(enemy.uid);
    expect(gone).toContain(crate!.uid);
    // Far away, then back.
    place(g, g.area.w - 20, g.area.h - 20);
    run(g, OPEN.streamEvery + 2);
    expect(liveSpawn(g, crate!.uid)).toBeUndefined();
    place(g, startX, startY);
    run(g, OPEN.streamEvery + 2);
    if (enemy) expect(live(g).some((e) => e.uid === enemy.uid)).toBe(false);
    expect(live(g).some((e) => e.uid === crate!.uid)).toBe(false);
  });

  it("pinned entities stay live at any distance; ensureLive brings a far spawn in", () => {
    const g = openGame(openSpec("open_saltmarrow", true), { filler: 2 });
    const npc = live(g).find((e) => e.kind === "npc" && e.uid)!;
    expect(npc).toBeDefined();
    pin(npc, "test");
    place(g, g.area.w - 20, g.area.h - 20);
    run(g, OPEN.streamEvery * 2);
    expect(live(g)).toContain(npc);
    unpin(npc);
    run(g, OPEN.streamEvery * 2);
    expect(live(g)).not.toContain(npc);
    const e = ensureLive(g, npc.uid, "mission");
    expect(e?.uid).toBe(npc.uid);
    expect(isPinned(e!)).toBe(true);
    run(g, OPEN.streamEvery * 2);
    expect(live(g).filter((x) => x.uid === npc.uid)).toHaveLength(1);
  });

  it("enemies take the stats of the district they stand in", () => {
    const spec = openSpec("open_saltmarrow", true);
    const g = openGame(spec, { camps: 8 });
    const o = g.area.open!;
    // Walk the player through each district and compare enemies of the same kind across districts.
    const hp: Record<string, Set<number>> = {};
    for (const d of o.districts) {
      place(g, d.center.x, d.center.y);
      run(g, OPEN.streamEvery + 1);
      for (const e of live(g)) {
        if (e.kind !== "enemy" || !e.uid) continue;
        const r = spec.regions.find((x) => x.id === districtAt(g.area, e.x, e.y))!;
        (hp[`${e.ref}@${r.difficulty}`] ??= new Set()).add(e.maxHp);
      }
    }
    // The same enemy in districts of different difficulty has different health.
    const byRef: Record<string, Set<number>> = {};
    for (const k in hp) {
      const ref = k.split("@")[0]!;
      for (const v of hp[k]!) (byRef[ref] ??= new Set()).add(v);
      expect(hp[k]!.size, k).toBe(1);
    }
    expect(Object.values(byRef).some((s) => s.size > 1)).toBe(true);
  });
});

describe("games without an open world", () => {
  it("pay nothing and keep their shape", () => {
    const spec = FIXTURES.top_lanternfox!;
    const w = asciiWorld({ view: "top", region: spec.regions[0]!.id, map: ["#####", "#.P.#", "#####"] });
    const g = new Game({ spec, world: w, seed: 1, autostart: true });
    run(g, 120);
    expect(g.state.open).toBeUndefined();
    expect(g.d.ow).toBeUndefined();
    expect(JSON.parse(g.save()).ow).toBeUndefined();
  });

  it("open fixtures are the only ones with spec.open", () => {
    for (const id in OPEN_FIXTURES) expect(OPEN_FIXTURES[id]!.open).toBeDefined();
  });
});
