import type { HudKitId } from "@gen/spec";
import { BASE_CSS, HEART_MASK, PIXEL_HEART_MASK, STAR_MASK } from "./css/base";
import { SCREENS_CSS } from "./css/screens";
import { SMALL_CSS } from "./css/small";
import { GHOST_CSS } from "./css/ghost";
import { TACTICAL_CSS } from "./css/tactical";
import { ARCADE_CSS } from "./css/arcade";
import { DIEGETIC_CSS } from "./css/diegetic";
import { STORYBOOK_CSS } from "./css/storybook";
import { PIXEL_CSS } from "./css/pixel";
import { MADE_CSS } from "./css/made";

const SKINS: Record<Exclude<HudKitId, "classic">, string> = {
  ghost: GHOST_CSS, tactical: TACTICAL_CSS, arcade: ARCADE_CSS, diegetic: DIEGETIC_CSS, storybook: STORYBOOK_CSS, pixel: PIXEL_CSS, made: MADE_CSS,
};

const ROOT = ".gx-root.gk";
const scoped = (text: string, prefix: string) => text.replaceAll("&", prefix);

export const KIT_CSS =
  `${ROOT}{--gk-star:${STAR_MASK};--gk-heart:${HEART_MASK};--gk-pheart:${PIXEL_HEART_MASK};--gk-unit-mask:var(--gk-heart);--gk-mark-mask:var(--gk-star)}\n` +
  scoped(BASE_CSS + SCREENS_CSS, ROOT) +
  Object.entries(SKINS).map(([id, text]) => scoped(text, `${ROOT}[data-kit="${id}"]`)).join("\n") +
  scoped(SMALL_CSS, `${ROOT}[data-kit]`);

const STYLE_ID = "gx-kit-styles";

export function injectKitStyles(doc: Document | undefined = typeof document === "undefined" ? undefined : document): void {
  if (!doc) return;
  const existing = doc.getElementById(STYLE_ID);
  if (existing) {
    if (existing.textContent !== KIT_CSS) existing.textContent = KIT_CSS;
    doc.head.appendChild(existing);
    return;
  }
  const el = doc.createElement("style");
  el.id = STYLE_ID;
  el.textContent = KIT_CSS;
  doc.head.appendChild(el);
}
