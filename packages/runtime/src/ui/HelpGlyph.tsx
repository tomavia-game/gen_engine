/**
 * The control that opens the "What now?" panel: H (or Tab) on a keyboard, the
 * left stick click on a pad (unbound in both views: Back already pauses, and the
 * d-pad moves), and the "?" button on touch.
 */
import type { ReactElement } from "react";
import { useHud } from "./context";

/** Standard-mapping index of the left stick click. */
export const HELP_PAD_BUTTON = 10;
export const HELP_PAD_LABEL = "LS";
export const HELP_KEYS: ReadonlySet<string> = new Set(["KeyH", "Tab"]);

export function HelpGlyph(): ReactElement {
  const { kind } = useHud();
  if (kind === "gamepad") return <span className="gx-glyph"><span className="gx-padpill">{HELP_PAD_LABEL}</span></span>;
  if (kind === "touch") return <span className="gx-tapicon gx-tapq" aria-label="the ? button">?</span>;
  return <span className="gx-glyph"><span className="gx-key">H</span></span>;
}
