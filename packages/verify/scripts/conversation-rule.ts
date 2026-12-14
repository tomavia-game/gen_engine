/**
 * Stored regional games the progression solver can no longer win under the conversation rule
 * (#35: a conversation's advance_quest passes only the stage current when it opened, never a
 * played stage). Usage: tsx scripts/conversation-rule.ts <dir or json>...
 * With OLD=<module> (a copy of the solver before the rule) it also reports which games the old
 * solver won, so a game lost only to the rule stands out.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildModel } from "../src/solver/model";
import { search } from "../src/solver/search";

type Search = typeof search;
const old: Search | null = process.env.OLD ? ((await import(path.resolve(process.env.OLD))) as { search: Search }).search : null;

function files(p: string): string[] {
  if (statSync(p).isDirectory()) return readdirSync(p).flatMap((f) => files(path.join(p, f)));
  return p.endsWith(".json") ? [p] : [];
}

const wins = (s: Search, spec: GameSpec) => {
  const r = s(buildModel(spec));
  return { won: r.winning.some((i) => r.nodes[i]!.s.won === 1), complete: r.complete };
};

let n = 0;
for (const f of process.argv.slice(2).flatMap(files)) {
  let spec: GameSpec;
  try {
    const j = JSON.parse(readFileSync(f, "utf8"));
    const raw = j.spec ?? j.bundle?.spec ?? j.result?.spec ?? j;
    if (!raw?.meta || raw.open) continue;
    spec = parseSpec(raw);
  } catch {
    continue;
  }
  const convo = spec.dialogues.some((d) => d.nodes.some((x) => [...x.do, ...x.choices.flatMap((c) => c.do)].some((a) => a.do === "advance_quest")));
  if (!convo) continue;
  n++;
  const now = wins(search, spec);
  const before = old ? wins(old, spec) : null;
  const mark = !now.won && (!before || before.won) ? "LOST" : now.won ? "ok" : "never";
  console.log(`${mark}\t${before ? (before.won ? "old:won" : "old:no") : ""}\tnew:${now.won ? "won" : "no"}${now.complete ? "" : " (capped)"}\t${path.relative(process.cwd(), f)}`);
}
console.log(`${n} regional games with a conversation advance_quest`);
