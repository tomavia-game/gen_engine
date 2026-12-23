import { alreadyNamedLine } from "./answer";
import type { GameSpec } from "@gen/spec";
import { namedThings } from "./triage";

const bare = (s: string) => s.trim().toLowerCase().replace(/^the\s+/, "").replace(/["'“”‘’.]/g, "").replace(/\s+/g, " ");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

export function alreadyLines(spec: GameSpec, request: string, renames: readonly [string, string][]): string[] {
  return alreadyNamed(spec, request, renames).map(alreadyNamedLine);
}
