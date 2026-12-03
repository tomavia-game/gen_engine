/**
 * The control that opens the "What now?" panel: H (or Tab) on a keyboard, the
 * left stick click on a pad (unbound in both views: Back already pauses, and the
 * d-pad moves), and the "?" button on touch. G2: in an open world the left stick click
 * toggles sneaking, so there it is Back held (a tap of Back opens the map).
 */
import type { ReactElement } from "react";
import { useHud } from "./context";

/** Standard-mapping index of the left stick click. */
export const HELP_PAD_BUTTON = 10;
export const HELP_PAD_LABEL = "LS";
/** Open worlds: Back, held (input/openBindings.ts BACK_HOLD_MS). */
export const HELP_PAD_HOLD_BUTTON = 8;
export const HELP_PAD_HOLD_LABEL = "Hold Back";
export const HELP_KEYS: ReadonlySet<string> = new Set(["KeyH", "Tab"]);

export function HelpGlyph(): ReactElement {
  const { kind, spec } = useHud();
  if (kind === "gamepad") return <span className="gx-glyph"><span className="gx-padpill">{spec.open ? HELP_PAD_HOLD_LABEL : HELP_PAD_LABEL}</span></span>;
  if (kind === "touch") return <span className="gx-tapicon gx-tapq" aria-label="the ? button">?</span>;
  return <span className="gx-glyph"><span className="gx-key">H</span></span>;
}
