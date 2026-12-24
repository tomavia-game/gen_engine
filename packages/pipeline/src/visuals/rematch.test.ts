import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { AssetManifest, GameBundle } from "@gen/spec";
import { judgedRematch } from "./rematch";
import { applyVisualFixes } from "../stages/visual";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const stored = () => JSON.parse(readFileSync(new URL("docs/study/2026-12-14-b/data/drowned-archive/bundle.json", root), "utf8")) as GameBundle;
function beforeRematch(): GameBundle {
  const b = stored();
  expect(b.assets.slots.player).toEqual({ asset: "chr_chef", alts: ["chr_ranger_girl", "chr_young_mage", "chr_archive_librarian"] });
  b.assets.slots.player = { asset: "chr_archive_librarian", alts: ["chr_chef", "chr_ranger_girl", "chr_young_mage"] };
  return b;
}
const oldRematch = (b: GameBundle, key: string) => {
  const s = b.assets.slots[key]!;
  const [next, ...rest] = s.alts!;
  b.assets.slots[key] = { ...s, asset: next!, alts: [...rest, s.asset] };
};

describe("a rematch asked for by the visual check is judged first", () => {
  it("the old rotation is what turned the librarian into the chef (the stored bundle, exactly)", () => {
    const b = beforeRematch();
    oldRematch(b, "player");
    expect(b.assets.slots.player).toEqual(stored().assets.slots.player);
    expect(b.spec.player.look.asset).toBe("chr_archive_librarian");
  });

  it("the librarian stays: no alternate fits the hero's look as well", () => {
    const b = beforeRematch();
    const r = judgedRematch(b, "player", library);
    expect(r.swapped).toBe(false);
    expect(r.refused).toMatch(/chr_archive_librarian/);
    expect(b.assets.slots.player!.asset).toBe("chr_archive_librarian");
    expect(applyVisualFixes(beforeRematch(), { fixes: [{ kind: "rematch", target: "player", value: "" }] } as never, library)).toEqual([expect.stringMatching(/^kept player/)]);
  });

  it("a poor pick moves to the alternate that fits, and the spec follows the slot", () => {
    const b = stored();
    const r = judgedRematch(b, "player", library);
    expect(r.swapped).toBe(true);
    expect(b.assets.slots.player!.asset).toBe("chr_archive_librarian");
    expect(b.assets.slots.player!.alts).toEqual(["chr_ranger_girl", "chr_young_mage", "chr_chef"]);
    expect(b.spec.player.look.asset).toBe("chr_archive_librarian");
  });

  it("without the library the bundle's own asset entries judge the same way", () => {
    const b = beforeRematch();
    expect(judgedRematch(b, "player").swapped).toBe(false);
  });

  it("a world slot, which the plan does not class, rotates as before; a slot with no alternates does nothing", () => {
    const b = stored();
    const key = Object.keys(b.assets.slots).find((k) => (k.startsWith("prop:") || k.startsWith("terrain:")) && b.assets.slots[k]!.alts?.length);
    expect(key).toBeTruthy();
    const { asset, alts } = b.assets.slots[key!]!;
    expect(judgedRematch(b, key!, library).swapped).toBe(true);
    expect(b.assets.slots[key!]).toMatchObject({ asset: alts![0], alts: [...alts!.slice(1), asset] });
    expect(judgedRematch(b, "no:such:slot", library)).toEqual({ swapped: false });
  });

  it("a character's portrait follows its rematch", () => {
    const b = stored();
    b.assets.slots["portrait:player"] = { asset: "chr_chef" };
    expect(judgedRematch(b, "player", library).swapped).toBe(true);
    expect(b.assets.slots.player!.asset).toBe("chr_archive_librarian");
    expect(b.assets.slots["portrait:player"]).toEqual({ asset: "chr_archive_librarian" });
    expect(b.assets.slots["portrait:mara"]).toEqual(stored().assets.slots["portrait:mara"]);
  });

  it("a rematch never gives a character the picture another character shows", () => {
    const withIvo = (pell: string) => {
      const b = stored();
      b.assets.slots["npc:pell"] = { ...b.assets.slots["npc:pell"]!, asset: pell };
      b.assets.slots["npc:ivo"] = { asset: "chr_chef", alts: ["npc_scribe", "npc_monk", "npc_scholar"] };
      return b;
    };
    const free = withIvo("npc_librarian");
    expect(judgedRematch(free, "npc:ivo", library).swapped).toBe(true);
    expect(free.assets.slots["npc:ivo"]!.asset).toBe("npc_scribe");
    const b = withIvo("npc_scribe");
    judgedRematch(b, "npc:ivo", library);
    expect(b.assets.slots["npc:ivo"]!.asset).not.toBe("npc_scribe");
    expect(b.assets.slots["npc:pell"]!.asset).toBe("npc_scribe");
  });
});
