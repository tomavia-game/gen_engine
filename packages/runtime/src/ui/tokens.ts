import type { View } from "@gen/spec";
import type { InputKind } from "../contracts";
import { controlLabel, OPEN_CONTROL_TOKENS, type BindingProfile, type OpenAction } from "../input/openBindings";

export const CONTROL_TOKENS = ["move", "jump", "attack", "secondary", "special", "dash", "interact", "item", "power"] as const;
export type ControlToken = (typeof CONTROL_TOKENS)[number] | OpenAction;

const KNOWN = new Set<string>(CONTROL_TOKENS);
const KNOWN_OPEN = new Set<string>([...CONTROL_TOKENS, ...OPEN_CONTROL_TOKENS]);

export type TextPart = { text: string } | { token: ControlToken };

const TOKEN_RE = /\{\s*([^{}]*?)\s*\}/g;

function plainWord(raw: string): string {
  return raw.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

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

export function controlWord(token: ControlToken, kind: InputKind, view: View, touchLabel?: (t: ControlToken) => string, profile: BindingProfile = "classic"): string {
  if (kind === "touch") {
    if (token === "move" || token === "steer") return "the left stick";
    const label = touchLabel?.(token) ?? token.charAt(0).toUpperCase() + token.slice(1);
    return `the ${label} button`;
  }
  return controlLabel(token, kind, view, profile)[0] ?? token;
}

export function plainText(text: string, kind: InputKind, view: View, touchLabel?: (t: ControlToken) => string, profile: BindingProfile = "classic"): string {
  return parseTokens(text, profile)
    .map((p) => ("text" in p ? p.text : controlWord(p.token, kind, view, touchLabel, profile)))
    .join("");
}
