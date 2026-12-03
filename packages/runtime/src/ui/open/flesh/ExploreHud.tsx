/**
 * X1 exploration: the collectible counter and the roof badge (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world; renders nothing unless `state.open.explore`
 * exists. The move prompt (climb, jump across, zip line, drop, vault, search, go in) is a
 * line of the prompt stack (PromptStack.tsx, input/prompts.ts), with the Jump or Interact
 * control; `promptText` is re-exported here for the 3D layer's tests.
 */
import type { ReactElement } from "react";
import type { ExploreView } from "@gen/spec";
import { useHud } from "../../context";
import { UI_ATTR } from "../../../input/dom";

export { promptText } from "../../../input/prompts";

const uiAttr = { [UI_ATTR]: "" };

/** "Brass Gull 3 / 12", or null when the game hides no collectible. */
export function counterText(v: ExploreView, name: string): string | null {
  if (!v.total) return null;
  return `${name || "Found"} ${v.found} / ${v.total}`;
}

export function ExploreHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, spec } = useHud();
  const v = state.open?.explore;
  if (!v || quiet || state.mode !== "playing") return null;
  const itemName = spec.items.find((i) => i.id === spec.open?.explore?.collectible)?.name ?? "";
  const count = counterText(v, itemName);
  if (!count && v.level <= 0) return null;
  return (
    <div className="gx-ow-explore gx-ow-chips" {...uiAttr}>
      {count ? <div className="gx-chip gx-ow-tag" aria-label={count}>{count}</div> : null}
      {v.level > 0 ? <div className="gx-chip gx-ow-tag is-roof">On the roof</div> : null}
    </div>
  );
}
