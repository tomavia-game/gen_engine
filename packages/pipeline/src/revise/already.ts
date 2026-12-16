/**
 * A part of a request that changes nothing is said plainly and is not reported as work done (study 2026-12-14-b
 * issue #207): "Rename the rival gang boss to Silas Crane" when the boss is already called Silas Crane. Triage
 * drops such a rename (its new name is no new name, or its old one names nothing), so it is read here from the
 * request's own words: a rename verb whose new name is the name something in the game already has, and that no
 * rename of the triage gives to anything.
 */
import { alreadyNamedLine } from "./answer";
import type { GameSpec } from "@gen/spec";
import { namedThings } from "./triage";

const bare = (s: string) => s.trim().toLowerCase().replace(/^the\s+/, "").replace(/["'“”‘’.]/g, "").replace(/\s+/g, " ");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The names a request asks to give that are already the name of something in the game, as the game spells them. */
export function alreadyNamed(spec: GameSpec, request: string, renames: readonly [string, string][]): string[] {
  const names = [...namedThings(spec).map((x) => x.name), ...spec.quests.map((q) => q.title), spec.meta.title].filter((n) => n.trim().length >= 3);
  const given = new Set(renames.map(([, to]) => bare(to)));
  const out: string[] = [];
  for (const clause of request.split(/[.;!?]|\s+and\s+/i)) {
    if (!/\b(rename|renamed|call|called|name|named)\b/i.test(clause)) continue;
    for (const n of names) {
      const re = new RegExp(`\\b(to|as|into|called|named|call(?:\\s+(?:him|her|it|them))?)\\s+(the\\s+)?["'“‘]?${esc(n.trim().replace(/^the\s+/i, ""))}\\b`, "i");
      if (re.test(clause) && !given.has(bare(n)) && !out.some((x) => bare(x) === bare(n))) out.push(n.trim());
    }
  }
  return out;
}

/** The line the change list shows for each such name. */
export function alreadyLines(spec: GameSpec, request: string, renames: readonly [string, string][]): string[] {
  return alreadyNamed(spec, request, renames).map(alreadyNamedLine);
}
