/**
 * Control tokens in engine-written text: "Press {jump} to leap the gap."
 *
 * The sim writes hints with tokens in braces; the HUD swaps each one for the
 * control on the device in use (a key cap, a pad button, a touch control). This
 * module is the pure half: parsing, and plain-word replacements for places that
 * need a string (aria labels, tests). Unknown tokens never reach the screen as
 * raw braces: they become the plain word inside them.
 */
import type { View } from "@gen/spec";
import type { InputKind } from "../contracts";
import { controlLabel, OPEN_CONTROL_TOKENS, type BindingProfile, type OpenAction } from "../input/openBindings";

export const CONTROL_TOKENS = ["move", "jump", "attack", "secondary", "special", "dash", "interact", "item"] as const;
/** A classic token, or with the open profile one of the input layer's open-world tokens ({reload}, {map}, {build}...). */
export type ControlToken = (typeof CONTROL_TOKENS)[number] | OpenAction;

const KNOWN = new Set<string>(CONTROL_TOKENS);
const KNOWN_OPEN = new Set<string>([...CONTROL_TOKENS, ...OPEN_CONTROL_TOKENS]);

export type TextPart = { text: string } | { token: ControlToken };

const TOKEN_RE = /\{\s*([^{}]*?)\s*\}/g;

/** Words for a token the HUD does not know: "{quick_item}" reads as "quick item". */
function plainWord(raw: string): string {
  return raw.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Split text into literal runs and known control tokens. Unknown tokens become their words; stray braces are dropped. */
export function parseTokens(text: string, profile: BindingProfile = "classic"): TextPart[] {
  const known = profile === "open" ? KNOWN_OPEN : KNOWN;
  const out: TextPart[] = [];
  const pushText = (s: string) => {
    const clean = s.replace(/[{}]/g, "");
    if (!clean) return;
    const last = out[out.length - 1];
    if (last && "text" in last) last.text += clean;
    else out.push({ text: clean });
  };
  let at = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    pushText(text.slice(at, m.index));
    const name = m[1]!.toLowerCase();
    if (known.has(name)) out.push({ token: name as ControlToken });
    else pushText(plainWord(m[1]!));
    at = m.index! + m[0].length;
  }
  pushText(text.slice(at));
  return out;
}

export function hasTokens(text: string, profile: BindingProfile = "classic"): boolean {
  return parseTokens(text, profile).some((p) => "token" in p);
}

/**
 * The control for a token as plain words on a device: "Space", "A", "the Jump button".
 * `touchLabel` names the on-screen button for an action (the touch controls label
 * buttons after the weapon or ability behind them); it defaults to the action name.
 */
export function controlWord(token: ControlToken, kind: InputKind, view: View, touchLabel?: (t: ControlToken) => string, profile: BindingProfile = "classic"): string {
  if (kind === "touch") {
    if (token === "move" || token === "steer") return "the left stick";
    const label = touchLabel?.(token) ?? token.charAt(0).toUpperCase() + token.slice(1);
    return `the ${label} button`;
  }
  return controlLabel(token, kind, view, profile)[0] ?? token;
}

/** Text with every token replaced by plain words for the device. */
export function plainText(text: string, kind: InputKind, view: View, touchLabel?: (t: ControlToken) => string, profile: BindingProfile = "classic"): string {
  return parseTokens(text, profile)
    .map((p) => ("text" in p ? p.text : controlWord(p.token, kind, view, touchLabel, profile)))
    .join("");
}
