/**
 * X1 exploration presentation: the solid parts drawn for climbs, zip lines, roofs and
 * doors of a generated city sit on the right walls at the right heights, and the HUD
 * prompt names the control's action for every prompt the sim gives.
 */
import { describe, expect, it } from "vitest";
import type { Building, ExploreView, GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { buildExploreParts } from "./exploreParts";
import { counterText, promptText } from "../../../ui/open/flesh/ExploreHud";

describe("exploration parts", () => {
  const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
  spec.open!.explore = { interiors: 3, roofs: 3, secrets: 3, collectible: "", loot: [] };
  const o = buildWorld(spec, 1).areas.open!.open!;
  const top = (b: Building) => Math.max(1, b.floors) * 1.9;
  const parts = buildExploreParts(o.buildings, o.climbs ?? [], top, () => 0);

  it("draws something for every climb, roof and door, all finite, deterministic", () => {
    expect(parts.length).toBeGreaterThan((o.climbs ?? []).length);
    for (const p of parts) for (const v of [p.x, p.y, p.z, p.sx, p.sy, p.sz, p.yaw, p.pitch]) expect(Number.isFinite(v)).toBe(true);
    expect(buildExploreParts(o.buildings, o.climbs ?? [], top, () => 0)).toEqual(parts);
  });

  it("stands each ladder against its building's wall and runs it up to the roof", () => {
    for (const c of (o.climbs ?? []).filter((x) => x.kind === "ladder").slice(0, 10)) {
      const b = o.buildings[c.building]!;
      const rails = parts.filter((p) => p.sz > 1 && Math.hypot(p.x - c.x, p.y - c.y) < 1 && p.color === 0x8a8f96);
      expect(rails.length).toBeGreaterThanOrEqual(2);
      for (const r of rails) {
        expect(r.z + r.sz / 2).toBeGreaterThanOrEqual(top(b));
        const onWall = Math.min(Math.abs(r.x - b.rect.x), Math.abs(r.x - b.rect.x - b.rect.w), Math.abs(r.y - b.rect.y), Math.abs(r.y - b.rect.y - b.rect.h));
        expect(onWall).toBeLessThan(0.35);
      }
    }
  });
});

describe("exploration prompt", () => {
  const v = (prompt: string, what = "", level = 0): ExploreView => ({ level, prompt, found: 0, total: 0, stashes: 0, stashTotal: 0, what });
  it("says what the button does", () => {
    expect(promptText(v("climb", "the ladder"))).toEqual({ text: "Climb the ladder", button: "jump" });
    expect(promptText(v("climb", "the drainpipe", 1))!.text).toBe("Climb down the drainpipe");
    expect(promptText(v("jump"))!.text).toBe("Jump across");
    expect(promptText(v("drop"))!.text).toBe("Drop down");
    expect(promptText(v("zip"))!.text).toBe("Ride the zip line");
    expect(promptText(v("vault"))!.text).toBe("Vault over");
    expect(promptText(v("search", "the hidden stash"))).toEqual({ text: "Search the hidden stash", button: "interact" });
    expect(promptText(v("search", "the Torn Letter"))!.text).toBe("Read the Torn Letter");
    expect(promptText(v("enter"))!.text).toMatch(/^Go in/);
    expect(promptText(v(""))).toBeNull();
    expect(counterText({ ...v(""), found: 2, total: 12 }, "Brass Gull")).toBe("Brass Gull 2 / 12");
    expect(counterText(v(""), "Brass Gull")).toBeNull();
  });
});
