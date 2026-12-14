import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { VISUAL_STATES, type AssetManifest, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { artBranchManifest, libraryManifest, stateArtManifest } from "../testing/stateArt";
import { resolveAssetsOffline } from "../assets/offline";
import { resolveStateSlots } from "../assets/states";
import { planVisuals, reconcileVisualIssues, stateImageCandidates } from "./plan";

/** What the asset stage resolves offline, with the state slots post-processed as AssetJob.finish does. */
function resolved(spec: GameSpec, manifest: AssetManifest): ResolvedAssets {
  const r = resolveAssetsOffline(spec, manifest, "");
  resolveStateSlots(spec, manifest, r.slots);
  return r;
}

describe("planVisuals", () => {
  it("covers every reachable state of the reference games, nothing missing, legacy wrecks not counted as matched", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      const c = planVisuals(spec, resolved(spec, libraryManifest), libraryManifest);
      expect(c.missing, name).toBe(0);
      expect(c.reachable, name).toBe(c.items.length);
      expect(c.matched + c.derived + c.generated + c.missing, name).toBe(c.reachable);
      expect(c.ms, name).toBeLessThan(50);
      // Today's wrecks are single views: the runtime's derived wreck covers them.
      for (const i of c.items.filter((x) => x.state === "vehicle.wreck")) expect(i.how, `${name} ${i.subject}`).toBe("derived");
    }
  });

  it("matches states to new art: effect flipbooks and a directional class wreck", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const c = planVisuals(city, resolved(city, stateArtManifest), stateArtManifest);
    const car = (city.vehicles ?? []).find((v) => v.kind === "car")!;
    expect(c.items.find((i) => i.state === "vehicle.wreck" && i.subject === car.id)).toEqual({ state: "vehicle.wreck", subject: car.id, how: "matched", slot: "vehicle:_wreck_car" });
    expect(c.items.find((i) => i.state === "world.explosion")).toMatchObject({ how: "matched", slot: "fx:explosion" });
    expect(c.items.find((i) => i.state === "vehicle.smoking" && i.subject === car.id)).toMatchObject({ how: "matched", slot: "fx:smoke" });
    expect(c.matched).toBeGreaterThan(0);
    expect(c.missing).toBe(0);
  });

  it("counts a frame state as matched only when the base art has that frame", () => {
    const side = FIXTURES.side_emberwake!;
    const r = resolved(side, libraryManifest);
    const c = planVisuals(side, r, libraryManifest);
    const byId = new Map(libraryManifest.assets.map((a) => [a.id, a]));
    for (const i of c.items.filter((x) => x.state === "enemy.hurt")) {
      const a = byId.get(r.slots[`enemy:${i.subject}`]?.asset ?? "");
      expect(i.how).toBe(a?.frames.hurt?.length ? "matched" : "derived");
    }
  });

  it("calls an image made for this game generated, and a state with no stand-in and no art missing", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const r = resolved(city, libraryManifest);
    const car = (city.vehicles ?? []).find((v) => v.kind === "car")!;
    r.slots[`vehicle:${car.id}#wreck`] = { asset: `gen:vehicle:${car.id}#wreck`, url: "x" };
    const table = VISUAL_STATES.map((s) => (s.id === "world.explosion" ? { ...s, standIn: undefined as never } : s));
    const c = planVisuals(city, r, libraryManifest, { table });
    expect(c.items.find((i) => i.state === "vehicle.wreck" && i.subject === car.id)?.how).toBe("generated");
    expect(c.generated).toBe(1);
    expect(c.missing).toBe(1);
    const issues = reconcileVisualIssues([{ code: "visual.state_uncovered", severity: "warn", path: "visuals.vehicle.wreck.x", message: "" }], c);
    expect(issues.map((i) => i.path)).toEqual(["visuals.world.explosion.*"]);
  });

  it("lists state images only when switched on, and never calls a model", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const c = planVisuals(city, resolved(city, libraryManifest), libraryManifest);
    expect(stateImageCandidates(city, c, {}, 4)).toEqual([]);
    const on = stateImageCandidates(city, c, { PIPELINE_STATE_IMAGES: "1" }, 4);
    expect(on.length).toBe(4);
    for (const n of on) expect(n.slots.some((s) => s.includes("#"))).toBe(true);
  });

  const art = artBranchManifest();
  it.skipIf(!art)("with stream I's state art, every vehicle wreck and blast is matched and nothing is missing", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      const c = planVisuals(spec, resolved(spec, art!), art!);
      expect(c.missing, name).toBe(0);
      for (const i of c.items.filter((x) => x.state === "vehicle.wreck" || x.state === "vehicle.explode" || x.state === "world.explosion")) expect(i.how, `${name} ${i.state} ${i.subject}`).toBe("matched");
    }
  });
});
