import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { Game } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

function start(held: boolean) {
  const s = parseSpec(JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-23/bundles/ronin-bridge.json", import.meta.url), "utf8")).spec);
  if (held) s.player.items.push({ item: "fumis_letter", n: 1 });
  const g = new Game({ spec: s, world: buildWorld(s, s.meta.seed), seed: s.meta.seed, autostart: true });
  for (let i = 0; i < 60; i++) g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
  return g.state;
}

describe("the stored ronin-bridge game's side quest (#319)", () => {
  it("sends the player to Fumi for the letter first, then to Jiro", () => {
    const line = (held: boolean) => start(held).quests.find((q) => q.id === "fumis_errand")!;
    expect(line(false).instruction).toMatch(/^Talk to Fumi .*in Kaede Village to get Fumi's Letter\.$/);
    expect(line(false).target?.label).toBe("Fumi");
    expect(line(true).instruction).toBe("Bring Fumi's Letter to Jiro in Maple Pass. Take the north exit from Kaede Village.");
  });

  it("leaves the main quest's line and the guide as they were", () => {
    for (const s of [start(false), start(true)]) {
      expect(s.quests.find((q) => q.main)).toMatchObject({ instruction: "Talk to Elder Sato at Elder's House in Kaede Village.", target: { area: "kaede_village", x: 30.5, y: 34.5, label: "Elder Sato" } });
      expect(s.guide).toMatchObject({ instruction: "Talk to Elder Sato at Elder's House in Kaede Village.", reason: "", target: { area: "kaede_village", x: 30.5, y: 34.5, label: "Elder Sato" } });
    }
  });
});
