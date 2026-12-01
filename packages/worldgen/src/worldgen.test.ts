import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BEATS, LAYOUTS, available, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkWorld, listSlots } from "./index";
import { sideReach } from "./check/side";
import { jumper } from "./physics";
import { ALL_LAYOUTS, syntheticSpec } from "./synthetic";

const report = (spec: GameSpec, seed?: number) => {
  const world = buildWorld(spec, seed);
  const rep = checkWorld(spec, world);
  return { world, rep, msg: rep.issues.slice(0, 8).map((i) => `[${i.area}] ${i.kind}: ${i.what}`).join("\n") };
};

describe("fixtures", () => {
  for (const [name, spec] of Object.entries(FIXTURES)) {
    it(`${name}: deterministic for a seed, different across seeds`, () => {
      const a = JSON.stringify(buildWorld(spec));
      const b = JSON.stringify(buildWorld(spec));
      expect(a).toBe(b);
      expect(JSON.stringify(buildWorld(spec, spec.meta.seed + 1))).not.toBe(a);
    });

    it(`${name}: passes every static check over many seeds`, () => {
      for (const seed of [spec.meta.seed, 1, 2, 3, 7, 42, 99, 1234, 31337, 65535]) {
        const { rep, msg } = report(spec, seed);
        expect(rep.ok, `seed ${seed}\n${msg}`).toBe(true);
      }
    });

    // Regional games build one area per region; open worlds build one open area for all districts plus
    // interiors (their shape is checked in src/open/open.test.ts).
    if (!(name in REGIONAL_FIXTURES)) continue;
    it(`${name}: one area per region with anchors and exits wired`, () => {
      const world = buildWorld(spec);
      expect(Object.keys(world.areas).sort()).toEqual(spec.regions.map((r) => r.id).sort());
      expect(world.startArea).toBe(spec.start);
      expect(world.areas[spec.start]!.anchors[world.startAnchor]).toBeDefined();
      for (const r of spec.regions) {
        const area = world.areas[r.id]!;
        expect(area.id).toBe(r.id);
        for (const l of r.landmarks) expect(area.anchors[l.id], `${r.id} ${l.id}`).toBeDefined();
        for (const c of r.connections) {
          const exit = area.exits.find((e) => e.toArea === c.to);
          expect(exit, `${r.id} -> ${c.to}`).toBeDefined();
          expect(world.areas[c.to]!.anchors[exit!.toAnchor]).toBeDefined();
          expect(area.anchors[`to:${c.to}`]).toBeDefined();
        }
        if (r.boss) expect(area.spawns.some((s) => s.kind === "boss" && s.ref === r.boss)).toBe(true);
      }
    });
  }
});

describe("beats produce something recognisable", () => {
  // Regional games: one area per region (open worlds place landmarks as sites; src/open/open.test.ts).
  for (const [name, spec] of Object.entries(REGIONAL_FIXTURES)) {
    it(name, () => {
      const world = buildWorld(spec);
      for (const r of spec.regions) {
        const a = world.areas[r.id]!;
        const count = (b: string) => r.beats.filter((x) => x.beat === b).length;
        const objs = (t: string) => a.spawns.filter((s) => s.objectType === t).length;
        expect(objs("checkpoint"), `${r.id} rest`).toBeGreaterThanOrEqual(count("rest"));
        for (const b of r.beats.filter((x) => x.beat === "treasure" && x.ref))
          expect(a.spawns.some((s) => s.props?.item === b.ref), `${r.id} treasure ${b.ref}`).toBe(true);
        for (const b of r.beats.filter((x) => (x.beat === "npc" || x.beat === "shop") && x.ref))
          expect(a.spawns.some((s) => s.kind === "npc" && s.ref === b.ref), `${r.id} npc ${b.ref}`).toBe(true);
        for (const b of r.beats.filter((x) => x.beat === "landmark" && x.ref)) expect(a.anchors[b.ref]).toBeDefined();
        if (count("secret")) expect(Object.keys(a.anchors).some((k) => k.startsWith("secret:"))).toBe(true);
        if (count("boss")) expect(a.anchors.boss).toBeDefined();
        if (count("miniboss")) expect(a.rooms.some((x) => x.beat === "miniboss") || a.anchors.miniboss).toBeTruthy();
        for (const n of spec.npcs.filter((x) => x.region === r.id)) expect(a.spawns.some((s) => s.kind === "npc" && s.ref === n.id), n.id).toBe(true);
        for (const o of spec.objects.filter((x) => x.region === r.id)) expect(a.spawns.some((s) => s.ref === o.id), o.id).toBe(true);
      }
    });
  }

  it("combat rooms lock and seal in the dungeon", () => {
    const world = buildWorld(FIXTURES.top_lanternfox!);
    const rooms = world.areas.mill_cellars!.rooms.filter((r) => r.beat === "combat_room");
    expect(rooms.length).toBeGreaterThan(0);
    for (const r of rooms) expect(r.lock && r.seal).toBe(true);
  });
});

describe("gates are physically honoured", () => {
  it("the dash gate out of the pinewood needs dash", () => {
    const spec = FIXTURES.side_emberwake!;
    const area = buildWorld(spec).areas.pinewood!;
    const exit = area.exits.find((e) => e.toArea === "frozen_stair")!;
    const reaches = (ab: string[]) => {
      const r = sideReach(area, jumper(spec.player, ab), { abilities: new Set(ab), closed: new Set() }, area.anchors.start!);
      for (let y = exit.rect.y; y <= exit.rect.y + exit.rect.h; y++) for (let x = exit.rect.x - 2; x <= exit.rect.x; x++) if (r.stand.has(y * area.w + x)) return true;
      return false;
    };
    expect(reaches(["wall_jump"])).toBe(false);
    expect(reaches(["dash", "wall_jump"])).toBe(true);
  });

  it("key gates become doors carrying the gate", () => {
    const world = buildWorld(FIXTURES.side_emberwake!);
    const door = world.areas.frozen_stair!.spawns.find((s) => s.ref === "summit_gate");
    expect(door?.props?.gate).toEqual({ kind: "key", ref: "beacon_key", n: 1 });
    const key = world.areas.frozen_stair!.spawns.find((s) => s.props?.item === "beacon_key");
    expect(key).toBeDefined();
  });

  for (const gateAbility of ["dash", "double_jump", "wall_jump", "glide", "ground_pound", "swim"]) {
    it(`side ability gate ${gateAbility} holds in a linear stage`, () => {
      for (const seed of [1, 2, 3]) {
        const spec = syntheticSpec({ layout: "side_linear", seed, gate: "ability", gateAbility, abilities: [gateAbility], size: "S", difficulty: 3, jump: 3, speed: 3 });
        const { world, rep, msg } = report(spec);
        expect(rep.ok, msg).toBe(true);
        const area = world.areas.main!;
        const exit = area.exits.find((e) => e.toArea === "next")!;
        const geometric = !area.spawns.some((s) => s.props?.gate?.kind === "ability");
        if (!geometric) continue;
        const r = sideReach(area, jumper(spec.player, []), { abilities: new Set(), closed: new Set() }, area.anchors.start!);
        let hit = false;
        for (const k of r.stand) { const x = k % area.w; if (x >= exit.rect.x - 1) hit = true; }
        expect(hit, `${gateAbility} seed ${seed}: exit reachable without the ability`).toBe(false);
      }
    });
  }
});

describe("synthetic specs: every layout, beat, size and difficulty", () => {
  for (const layout of ALL_LAYOUTS) {
    it(`${layout} builds and passes checks`, () => {
      const sizes = ["S", "M", "L"] as const;
      for (let seed = 1; seed <= 9; seed++) {
        const spec = syntheticSpec({ layout, seed, size: sizes[seed % 3], difficulty: 1 + ((seed * 3) % 10) });
        const { rep, msg } = report(spec);
        expect(rep.ok, `${layout} seed ${seed}\n${msg}`).toBe(true);
      }
    });
  }

  it("every beat valid for a view builds in every layout of that view", () => {
    for (const layout of ALL_LAYOUTS) {
      const view = layout.startsWith("side") ? "side" : "top";
      const beats = available(BEATS, view);
      const spec = syntheticSpec({ layout, seed: 5, beats: ["intro", ...beats.filter((b) => b !== "intro" && b !== "exit").slice(0, 13), "exit"], size: "M", difficulty: 6 });
      expect(() => buildWorld(spec)).not.toThrow();
    }
    // Every enabled layout, top_open and top_interior included (W1, docs/OPENWORLD.md).
    expect(available(LAYOUTS).sort()).toEqual([...ALL_LAYOUTS].sort());
  });

  it("difficulty scales opposition", () => {
    const n = (d: number) => {
      let total = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const spec = syntheticSpec({ layout: "side_linear", seed, difficulty: d, size: "M", beats: ["intro", "gauntlet", "platforming", "gauntlet", "hazards", "gauntlet", "exit"] });
        total += buildWorld(spec).areas.main!.spawns.filter((s) => s.kind === "enemy").length;
      }
      return total;
    };
    expect(n(9)).toBeGreaterThan(n(1));
  });
});

describe("progression search", () => {
  const examples = join(__dirname, "../../pipeline/examples");
  const bundles = (() => { try { return readdirSync(examples).filter((d) => statSync(join(examples, d)).isDirectory()); } catch { return []; } })();
  for (const name of bundles) {
    it(`sample ${name} is completable across seeds`, () => {
      const raw = JSON.parse(readFileSync(join(examples, name, "bundle.json"), "utf8"));
      const spec = parseSpec(raw.spec ?? raw);
      for (const seed of [1, 2, 7, 42, 1234]) {
        const { rep, msg } = report(spec, seed);
        expect(rep.ok, `${name} seed ${seed}\n${msg}`).toBe(true);
      }
    });
  }

  it("fails a key that is never placed", () => {
    const spec = FIXTURES.side_emberwake!;
    const world = buildWorld(spec);
    const area = world.areas.frozen_stair!;
    area.spawns = area.spawns.filter((s) => s.props?.item !== "beacon_key");
    const rep = checkWorld(spec, world);
    expect(rep.issues.some((i) => i.area === "frozen_stair" && i.kind === "unreachable")).toBe(true);
    expect(rep.issues.some((i) => i.area === "summit")).toBe(true);
  });

  it("fails a lever placed behind its own door", () => {
    const spec = FIXTURES.side_emberwake!;
    const world = buildWorld(spec);
    const area = world.areas.frozen_stair!;
    const door = area.spawns.find((s) => s.ref === "summit_gate")!;
    // Turn the key door into a lever door whose lever stands on the far side of the gate.
    door.props!.gate = { kind: "flag", ref: "far_lever", n: 1 };
    const exit = area.exits.find((e) => e.toArea === "summit")!;
    area.spawns.push({ uid: "o999", kind: "object", ref: "far_lever_obj", objectType: "switch", x: exit.rect.x + 0.5 + (exit.rect.x === 0 ? 1 : -1), y: exit.rect.y + exit.rect.h, props: { flag: "far_lever" } });
    expect(checkWorld(spec, world).ok).toBe(false);
  });

  it("counts items for item gates", () => {
    const spec = parseSpec(JSON.parse(readFileSync(join(examples, "metroidvania_clockwork_city", "bundle.json"), "utf8")).spec);
    const world = buildWorld(spec, 1234);
    // With only the one mainspring a rule hands out, the clock heart stays shut.
    for (const a of Object.values(world.areas)) a.spawns = a.spawns.filter((s) => s.ref !== "reservoir_spring_chest" && s.ref !== "flume_spring_chest");
    expect(checkWorld(spec, world).issues.some((i) => i.area === "clock_heart")).toBe(true);
  });
});

describe("listSlots", () => {
  it("lists materials, decor and backdrops by slot key", () => {
    const world = buildWorld(FIXTURES.top_lanternfox!);
    const slots = listSlots(world);
    expect(slots).toEqual([...new Set(slots)].sort());
    expect(slots).toContain("terrain:dungeon:wall");
    expect(slots).toContain("terrain:village:floor");
    expect(slots).toContain("backdrop:swamp:far");
    expect(slots.some((s) => s.startsWith("prop:swamp:"))).toBe(true);
    expect(slots).toContain("landmark:old_mill");
    for (const s of slots) expect(s).toMatch(/^(terrain|cap|prop|landmark|backdrop|objtype):/);
  });
});

describe("hygiene", () => {
  it("never uses Math.random", () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && !p.endsWith(".test.ts") ? [p] : [];
    });
    for (const f of walk(join(__dirname))) expect(readFileSync(f, "utf8").includes("Math.random"), f).toBe(false);
  });
});
