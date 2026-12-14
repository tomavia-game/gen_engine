/**
 * Library files that were redrawn in place, and what stored games draw instead.
 *
 * A stored game carries its own copy of every library picture's manifest entry, and the
 * renderers cut the loaded file by those stored frames. Library files are immutable on the
 * CDN, so a picture redrawn under the same file name leaves older games with frames that
 * no longer fit the file. The old picture cannot come back (it was withdrawn), so every
 * stored entry that names a retired file is swapped for the entry of the file that now
 * holds the picture. `replaceRetiredFiles` is applied once, where a game's assets enter
 * the runtime (`player/GamePlayer.tsx`; the dev harnesses call it too), never per renderer.
 *
 * Add a row only when a library file was overwritten; a picture replaced under a new file
 * name needs nothing here, because stored games keep pointing at the old file.
 */
import type { Asset, ResolvedAssets } from "@gen/spec";

/** The replacement fields of a retired file's entry. `id` is not here: see `replaceRetiredFiles`. */
type Replacement = Readonly<Omit<Asset, "id">>;

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object") {
    for (const v of Object.values(o)) deepFreeze(v);
    Object.freeze(o);
  }
  return o;
}

/**
 * Retired library file -> the full entry of the file that replaces it.
 *
 * `character/chr_chef.webp` (2026-12-14): the chef hero was redrawn in place (sheet 1627 px
 * wide, then 1258 px, every frame moved). Today's sheet was copied to `chr_chef_r1.webp`;
 * the row is the library manifest's `chr_chef` entry as of that day, every field
 * (kind, name, tags, desc, roles, source included) taken from the manifest because it
 * describes the picture that is now drawn, with `file` set to the new name.
 */
export const RETIRED_FILES: Readonly<Record<string, Replacement>> = deepFreeze({
  "character/chr_chef.webp": {
    kind: "character",
    name: "Chef Hero",
    tags: ["chef", "hero", "player", "cooking", "village", "funny", "humanoid", "melee", "green", "white", "grey", "dark", "tall", "thin", "adult"],
    desc: "Playable hero: a tall thin adult woman cook, clean-shaven face, dark hair tied back under a tall white hat, in a white jacket, a striped green apron and checked grey trousers, swinging a frying pan.",
    biomes: ["village"],
    file: "character/chr_chef_r1.webp",
    w: 1258,
    h: 320,
    frames: {
      idle: [{ x: 0, y: 0, w: 167, h: 320, px: 62, py: 320 }],
      walk: [
        { x: 169, y: 6, w: 173, h: 314, px: 69, py: 314 },
        { x: 344, y: 7, w: 177, h: 313, px: 74, py: 313 },
      ],
      jump: [{ x: 523, y: 59, w: 203, h: 261, px: 74, py: 261 }],
      attack: [{ x: 728, y: 17, w: 315, h: 303, px: 94, py: 303 }],
      hurt: [{ x: 1045, y: 15, w: 213, h: 305, px: 139, py: 305 }],
    },
    tiles: 1.5,
    facing: "right",
    hue: 28,
    hueShare: 0.745,
    colors: ["#382619", "#f9ead5", "#573a28", "#f7c896", "#797848"],
    roles: ["hero", "humanoid", "melee"],
    source: { model: "gpt-image-2.6-sunburst", sheet: "chr_chef#1", batch: "heroes" },
  },
} satisfies Record<string, Replacement>);

/**
 * A game's resolved assets with every entry whose `file` is retired replaced by the table's
 * entry. The stored `id` is kept, since slots and the `assets` map refer to the entry by it.
 * Returns the same object when nothing is retired (so React memo and effect deps stay
 * stable); never mutates its input. Applying it twice changes nothing more: replacement
 * files are never keys of the table.
 */
export function replaceRetiredFiles(resolved: ResolvedAssets): ResolvedAssets {
  if (!resolved?.assets) return resolved;
  let out: Record<string, Asset> | null = null;
  for (const [key, a] of Object.entries(resolved.assets)) {
    const r = a && Object.prototype.hasOwnProperty.call(RETIRED_FILES, a.file) ? RETIRED_FILES[a.file] : undefined;
    if (!r) continue;
    out ??= { ...resolved.assets };
    out[key] = { ...r, id: a.id };
  }
  return out ? { ...resolved, assets: out } : resolved;
}
