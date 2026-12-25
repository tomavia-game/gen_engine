import { isHudKit, type GameSpec, type HudDesign, type HudKitId, type HudSpec } from "@gen/spec";
import { hudOf } from "@gen/design";
import { KITS } from "./defs";
import { designOf, madeDef } from "./made/design";
import { formsFor, layoutFor, regionOf, type ElementId, type KitDef, type KitForms, type Layout, type Region, type Show } from "./types";

export interface KitRuntime {
  def: KitDef;
  hud: HudSpec;
  layout: Layout;
  forms: KitForms;
  show: Partial<Record<ElementId, Show>>;
  design?: HudDesign;
}

const LEAN: readonly ElementId[] = ["money", "weapon", "counters", "xp", "objective"];

function without(layout: Layout, el: ElementId): Layout {
  const out: Layout = {};
  for (const [r, list] of Object.entries(layout) as [Region, readonly ElementId[]][]) out[r] = list.filter((x) => x !== el);
  return out;
}

function withFirst(layout: Layout, region: Region, el: ElementId): Layout {
  return regionOf(layout, el) ? layout : { ...layout, [region]: [el, ...(layout[region] ?? [])] };
}

export function navLayout(def: KitDef, layout: Layout, nav: HudSpec["nav"], touch = false): Layout {
  const want = nav ?? (def.nav === "compass" ? "compass" : "map");
  if (want === "none") return without(without(layout, "map"), "compass");
  if (want === "compass") return withFirst(without(layout, "map"), "tc", "compass");
  const mapped = withFirst(layout, touch ? "tl" : "bl", "map");
  return def.nav === "both" ? mapped : without(mapped, "compass");
}

export function forcedKit(): HudKitId | undefined {
  if (typeof location === "undefined") return undefined;
  const q = new URLSearchParams(location.search).get("hud");
  return isHudKit(q) ? q : undefined;
}

export function kitRuntime(spec: GameSpec, o: { touch: boolean; force?: HudKitId }): KitRuntime {
  const stored = hudOf(spec);
  const hud: HudSpec = o.force && o.force !== stored.kit ? hudOf({ ...spec, meta: { ...spec.meta, hud: { kit: o.force } } }) : stored;
  const design = hud.kit === "made" ? hud.design ?? designOf(spec) : undefined;
  const def = design ? madeDef(design) : KITS[hud.kit];
  const open = !!spec.open;
  let layout = layoutFor(def, open, o.touch);
  if (open) layout = navLayout(def, layout, hud.nav, o.touch);
  else layout = without(without(layout, "map"), "compass");
  let show = def.show;
  if (hud.density === "full") show = {};
  if (hud.density === "lean") {
    show = { ...def.show, ...Object.fromEntries(LEAN.map((e) => [e, "change"])) };
    layout = without(layout, "clock");
  }
  return { def, hud, layout, forms: formsFor(def, open), show, ...(design ? { design } : {}) };
}
