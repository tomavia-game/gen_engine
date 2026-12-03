/**
 * V1 survival depth: the needs bars and the food row (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of `state.open`
 * (`needs`) and renders nothing when that part is absent.
 *
 * - Needs bars, only for the needs the game has on (hunger, warmth), red below a third,
 *   in the flesh status column (fleshStyle.ts) with the shared bar and chip styles.
 * - The food row: the foods held, best first, each with an "Eat" button (`eat`).
 * - What the interact button does here ("Feed the Ridge Goat Wheat (0 of 2)") is a line
 *   of the prompt stack (PromptStack.tsx), with its control.
 */
import type { ReactElement } from "react";
import type { GameSpec, NeedsView } from "@gen/spec";
import { UI_ATTR } from "../../../input/dom";
import { useHud } from "../../context";
import { OwItemIcon } from "../icons";

const uiAttr = { [UI_ATTR]: "" };

const NEED_LABEL: Record<string, { name: string; color: string }> = {
  hunger: { name: "Food", color: "#e8a640" },
  warmth: { name: "Warmth", color: "#e86a40" },
};

/** Foods held, the most filling first (tier, then name). */
export function heldFoods(spec: GameSpec, inv: Record<string, number>): { id: string; name: string; n: number; tier: number }[] {
  return spec.items
    .filter((i) => i.kind === "food" && (inv[i.id] ?? 0) > 0)
    .map((i) => ({ id: i.id, name: i.name, n: inv[i.id]!, tier: i.n }))
    .sort((a, z) => z.tier - a.tier || a.name.localeCompare(z.name));
}

/** A need as a percentage, whichever scale the view uses (0..1 from the sim, 0..100 in older mocks). */
export function needPct(v: number): number {
  const p = v <= 1 ? v * 100 : v;
  return Math.max(0, Math.min(100, p));
}

function Bar({ id, value }: { id: string; value: number }): ReactElement {
  const l = NEED_LABEL[id] ?? { name: id, color: "#ccc" };
  const v = needPct(value);
  const low = v < 34;
  return (
    <div className={`gx-fl-meter${low ? " is-low" : ""}`} role="meter" aria-label={l.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
      <span className="gx-fl-meter-k">{l.name}</span>
      <div className="gx-bar"><div className="gx-bar-fill" style={{ width: `${v}%`, background: low ? "var(--gx-bad)" : l.color }} /></div>
      {low ? <span className="gx-fl-meter-low">Low</span> : null}
    </div>
  );
}

export function WildHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const needs: NeedsView | null | undefined = state.open?.needs;
  if (!needs || quiet) return null;
  const hungerOn = needs.hunger !== undefined;
  if (!hungerOn && needs.warmth === undefined) return null;
  const foods = hungerOn ? heldFoods(spec, state.player.inventory).slice(0, 2) : [];
  const hungry = hungerOn && needPct(needs.hunger!) < 95;
  return (
    <div className="gx-chip gx-fl-group gx-ow-wild" {...uiAttr}>
      {hungerOn ? <Bar id="hunger" value={needs.hunger!} /> : null}
      {needs.warmth !== undefined ? <Bar id="warmth" value={needs.warmth} /> : null}
      {foods.length && hungry ? (
        <div className="gx-fl-food">
          {foods.map((f) => (
            <button key={f.id} type="button" className="gx-chip gx-fl-eat" aria-label={`Eat ${f.name}, you have ${f.n}`}
              onClick={() => {
                sound("ui_select");
                send({ type: "eat", item: f.id });
              }}>
              <OwItemIcon item={f.id} />Eat {f.name} <small>×{f.n}</small>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
