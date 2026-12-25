import { isDrawn, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { coverSvg, iconSvg, portraitSvg, svgUrl } from "@gen/design";

type Slots = ResolvedAssets["slots"];

export function drawnSlots(spec: GameSpec, assets: ResolvedAssets): ResolvedAssets {
  if (!isDrawn(spec)) return assets;
  const slots: Slots = {}, own = assets.drawings;
  const lazy = (key: string, make: () => string | null) => {
    let url: string | undefined;
    slots[key] = {
      asset: "",
      get url() {
        if (url === undefined) {
          const svg = make();
          url = svg ? svgUrl(svg) : "";
        }
        return url;
      },
    };
  };
  lazy("titlecard", () => coverSvg(spec, { title: false, ...(own ? { drawings: own } : {}) }));
  for (const who of ["player", ...spec.npcs.map((n) => n.id)]) lazy(`portrait:${who}`, () => portraitSvg(spec, who === "player" ? "player" : `npc:${who}`, own));
  const icon = (key: string) => lazy(key, () => iconSvg(spec, key, own));
  for (const i of spec.items) icon(`item:${i.id}`);
  for (const w of spec.weapons) icon(`weapon:${w.id}`);
  for (const b of spec.blocks ?? []) icon(`block:${b.id}`);
  return { ...assets, slots, assets: {} };
}
