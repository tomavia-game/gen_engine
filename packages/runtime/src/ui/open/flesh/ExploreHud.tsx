import type { ReactElement } from "react";
import type { ExploreView } from "@gen/spec";
import { useHud } from "../../context";
import { UI_ATTR } from "../../../input/dom";

export { promptText } from "../../../input/prompts";

const uiAttr = { [UI_ATTR]: "" };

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
  if (!count) return null;
  return (
    <div className="gx-ow-explore gx-ow-chips" {...uiAttr}>
      <div className="gx-chip gx-ow-tag">{count}</div>
    </div>
  );
}
