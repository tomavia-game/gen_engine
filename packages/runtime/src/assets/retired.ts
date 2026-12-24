import type { Asset, ResolvedAssets } from "@gen/spec";

type Replacement = Readonly<Omit<Asset, "id">>;

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object") {
    for (const v of Object.values(o)) deepFreeze(v);
    Object.freeze(o);
  }
  return o;
}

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
