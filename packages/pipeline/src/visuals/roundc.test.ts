/**
 * Two faults of the judge of kind that round C's live records show (docs/study/2026-12-16/data, job.json `visuals`),
 * held on the stored games themselves.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { AssetManifest, GameBundle } from "@gen/spec";
import { baseCoverage, baseNeeds } from "./base";
import { isBeastVehicle, kindContext, wrongKindBy } from "./kind";
import { judgeLook, type SpriteLook } from "./judge";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const stored = (slug: string) => JSON.parse(readFileSync(new URL(`docs/study/2026-12-16/data/${slug}/bundle.json`, root), "utf8")) as GameBundle;
const look = (o: Partial<SpriteLook>): SpriteLook => ({ figures: "one", body: "object", species: "none", sex: "unclear", age: "unclear", object: "none", limbs: "none", trade: "none", ...o });

describe("round C, Dust and Iron: horses and a wagon in a frontier town", () => {
  const b = stored("dry-gulch");
  const ctx = kindContext(b.spec);
  const byId = new Map(library.assets.map((a) => [a.id, a]));

  it("the live record called five mounts and the wagon the wrong kind for their era or for missing police paint", () => {
    const job = JSON.parse(readFileSync(new URL("docs/study/2026-12-16/data/dry-gulch/job.json", root), "utf8"));
    const rows = job.visuals.base.items.filter((r: { slot: string; why?: string }) => r.slot.startsWith("vehicle:") && /fantasy figure in a modern setting|without police markings/.test(r.why ?? ""));
    expect(rows.length).toBe(5);
  });

  it("a ridden animal or a cart is judged by its kind only: no era, no police markings", () => {
    expect(isBeastVehicle("mount")).toBe(true);
    expect(isBeastVehicle("cart")).toBe(true);
    expect(isBeastVehicle("car")).toBe(false);
    for (const n of baseNeeds(b.spec).filter((x) => x.key.startsWith("vehicle:"))) {
      const kind = ctx.vehicles.get(n.key.slice("vehicle:".length))?.kind;
      if (!isBeastVehicle(kind)) continue;
      for (const id of ["veh_fb_war_horse", "veh_fb_pack_mule", "veh_fb_shaggy_pony", "veh_covered_wagon"]) {
        const w = wrongKindBy(n, byId.get(id), ctx);
        expect(w?.by, `${n.key} by ${id}: ${w?.why}`).not.toBe("setting");
        expect(w?.by, `${n.key} by ${id}: ${w?.why}`).not.toBe("law");
      }
    }
    const cov = baseCoverage(b.spec, b.assets, library);
    expect(cov.items.filter((r) => /fantasy figure in a modern setting|without police markings/.test(r.why ?? "") && r.slot.startsWith("vehicle:"))).toEqual([]);
  });

  it("a motor vehicle with a siren is still refused a plain car (the picker says so first, the law rule after it)", () => {
    const city = stored("redline-canyon");
    const cctx = kindContext(city.spec);
    const cruiser = baseNeeds(city.spec).find((n) => n.key === "vehicle:patrol_cruiser")!;
    const plainCar = library.assets.find((a) => a.kind === "vehicle" && a.roles.includes("car") && !a.roles.includes("police") && !a.roles.includes("siren") && !a.roles.includes("law"))!;
    expect(wrongKindBy(cruiser, plainCar, cctx)?.why).toMatch(/police markings|law car/);
  });
});

describe("round C, Tide Knight: a picture the judge has no word for", () => {
  const b = stored("tide-knight");
  const shell = baseNeeds(b.spec).find((n) => n.key === "item:heart_shell") ?? baseNeeds(b.spec).find((n) => n.key.startsWith("item:"))!;

  it("the live record threw a picture away as \"drawn by Thing\"", () => {
    const job = JSON.parse(readFileSync(new URL("docs/study/2026-12-16/data/tide-knight/job.json", root), "utf8"));
    expect(job.visuals.base.items.some((r: { why?: string }) => /drawn by Thing/.test(r.why ?? ""))).toBe(true);
  });

  it("an object the vocabulary cannot name is no evidence of the wrong kind", () => {
    expect(judgeLook(b.spec, shell, look({ object: "other" }))).toBeUndefined();
    expect(judgeLook(b.spec, shell, look({ object: "none" }))).toBeUndefined();
  });

  it("but an unnamed object that grew limbs is still rejected, and so is nothing at all", () => {
    expect(judgeLook(b.spec, shell, look({ object: "other", limbs: "arms and legs" }))).toMatch(/drawn with arms and legs/);
    expect(judgeLook(b.spec, shell, look({ figures: "none" }))).toMatch(/shows nothing/);
  });
});
