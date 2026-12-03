/**
 * V1 survival depth: the needs bars, taming and fishing prompts (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of
 * `state.open` (`needs`) and renders nothing when that part is absent. The work package
 * owns this file and any others it adds beside it; it does not edit OpenHud.tsx.
 *
 * - Needs bars, only for the needs the game has on (hunger, warmth), red below a third.
 * - What the interact button does here ("{interact} Feed the Ridge Goat Wheat (0 of 2)"),
 *   engine-written; on touch it is also a button that sends `act`.
 * - The food row: the foods held, best first, each with an "Eat" button (`eat`).
 *
 * Styles are inline so the layer needs no edit to the shared stylesheet.
 */
import type { CSSProperties, ReactElement } from "react";
import type { GameSpec, NeedsView } from "@gen/spec";
import { UI_ATTR } from "../../../input/dom";
import { useHud } from "../../context";
import { TokenText } from "../../TokenText";
import { OwItemIcon } from "../icons";

const uiAttr = { [UI_ATTR]: "" };

const S: Record<string, CSSProperties> = {
  box: { position: "absolute", left: 12, bottom: "28%", display: "flex", flexDirection: "column", gap: 6, pointerEvents: "none", zIndex: 4, maxWidth: 240 },
  bar: { display: "flex", alignItems: "center", gap: 6, font: "600 12px/1.2 system-ui, sans-serif", color: "#fff", textShadow: "0 1px 2px #000" },
  track: { width: 110, height: 8, borderRadius: 4, background: "rgba(0,0,0,0.45)", overflow: "hidden" },
  food: { display: "flex", flexWrap: "wrap", gap: 4, pointerEvents: "auto" },
  foodBtn: { display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,0.35)", background: "rgba(20,20,20,0.7)", color: "#fff", font: "600 12px system-ui, sans-serif", cursor: "pointer" },
  prompt: { position: "absolute", left: "50%", bottom: "22%", transform: "translateX(-50%)", padding: "6px 12px", borderRadius: 8, background: "rgba(10,10,10,0.72)", color: "#fff", font: "600 15px/1.3 system-ui, sans-serif", zIndex: 4, display: "flex", alignItems: "center", gap: 10, pointerEvents: "auto" },
  bite: { background: "rgba(150,40,20,0.85)" },
  act: { padding: "6px 14px", borderRadius: 6, border: "none", background: "#f0c040", color: "#111", font: "700 15px system-ui, sans-serif", cursor: "pointer" },
};

const NEED_LABEL: Record<string, { name: string; color: string }> = {
  hunger: { name: "Food", color: "#e8a640" },
  warmth: { name: "Warmth", color: "#e86a40" },
};

const ACT_WORD: Record<string, string> = { feed: "Feed", harvest: "Harvest", plant: "Plant", cast: "Cast", reel: "Reel in", collect: "Collect" };

/** Foods held, the most filling first (tier, then name). */
export function heldFoods(spec: GameSpec, inv: Record<string, number>): { id: string; name: string; n: number; tier: number }[] {
  return spec.items
    .filter((i) => i.kind === "food" && (inv[i.id] ?? 0) > 0)
    .map((i) => ({ id: i.id, name: i.name, n: inv[i.id]!, tier: i.n }))
    .sort((a, z) => z.tier - a.tier || a.name.localeCompare(z.name));
}

function Bar({ id, value }: { id: string; value: number }): ReactElement {
  const l = NEED_LABEL[id] ?? { name: id, color: "#ccc" };
  const v = Math.max(0, Math.min(100, value));
  const low = v < 34;
  return (
    <div style={S.bar} role="meter" aria-label={l.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
      <span style={{ width: 52 }}>{l.name}</span>
      <span style={S.track}><span style={{ display: "block", height: "100%", width: `${v}%`, background: low ? "#d33" : l.color }} /></span>
      {low ? <span>Low</span> : null}
    </div>
  );
}

export function WildHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, spec, send, sound, kind } = useHud();
  const needs: NeedsView | null | undefined = state.open?.needs;
  if (!needs || quiet) return null;
  const hungerOn = needs.hunger !== undefined;
  const foods = hungerOn ? heldFoods(spec, state.player.inventory).slice(0, 3) : [];
  const p = needs.prompt;
  const bite = needs.fishing?.state === "bite";
  return (
    <>
      {hungerOn || needs.warmth !== undefined ? (
        <div style={S.box} {...uiAttr} className="gx-ow-wild">
          {needs.hunger !== undefined ? <Bar id="hunger" value={needs.hunger} /> : null}
          {needs.warmth !== undefined ? <Bar id="warmth" value={needs.warmth} /> : null}
          {foods.length && (needs.hunger ?? 100) < 95 ? (
            <div style={S.food}>
              {foods.map((f) => (
                <button key={f.id} type="button" style={S.foodBtn} aria-label={`Eat ${f.name}, you have ${f.n}`}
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
      ) : null}
      {p ? (
        <div style={{ ...S.prompt, ...(bite ? S.bite : {}) }} {...uiAttr} className="gx-ow-wild-prompt" role="status">
          <TokenText text={p.label} />
          {kind === "touch" ? (
            <button type="button" style={S.act} onClick={() => {
              sound("ui_select");
              send({ type: "act", act: p.act });
            }}>{ACT_WORD[p.act] ?? "Use"}</button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
