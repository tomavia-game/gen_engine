/**
 * X1 exploration: the move prompt, the collectible counter and the roof badge
 * (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world; renders nothing unless `state.open.explore`
 * exists. Everything it says comes from the sim's view: `prompt` says what the jump or
 * interact button does here and `what` names the thing ("the ladder", "the hidden
 * stash"); the HUD adds the control and the words around them. On touch the prompt is
 * itself the button (it presses Jump or Interact while held).
 */
import type { CSSProperties, ReactElement, PointerEvent as ReactPointerEvent } from "react";
import { Button, type ExploreView } from "@gen/spec";
import { useHud } from "../../context";
import { TokenText } from "../../TokenText";
import { UI_ATTR } from "../../../input/dom";
import { controlLabel } from "../../../input/openBindings";

const uiAttr = { [UI_ATTR]: "" };

/** The prompt's words and the button that does it, or null for nothing to say. */
export function promptText(v: ExploreView): { text: string; button: "jump" | "interact" | null } | null {
  const what = v.what ?? "";
  switch (v.prompt) {
    case "climb": return { text: v.level > 0 ? `Climb down ${what}` : `Climb ${what}`, button: "jump" };
    case "jump": return { text: "Jump across", button: "jump" };
    case "zip": return { text: "Ride the zip line", button: "jump" };
    case "drop": return { text: "Drop down", button: "jump" };
    case "vault": return { text: "Vault over", button: "jump" };
    case "search": return { text: !what ? "Search" : what === "the hidden stash" ? `Search ${what}` : `Read ${what}`, button: "interact" };
    case "enter": return { text: "Go in: walk through the door", button: null };
    default: return null;
  }
}

/** "Brass Gull 3 / 12", or null when the game hides no collectible. */
export function counterText(v: ExploreView, name: string): string | null {
  if (!v.total) return null;
  return `${name || "Found"} ${v.found} / ${v.total}`;
}

const box: CSSProperties = {
  position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: "22%", display: "flex", alignItems: "center", gap: "0.5em",
  padding: "0.45em 0.9em", borderRadius: "0.6em", background: "rgba(10, 14, 20, 0.78)", color: "#fff", font: "600 15px/1.2 system-ui, sans-serif",
  pointerEvents: "auto", touchAction: "none", userSelect: "none", border: "1px solid rgba(255,255,255,0.18)",
};
const chip: CSSProperties = {
  position: "absolute", top: "calc(env(safe-area-inset-top, 0px) + 9.5em)", right: "12px", padding: "0.3em 0.7em", borderRadius: "999px",
  background: "rgba(10, 14, 20, 0.7)", color: "#ffe9a8", font: "600 13px/1.2 system-ui, sans-serif", pointerEvents: "none",
};
const badge: CSSProperties = { ...chip, top: "calc(env(safe-area-inset-top, 0px) + 11.7em)", color: "#bfe3ff" };

/**
 * The key that sends the sim's jump button in the open profile (the horn key while
 * driving); the classic "jump" glyph would name Space, which is dash in an open world.
 */
function JumpKey(): ReactElement | null {
  const { kind, view } = useHud();
  const label = controlLabel("horn", kind === "gamepad" ? "gamepad" : "keyboard", view, "open")[0];
  if (!label) return null;
  return <span className="gx-glyph"><span className={kind === "gamepad" ? "gx-padpill" : "gx-key"}>{label}</span></span>;
}

export function ExploreHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, spec, kind, game } = useHud();
  const v = state.open?.explore;
  if (!v || quiet || state.mode !== "playing") return null;
  const p = promptText(v);
  const itemName = spec.items.find((i) => i.id === spec.open?.explore?.collectible)?.name ?? "";
  const count = counterText(v, itemName);
  const bit = p?.button === "jump" ? Button.Jump : p?.button === "interact" ? Button.Interact : 0;
  const hold = (down: boolean) => (e: ReactPointerEvent) => {
    e.preventDefault();
    if (bit && game) game.touch.button(bit, down);
  };
  return (
    <div className="gx-ow-explore" {...uiAttr} data-gx-avoid="">
      {p ? (
        <div style={box} role="status" aria-live="polite" aria-label={p.text}
          onPointerDown={kind === "touch" ? hold(true) : undefined} onPointerUp={kind === "touch" ? hold(false) : undefined}
          onPointerCancel={kind === "touch" ? hold(false) : undefined} onPointerLeave={kind === "touch" ? hold(false) : undefined}>
          {kind !== "touch" && p.button === "jump" ? <JumpKey /> : null}
          {kind !== "touch" && p.button === "interact" ? <TokenText text="{interact}" /> : null}
          <span>{p.text}</span>
        </div>
      ) : null}
      {count ? <div style={chip} aria-label={count}>{count}</div> : null}
      {v.level > 0 ? <div style={badge}>On the roof</div> : null}
    </div>
  );
}
