import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { mendSources } from "../revise/truth";
import { refreshText } from "./stale";

const stored = () => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/ronin-bridge.json", import.meta.url), "utf8")).spec);

describe("the text pass says where a thing really is (#50)", () => {
  it("the stored ronin-bridge game sends the player to the chests", () => {
    const s = stored();
    const r = refreshText(s, stored());
    const sato = s.dialogues.find((d) => d.id === "elder_sato_talk")!.nodes.map((n) => n.text);
    expect(sato[0]).toBe("Traveller, reach the First Bridge in Maple Pass. Kuroda's men hold three bridges. We pay tribute and we are tired.");
    expect(sato[1]).toBe("The 3 Bridge Seals are in chests in Maple Pass. Bring 3 Seals to open Kuroda Castle. Tomoe's Forge sells gear. Take it.");
    expect(sato[2]).toBe("Akane, reach the First Bridge in Maple Pass. Find the 3 Bridge Seals in chests in Maple Pass. Buy gear at Tomoe's Forge first.");
    expect(s.regions[1]!.intro).toBe("Maple Pass: find the 3 Bridge Seals in chests.");
    expect(s.items.find((i) => i.id === "bridge_seal")!.desc).toBe("Collect 3 to open the Castle Gate in Kuroda Castle. Find them in chests in Maple Pass.");
    expect(s.meta.synopsis).toContain("Take the Bridge Seals from the chests of Maple Pass, dodge");
    expect(r.left.filter((i) => /Bridge Captain/.test(i.message))).toEqual([]);
    const again = structuredClone(s);
    refreshText(again, structuredClone(s));
    expect(again).toEqual(s);
  });

  it("an edit that gives a chest's key to a foe takes the true sentence", () => {
    const was = stored();
    was.enemies.find((e) => e.id === "bridge_captain")!.drops = [];
    const now = structuredClone(was);
    now.objects.find((o) => o.id === "pass_sign")!.text = "The Bridge Captain carries the Bridge Seal.";
    expect(mendSources(was, now).spec.objects.find((o) => o.id === "pass_sign")!.text).toBe("The 3 Bridge Seals are in chests in Maple Pass.");
  });
});
