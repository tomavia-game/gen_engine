import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { Game } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { directionClaims, directionHits, playedSeeds } from "./directions";
import { worldStage } from "./dynamic/world";
import { createVerify, staticStage } from "./pipeline";

const stored = (mut: (s: GameSpec) => void = () => {}): GameSpec => {
  const s = parseSpec(JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-23/bundles/ronin-bridge.json", import.meta.url), "utf8")).spec);
  mut(s);
  return s;
};
const hits = (s: GameSpec) => directionHits(s, playedSeeds(s).map((seed) => buildWorld(s, seed)));
const sign = (text: string) => stored((s) => { s.objects.find((o) => o.id === "tribute_shrine_sign")!.text = text; });

describe("compass words in signs and lines against the built world (#320)", () => {
  it("fails on the stored ronin-bridge game: the sign says east, the exit and the guide say north", async () => {
    const s = stored();
    expect(hits(s)).toMatchObject([{ path: "objects[0].text", said: "east", now: "north", fixed: "North: Maple Pass. Free the 3 bridges. Tomoe's Forge sells the Lacquered Bracer." }]);
    const { report } = await createVerify({ stages: [staticStage(), worldStage] })(s);
    expect(report.issues.filter((i) => i.code === "text.wrong_direction").map((i) => [i.path, i.severity])).toEqual([["objects[0].text", "warn"]]);
    const g = new Game({ spec: stored((x) => { x.player.items.push({ item: "fumis_letter", n: 1 }); }), world: buildWorld(s, s.meta.seed), seed: s.meta.seed, autostart: true });
    for (let i = 0; i < 60; i++) g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
    expect(g.state.quests.find((q) => q.id === "fumis_errand")!.instruction).toContain("Take the north exit from Kaede Village.");
  });

  it("says nothing when the side is right, and reads names whole", () => {
    expect(hits(sign("North: Maple Pass."))).toEqual([]);
    expect(hits(sign("Maple Pass is through the north gate."))).toEqual([]);
    expect(hits(sign("Kaede Village is east."))).toEqual([]);
    expect(hits(sign("East: Maple Passage."))).toEqual([]);
    expect(hits(sign("The wind blows east. Maple Pass is quiet."))).toEqual([]);
  });

  it("reads the plain forms and keeps the case of the word", () => {
    const fixed = (t: string) => hits(sign(t))[0]?.fixed;
    expect(fixed("Maple Pass is to the east.")).toBe("Maple Pass is to the north.");
    expect(fixed("Maple Pass: west. Mind the road.")).toBe("Maple Pass: north. Mind the road.");
    expect(fixed("Walk east to Maple Pass.")).toBe("Walk north to Maple Pass.");
    expect(fixed("Take the southern road to Maple Pass.")).toBe("Take the northern road to Maple Pass.");
    expect(fixed("Find seals in Maple Pass, east of here.")).toBe("Find seals in Maple Pass, north of here.");
  });

  it("a landmark of the same place is read from where the sign stands", () => {
    expect(hits(sign("West: Tomoe's Forge."))).toMatchObject([{ place: "Tomoe's Forge", now: "northeast" }]);
    expect(hits(sign("East: Tomoe's Forge."))).toEqual([]);
  });

  it("a place that is not next door loses the side", () => {
    expect(hits(sign("East: Kuroda Castle. Beware."))[0]?.fixed).toBe("Kuroda Castle. Beware.");
    expect(hits(sign("Kuroda Castle is east."))[0]?.fixed).toBe("Kuroda Castle is further on.");
    expect(hits(sign("Go east to Kuroda Castle."))[0]?.fixed).toBe("Go to Kuroda Castle.");
  });

  it("a side that is not the same in every run is dropped", () => {
    const s = sign("Pass Sign is here. East: Third Bridge.");
    s.objects.find((o) => o.id === "tribute_shrine_sign")!.region = "maple_pass";
    s.objects.find((o) => o.id === "tribute_shrine_sign")!.at = "first_bridge";
    const a = buildWorld(s, s.meta.seed);
    const b = structuredClone(a);
    b.areas.maple_pass!.anchors.third_bridge = { x: 5, y: 78 };
    a.areas.maple_pass!.anchors.third_bridge = { x: 5, y: 5 };
    expect(directionHits(s, [a, b])[0]).toMatchObject({ now: "", fixed: "Pass Sign is here. Third Bridge." });
  });

  it("claims are exact: a name with a compass word in it is not a direction", () => {
    expect(directionClaims("East Dock is east.", ["East Dock"]).map((c) => c.swap("north"))).toEqual(["East Dock is north"]);
    expect(directionClaims("East Dock is busy.", ["East Dock"])).toEqual([]);
  });
});
