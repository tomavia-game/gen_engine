import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { VISUAL_STATES, type AssetManifest, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { artBranchManifest, legacyManifest, stateArtManifest } from "../testing/stateArt";
import { resolveAssetsOffline } from "../assets/offline";
import { resolveStateSlots } from "../assets/states";
import { planVisuals, reconcileVisualIssues } from "./plan";
import { visualStateIssues } from "@gen/verify";

function resolved(spec: GameSpec, manifest: AssetManifest): ResolvedAssets {
  const r = resolveAssetsOffline(spec, manifest, "");
  resolveStateSlots(spec, manifest, r.slots);
  return r;
}

describe("planVisuals", () => {
  it("covers every reachable state of the reference games, nothing missing, legacy wrecks not counted as matched", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      const c = planVisuals(spec, resolved(spec, legacyManifest), legacyManifest);
      expect(c.missing, name).toBe(0);
      expect(c.reachable, name).toBe(c.items.length);
      expect(c.matched + c.derived + c.generated + c.missing, name).toBe(c.reachable);
      expect(c.ms, name).toBeLessThan(50);
      for (const i of c.items.filter((x) => x.state === "vehicle.wreck")) expect(i.how, `${name} ${i.subject}`).toBe("derived");
    }
  });

  it("matches states to new art: effect flipbooks and a directional class wreck", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const c = planVisuals(city, resolved(city, stateArtManifest), stateArtManifest);
    const car = (city.vehicles ?? []).find((v) => v.kind === "car")!;
    expect(c.items.find((i) => i.state === "vehicle.wreck" && i.subject === car.id)).toEqual({ state: "vehicle.wreck", subject: car.id, how: "matched", slot: "vehicle:_wreck_car", name: car.name });
    expect(c.items.find((i) => i.state === "world.explosion")).toMatchObject({ how: "matched", slot: "fx:explosion" });
    expect(c.items.find((i) => i.state === "vehicle.smoking" && i.subject === car.id)).toMatchObject({ how: "matched", slot: "fx:smoke" });
    const old = resolved(city, stateArtManifest);
    delete old.slots["fx:smoke"];
    expect(planVisuals(city, old, stateArtManifest).items.find((i) => i.state === "vehicle.smoking" && i.subject === car.id)).toMatchObject({ how: "derived" });
    const side = FIXTURES.side_emberwake!;
    const rs = resolved(side, stateArtManifest);
    rs.slots["fx:smoke"] = { asset: "fx_smoke_seq" };
    for (const i of planVisuals(side, rs, stateArtManifest).items) expect(i.how === "matched" && i.slot === "fx:smoke").toBe(false);
    expect(c.matched).toBeGreaterThan(0);
    expect(c.missing).toBe(0);
  });

  it("counts a frame state as matched only when the base art has that frame", () => {
    const side = FIXTURES.side_emberwake!;
    const r = resolved(side, legacyManifest);
    const c = planVisuals(side, r, legacyManifest);
    const byId = new Map(legacyManifest.assets.map((a) => [a.id, a]));
    for (const i of c.items.filter((x) => x.state === "enemy.hurt")) {
      const a = byId.get(r.slots[`enemy:${i.subject}`]?.asset ?? "");
      expect(i.how).toBe(a?.frames.hurt?.length ? "matched" : "derived");
    }
  });

  it("calls an image made for this game generated, and a state with no stand-in and no art missing", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const r = resolved(city, legacyManifest);
    const car = (city.vehicles ?? []).find((v) => v.kind === "car")!;
    r.slots[`vehicle:${car.id}#wreck`] = { asset: `gen:vehicle:${car.id}#wreck`, url: "x" };
    const table = VISUAL_STATES.map((s) => (s.id === "world.explosion" ? { ...s, standIn: undefined as never } : s));
    const c = planVisuals(city, r, legacyManifest, { table });
    expect(c.items.find((i) => i.state === "vehicle.wreck" && i.subject === car.id)?.how).toBe("generated");
    expect(c.generated).toBe(1);
    expect(c.missing).toBe(1);
    const issues = reconcileVisualIssues([{ code: "visual.state_uncovered", severity: "warn", path: "visuals.vehicle.wreck.x", message: "" }], c);
    expect(issues.map((i) => i.path)).toEqual(["visuals.world.explosion.*"]);
  });

  it("does not count a sprite made for this game as having poses it lacks", () => {
    const side = FIXTURES.side_emberwake!;
    const r = resolved(side, legacyManifest);
    const lib = new Map(legacyManifest.assets.map((a) => [a.id, a]));
    const hero = lib.get(r.slots.player!.asset)!;
    r.slots.player = { asset: "gen:player", url: "u" };
    r.assets["gen:player"] = { ...hero, id: "gen:player", frames: { idle: hero.frames.idle! } };
    const c = planVisuals(side, r, legacyManifest);
    expect(c.items.find((i) => i.state === "player.hurt")).toMatchObject({ how: "derived" });
    r.assets["gen:player"] = { ...r.assets["gen:player"]!, frames: { idle: hero.frames.idle!, hurt: hero.frames.idle! } };
    expect(planVisuals(side, r, legacyManifest).items.find((i) => i.state === "player.hurt")).toMatchObject({ how: "generated", slot: "player" });
  });

  it("finds a state missing on the real table when the thing's own art is unresolved, and the report gets the issue", () => {
    const side = FIXTURES.side_emberwake!;
    const r = resolved(side, legacyManifest);
    const enemy = side.enemies[0]!;
    delete r.slots[`enemy:${enemy.id}`];
    const c = planVisuals(side, r, legacyManifest);
    expect(c.missing).toBeGreaterThan(0);
    const hurt = c.items.find((i) => i.state === "enemy.hurt" && i.subject === enemy.id)!;
    expect(hurt).toEqual({ state: "enemy.hurt", subject: enemy.id, how: "missing", slot: `enemy:${enemy.id}`, name: enemy.name });
    expect(c.items.filter((i) => i.how === "missing").every((i) => i.subject === enemy.id)).toBe(true);
    expect(visualStateIssues(side)).toEqual([]);
    const issues = reconcileVisualIssues([], c);
    const mine = issues.find((i) => i.path === `visuals.enemy.hurt.${enemy.id}`)!;
    expect(mine.code).toBe("visual.state_uncovered");
    expect(mine.message).toMatch(/is unresolved/);
  });

  it("finds an unresolved vehicle's wreck missing in an open world", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const r = resolved(city, legacyManifest);
    const car = (city.vehicles ?? []).find((v) => v.kind === "car")!;
    delete r.slots[`vehicle:${car.id}`];
    const c = planVisuals(city, r, legacyManifest);
    expect(c.items.find((i) => i.state === "vehicle.wreck" && i.subject === car.id)?.how).toBe("missing");
    expect(c.items.find((i) => i.state === "vehicle.burning" && i.subject === car.id)?.how).toBe("missing");
    expect(c.items.find((i) => i.state === "vehicle.smoking" && i.subject === car.id)?.how).toBe("derived");
  });

  it("answers whether new art is needed from the base part and the state images", () => {
    const side = FIXTURES.side_emberwake!;
    const r = resolved(side, legacyManifest);
    const c = planVisuals(side, r, legacyManifest, {
      base: { matched: 10, poor: 2, wrong_kind: 1, generated: 1, reused: 0, none: 1, items: [] },
      stateImages: [{ state: "player.hurt", subject: "player", slot: "player", how: "made", frame: "gen:player hurt" }, { state: "boss.tell", subject: "b", slot: "boss:b", how: "budget" }],
    });
    expect(c.needsNewArt).toBe(2 + 1 + 1 + 1);
    expect(c.madeNewArt).toBe(1 + 1);
    expect(c.base?.wrong_kind).toBe(1);
  });

  const art = artBranchManifest();
  it.skipIf(!art)("with stream I's state art, every vehicle wreck and blast is matched and nothing is missing", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      const c = planVisuals(spec, resolved(spec, art!), art!);
      expect(c.missing, name).toBe(0);
      const open = !!spec.open;
      for (const i of c.items.filter((x) => x.state === "vehicle.wreck" || x.state === "vehicle.explode" || x.state === "world.explosion")) expect(i.how, `${name} ${i.state} ${i.subject}`).toBe(open ? "matched" : "derived");
      for (const i of c.items.filter((x) => x.state === "vehicle.smoking" || x.state === "vehicle.burning")) expect(i.how === "matched" && (i.slot ?? "").startsWith("fx:"), `${name} ${i.state} ${i.subject}`).toBe(open);
      for (const i of c.items.filter((x) => x.state === "block.mined" || x.state === "object.broken")) expect(i.how === "matched" && (i.slot ?? "").startsWith("fx:"), `${name} ${i.state} ${i.subject}`).toBe(false);
    }
  });
});

describe("a bundle made before DRAWN_FX, recomputed today", () => {
  function oldResolved(spec: GameSpec): ResolvedAssets {
    const r = resolveAssetsOffline(spec, stateArtManifest, "");
    resolveStateSlots(spec, stateArtManifest, r.slots);
    r.slots["fx:fire"] = { asset: "fx_fire_loop" };
    r.slots["fx:smoke"] = { asset: "fx_smoke_seq" };
    return r;
  }
  const fireOrSmoke = (how: string, slot?: string) => how === "matched" && (slot === "fx:fire" || slot === "fx:smoke");

  it("an open world with the slots: painted fire and smoke are matched, as both open-world renderers now draw them", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const car = (city.vehicles ?? []).find((v) => v.kind === "car")!;
    const items = planVisuals(city, oldResolved(city), stateArtManifest).items;
    expect(items.find((i) => i.state === "vehicle.burning" && i.subject === car.id)).toMatchObject({ how: "matched", slot: "fx:fire" });
    expect(items.find((i) => i.state === "vehicle.smoking" && i.subject === car.id)).toMatchObject({ how: "matched", slot: "fx:smoke" });
  });

  it("an open world without the slots: the same states are derived (the stand-in is drawn)", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const r = oldResolved(city);
    delete r.slots["fx:fire"];
    delete r.slots["fx:smoke"];
    const items = planVisuals(city, r, stateArtManifest).items.filter((i) => i.state === "vehicle.burning" || i.state === "vehicle.smoking");
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) expect(fireOrSmoke(i.how, i.slot), `${i.state} ${i.subject}`).toBe(false);
  });

  it("a regional game with the slots: no regional renderer draws them, so nothing is matched by them", () => {
    const regional = Object.entries(FIXTURES).filter(([, spec]) => !spec.open);
    expect(regional.length).toBeGreaterThan(0);
    for (const [name, spec] of regional) {
      const items = planVisuals(spec, oldResolved(spec), stateArtManifest).items;
      for (const i of items) expect(fireOrSmoke(i.how, i.slot), `${name} ${i.state} ${i.subject}`).toBe(false);
    }
  });

  it("today's asset stage writes the fire and smoke slots for an open world only", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    expect(resolved(city, stateArtManifest).slots).toMatchObject({ "fx:fire": { asset: "fx_fire_loop" }, "fx:smoke": { asset: "fx_smoke_seq" } });
    for (const spec of Object.values(FIXTURES).filter((x) => !x.open)) {
      const r = resolved(spec, stateArtManifest);
      expect(r.slots["fx:fire"]).toBeUndefined();
      expect(r.slots["fx:smoke"]).toBeUndefined();
    }
  });
});
