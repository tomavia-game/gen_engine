import { FIXTURES } from "@gen/spec/fixtures";
import { Phase, signatureFits, type GameSpec, type PowerId, type Signature } from "@gen/spec";
import { describe, expect, it } from "vitest";
import { buildWorld, checkWorld } from "../../index";
import { FINALE, KINDS, siteLab } from "./index";

const SIDE = ["side_linear", "side_vertical", "side_hub", "side_arena"];
const TOP = ["top_town", "top_overworld", "top_dungeon", "top_chambers", "top_arena"];
const POWERS: PowerId[] = ["gravity_flip", "time_stop", "recall", "world_swap", "size_shift"];

const signed = (view: "side" | "top", s: Partial<Signature> & Pick<Signature, "power">, layouts: string[] = [], seed = 1): GameSpec => {
  const spec = structuredClone(view === "side" ? FIXTURES.side_emberwake! : FIXTURES.top_lanternfox!);
  spec.meta.seed = seed;
  spec.signature = { name: "The Turn", rule: "", lesson: "", use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery", ...s };
  layouts.forEach((l, i) => { if (spec.regions[i]) spec.regions[i]!.layout = l as GameSpec["regions"][number]["layout"]; });
  return spec;
};

const cases = (["side", "top"] as const).flatMap((view) => POWERS.filter((power) => signatureFits({ power, use: "tap" }, view)).map((power) => ({ view, power })));

describe("sites", () => {
  it.each(cases)("puts $power in every region of a $view game, and a finale after the last", ({ view, power }) => {
    const spec = signed(view, { power });
    const w = buildWorld(spec, 1);
    for (const r of spec.regions) {
      const sites = w.areas[r.id]!.sites ?? [];
      expect(sites.filter((s) => s.required).length, r.id).toBeGreaterThan(0);
      for (const s of sites) {
        expect(s.power).toBe(power);
        expect(s.plan.length).toBeGreaterThan(1);
        expect(s.entry).toBeDefined();
      }
    }
    const first = w.areas[spec.start]!.sites!.filter((s) => s.required);
    expect(first[0]!.role).toBe("teach");
    const last = Object.values(w.areas).filter((a) => a.id.endsWith(FINALE));
    expect(last).toHaveLength(1);
    expect(last[0]!.sites!.every((s) => s.role === "finale" && s.required)).toBe(true);
    const kinds = Object.values(w.areas).flatMap((a) => (a.sites ?? []).filter((s) => s.required).map((s) => s.kind));
    expect(new Set(kinds).size).toBeGreaterThanOrEqual(3);
  });

  it.each(cases)("passes the world checks with $power in every $view layout", ({ view, power }) => {
    const all = view === "side" ? SIDE : TOP;
    for (let k = 0; k < all.length; k++) {
      const layouts = [0, 1, 2].map((i) => all[(k + i) % all.length]!);
      const spec = signed(view, { power, finale: k % 2 ? "escape" : "duel" }, layouts, k + 1);
      const bad = checkWorld(spec, buildWorld(spec, k + 1)).issues;
      expect(bad.map((i) => `${layouts.join()} ${i.area} ${i.what}`)).toEqual([]);
    }
  });

  it.each(cases)("puts a source for a borrowed $power where it is used, in reach", ({ view, power }) => {
    const spec = signed(view, { power, limit: "cooldown" });
    spec.signature!.twists = [{ region: spec.regions[1]!.id, twist: "borrowed" }];
    const w = buildWorld(spec, 5);
    expect(checkWorld(spec, w).issues).toEqual([]);
    const area = w.areas[spec.regions[1]!.id]!;
    const all = [...area.spawns, ...area.sites!.flatMap((s) => s.spawns ?? [])];
    expect(all.filter((s) => s.objectType === "power_source").length).toBeGreaterThan(0);
  });

  it("is the same world every time", () => {
    const spec = signed("side", { power: "time_stop", finale: "siege" });
    expect(JSON.stringify(buildWorld(spec, 7))).toBe(JSON.stringify(buildWorld(structuredClone(spec), 7)));
  });

  it("leaves a game without a signature alone", () => {
    const w = buildWorld(FIXTURES.side_emberwake!, 3);
    expect(Object.keys(w.areas)).toEqual(FIXTURES.side_emberwake!.regions.map((r) => r.id));
    for (const a of Object.values(w.areas)) expect("sites" in a || "phase" in a).toBe(false);
  });

  it("gives the second power from its region on, and teaches it there", () => {
    const spec = signed("side", { power: "world_swap" });
    const at = spec.regions[1]!.id;
    spec.signature!.second = { power: "size_shift", region: at };
    const w = buildWorld(spec, 2);
    const there = w.areas[at]!.sites!.filter((s) => s.required);
    expect(there[0]).toMatchObject({ role: "teach", power: "size_shift" });
    expect(w.areas[spec.start]!.sites!.every((s) => s.power === "world_swap")).toBe(true);
  });

  it("can build every kind of site in every view it names", () => {
    for (const k of KINDS) for (const view of k.views) {
      const made = [1, 3, 5].flatMap((speed) => [1, 5].flatMap((jump) => [[], ["double_jump", "dash", "wall_jump"]].map((abilities) => {
        const spec = signed(view, { power: k.power });
        spec.player = { ...spec.player, speed: speed as 1, jump: jump as 1, abilities: abilities as GameSpec["player"]["abilities"] };
        spec.items = spec.items.filter((i) => i.kind !== "ability");
        return siteLab(spec, { kind: k.id, seed: 5 });
      })));
      expect(made.some(Boolean), `${k.id} ${view}`).toBe(true);
    }
  });
});

describe("two versions of a place", () => {
  it.each([["side", SIDE], ["top", TOP]] as const)("never takes a rung or a wall out of either version in %s view", (view, all) => {
    let split = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const layouts = [0, 1, 2].map((i) => all[(seed + i) % all.length]!);
      for (const a of Object.values(buildWorld(signed(view, { power: "world_swap" }, layouts, seed), seed).areas))
        a.phase?.forEach((p, i) => {
          if (p === Phase.Both) return;
          split++;
          expect(a.tiles[i], `${a.id} cell ${i} seed ${seed}`).toBe(0);
        });
    }
    expect(split).toBeGreaterThan(20);
  });

  it("splits the enemies between them, but not the ones a quest or a sealed room needs", () => {
    const spec = signed("top", { power: "world_swap" });
    const w = buildWorld(spec, 4);
    let split = 0;
    for (const a of Object.values(w.areas)) {
      const sealed = a.rooms.filter((r) => r.lock || r.seal).map((r) => r.rect);
      for (const s of a.spawns.filter((x) => x.kind === "enemy")) {
        const p = a.phase?.[Math.floor(s.y) * a.w + Math.floor(s.x)] ?? Phase.Both;
        if (p === Phase.Both) continue;
        split++;
        expect(sealed.some((r) => s.x >= r.x && s.x < r.x + r.w && s.y >= r.y && s.y <= r.y + r.h)).toBe(false);
      }
    }
    expect(split).toBeGreaterThan(0);
  });
});
