/** Extra stroke icons for the open-world HUD, in the style of ui/icons.tsx (24 x 24, currentColor). */
import { useId, type ReactElement } from "react";
import { MARKER_STYLES, markerStyle } from "./markers";
import { useHud } from "../context";
import { resolveSlot } from "../assets";
import { SpriteImg } from "../SlotImage";
import { ItemIcon } from "../play/Status";
import { WeaponIcon } from "./common";
import { itemIconRef } from "../../assets/stateLook";

const PATHS = {
  map: "M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14",
  bag: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
  hammer: "M13 4.5l6.5 6.5-2.5 2.5L10.5 7zM12 9l-8 8 3 3 8-8",
  sun: "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
  dusk: "M3 18h18M6 18a6 6 0 0 1 12 0M12 6.5v2M5 10.5l1.4 1.4M19 10.5l-1.4 1.4",
  car: "M4.5 15.5V12l2-5h11l2 5v3.5M3.5 15.5h17v3h-17zM7 12h10",
  warn: "M12 4l9 16H3zM12 10v4.5M12 17.5h.01",
  wheel: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v6M12 15v6M3 12h6M15 12h6",
  ammo: "M7 20V9l1.5-4L10 9v11zM14 20V9l1.5-4L17 9v11zM6 13h5M13 13h5",
  timer: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4.5l2.5 1.5M10 2.5h4M18.5 6l1.5-1.5",
  pin: "M12 21s-6.5-6.3-6.5-11.5a6.5 6.5 0 0 1 13 0C18.5 14.7 12 21 12 21zM12 11.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  retry: "M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9",
  zzz: "M4 6h6l-6 7h6M13 12h5l-5 6h5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  center: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM12 2v3M12 19v3M2 12h3M19 12h3",
  starOn: "M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.4l-5.1 2.9 1.1-5.8-4.3-4 5.8-.7z",
  block: "M4 7h16v13H4zM4 13.5h16M10 7v6.5M14 13.5V20",
  axe: "M13 4.5c3.5 0 6.5 2.5 6.5 6-2.5-.8-4.5-.6-6.5.5zM13.5 7.5L4 20",
  pick: "M4.5 9.5C8 5 16 5 19.5 9.5M12 7.2L7 20",
  crate: "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9",
  gun: "M3 9h15l2-2v4h-5l-3 3v5H8v-6H3z",
} as const;

export type OwIconName = keyof typeof PATHS;

export function OwIcon({ name, filled, className }: { name: OwIconName; filled?: boolean; className?: string }): ReactElement {
  return (
    <svg className={className ? `gx-icon ${className}` : "gx-icon"} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** A map marker as a small disc, matching what the canvas draws (legend, mission list). */
export function MarkerBadge({ icon, className }: { icon: string; className?: string }): ReactElement {
  const st = markerStyle(icon);
  const dark = st.color === "#f8fafc" || st.color === "#ffd23f";
  return (
    <span className={`gx-ow-badge${className ? " " + className : ""}`} style={{ background: st.color, color: dark ? "#1a1408" : "#fff" }} aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d={st.path} /></svg>
    </span>
  );
}

export { MARKER_STYLES };

/** Item art when the game has it, else an icon by the open-world item kinds (tools, blocks, materials, ammo). */
export function OwItemIcon({ item }: { item: string }): ReactElement {
  const { assets, spec } = useHud();
  const it = spec.items.find((i) => i.id === item);
  // The same choice the world's pickups and the HUD's ItemIcon make (assets/stateLook.ts).
  const ref = itemIconRef(spec, item);
  // Gun pickups have no art of their own and resolve to ammo; draw the weapon instead.
  if (ref.kind === "weapon") return <WeaponIcon id={ref.ref} />;
  // Block items have no icon: a cube of the block's texture, or its prop (stations, placeables, plants).
  if (ref.kind === "block") return <BlockIcon block={ref.ref} />;
  const img = resolveSlot(assets, `item:${item}`);
  if (img) return <SpriteImg img={img} />;
  switch (it?.kind) {
    case "tool":
      return <OwIcon name={it.ref === "axe" ? "axe" : it.ref === "pick" ? "pick" : "hammer"} />;
    case "block":
      return <OwIcon name="block" />;
    case "material":
      return <OwIcon name="crate" />;
    case "ammo":
      return <OwIcon name="ammo" />;
    case "vehicle":
      return <OwIcon name="car" />;
    default:
      return <ItemIcon item={item} />;
  }
}

const PROP_KINDS: ReadonlySet<string> = new Set(["tree", "plant", "station", "light"]);

/** A block: its upright prop, or a small cube faced with its top-view texture. */
export function BlockIcon({ block }: { block: string }): ReactElement {
  const { assets, spec } = useHud();
  const id = useId();
  const def = spec.blocks?.find((b) => b.id === block);
  const img = resolveSlot(assets, `block:${block}`);
  if (!img) return <OwIcon name="block" />;
  if (PROP_KINDS.has(def?.kind ?? "") || def?.object) return <SpriteImg img={img} />;
  const f = img.frame ?? { x: 0, y: 0, w: img.w || 1, h: img.h || 1 };
  const pid = `gx-blk-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg className="gx-icon gx-ow-cube" viewBox="0 0 24 24" aria-hidden>
      <defs>
        <pattern id={pid} patternUnits="userSpaceOnUse" width="18" height="18" x="3" y="3">
          <image href={img.url} x={(-f.x * 18) / f.w} y={(-f.y * 18) / f.h} width={((img.w || f.w) * 18) / f.w} height={((img.h || f.h) * 18) / f.h} preserveAspectRatio="none" />
        </pattern>
      </defs>
      <path d="M12 3l9 4.5L12 12 3 7.5z" fill={`url(#${pid})`} />
      <path d="M3 7.5L12 12v9l-9-4.5z" fill={`url(#${pid})`} />
      <path d="M3 7.5L12 12v9l-9-4.5z" fill="rgba(0,0,0,.28)" />
      <path d="M12 12l9-4.5v9L12 21z" fill={`url(#${pid})`} />
      <path d="M12 12l9-4.5v9L12 21z" fill="rgba(0,0,0,.48)" />
      <path d="M12 3l9 4.5v9L12 21l-9-4.5v-9zM3 7.5L12 12l9-4.5M12 12v9" fill="none" stroke="rgba(0,0,0,.6)" strokeWidth=".8" strokeLinejoin="round" />
    </svg>
  );
}

/** What an item kind is for, in a few words, for the item detail. */
export const ITEM_KIND_LINE: Record<string, string> = {
  tool: "A tool. The best one you hold is used by itself when you hit a tree or rock.",
  block: "Something to build with. Place it in build mode.",
  material: "A material for crafting.",
  ammo: "Ammunition for one of your guns.",
  weapon: "A weapon for your weapon wheel.",
  heal: "Restores health when used.",
  consumable: "Use it from your quick slot.",
  key: "Opens something.",
  quest: "Needed for a mission.",
  vehicle: "The keys to a vehicle of your own.",
};
