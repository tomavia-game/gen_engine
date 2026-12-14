/**
 * Issues #59 and #60 through a seam that existed before the fixes: `resolveAssetsOffline(spec, manifest, cdn)`,
 * the resolver's old entry point, on the stored study bundles (`docs/study/2026-12-14/bundles/<slug>.json`).
 * This file imports nothing the fixes added, so it can be copied onto the round's base commit and run there,
 * where every case fails: that is the proof that the old code had the fault. (The fuller checks are in
 * `study-a-world.test.ts`, which imports modules the fixes added.)
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec } from "@gen/spec";
import { resolveAssetsOffline } from "./offline";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8"));
const cache = new Map<string, Record<string, { asset?: string }>>();
function slots(slug: string): Record<string, { asset?: string }> {
  if (!cache.has(slug)) {
    const spec = parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/bundles", `${slug}.json`), "utf8")).spec);
    cache.set(slug, resolveAssetsOffline(spec, manifest, "").slots as Record<string, { asset?: string }>);
  }
  return cache.get(slug)!;
}
const art = (slug: string, key: string): string => slots(slug)[key]?.asset ?? "";

describe("#59 through the old entry point: the tile set follows what the place is", () => {
  it("Tick Tock Climb: the inside of a clock is not drawn with the castle set", () => {
    for (const key of ["backdrop:castle:far", "backdrop:castle:mid", "backdrop:castle:near", "terrain:castle:ground", "terrain:castle:platform", "cap:castle"]) {
      expect(art("clockwork-mouse", key), key).not.toBe("");
      expect(art("clockwork-mouse", key), key).not.toMatch(/castle/);
    }
  });

  it("Pearls in the Snow: the hotel's rooms are not drawn with the castle set", () => {
    for (const key of ["backdrop:castle:far", "backdrop:castle:mid", "backdrop:castle:near", "terrain:castle:floor", "terrain:castle:path", "terrain:castle:wall"]) {
      expect(art("hotel-heron", key), key).not.toBe("");
      expect(art("hotel-heron", key), key).not.toMatch(/castle/);
    }
  });
});

describe("#60 through the old entry point: an object is drawn as the thing its name says", () => {
  it("Straw Sentinel: the lantern pumpkins are pumpkins and the apple crate a crate", () => {
    for (const id of ["lantern_pumpkin_west", "lantern_pumpkin_east", "lantern_pumpkin_north"]) expect(art("pumpkin-watch", `object:${id}`), id).toMatch(/pumpkin/);
    expect(art("pumpkin-watch", "object:barn_apple_crate")).toMatch(/crate/);
  });

  it("The Drowned Archive: the bookcase to push is a bookcase", () => {
    expect(art("drowned-archive", "object:first_bookcase")).toMatch(/bookcase/);
  });
});
