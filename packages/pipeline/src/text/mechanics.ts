/**
 * Issue #50: text that promises what the game lacks, made true in code. `mechanicPromiseHits`
 * (@gen/verify, mechanics.ts) finds each false sentence and says, where the spec knows it, what is
 * true instead. This pass applies them to the game that ships:
 *
 * - a sentence with a replacement becomes it ("Pell gives it to you after you free him" -> "Find it
 *   in a chest in Upper Stacks.", "Doc Ilsa gives it to you after your first story mission" -> "You
 *   start with it.");
 * - a sentence with a clause to cut loses only that clause (the goal "Defeat the Stag and keep the
 *   Lantern Pumpkins safe until dawn" -> "Defeat the Stag.");
 * - any other false sentence is dropped. A line left empty is rebuilt from the final game (the
 *   caller's `fallback`); a mission description that lost a sentence is led by a summary of its
 *   stages, like `reconcileQuests`; a lose text that lost one says what the engine really ends a
 *   run with (the final boss knocking the player down).
 *
 * Never a new mechanic: nothing here changes what the game does, only what it says. The two engine
 * gaps behind some of these lines (no "currency is experience" mode, no loss on a guarded object
 * without a defend stage) are said plainly in the report instead (docs/feedback/streams/d-controls-promises.md).
 *
 * Deterministic and idempotent: a second run on its own output finds nothing to change.
 */
import { splitSentences, type BuiltWorld, type GameSpec, type Issue } from "@gen/spec";
import { mechanicMessage, mechanicPromiseHits, type MechanicHit } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { clip } from "../util/text";
import { getText, limits, setText } from "./keys";
import { questSummary } from "./final";
import { bossSay } from "./templates";

type Spec = GameSpec;

/** The built world a regional game ships with (enemies placed per region); open worlds are read from the spec. */
export function shippedWorld(spec: Spec): BuiltWorld | undefined {
  if (spec.open) return undefined;
  try {
    return buildWorld(spec, spec.meta.seed);
  } catch {
    return undefined;
  }
}

/** The final boss as the engine's death screen names it (sim guide/death.ts): the win's boss, else the last region's. */
function finalBossName(spec: Spec): string {
  const id = spec.win.kind === "boss" && spec.win.ref ? spec.win.ref : [...spec.regions].reverse().find((r) => !!r.boss)?.boss ?? "";
  const b = spec.bosses.find((x) => x.id === id);
  if (!b) return "";
  const said = bossSay(spec, b);
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** What a run really ends with: the lose text is shown when the final boss knocks the player down (sim guide/death.ts). */
export function loseLead(spec: Spec): string {
  const boss = finalBossName(spec);
  return boss ? `${boss} knocked you down.` : "You fell.";
}

const tidy = (s: string) => s.replace(/\s+([.!?,;])/g, "$1").replace(/\s{2,}/g, " ").replace(/,\s*\./g, ".").trim();
const endStop = (s: string) => (/[.!?]["”]?$/.test(s) ? s : `${s}.`);

/** The sentence with the hit applied: its replacement, the sentence less the clause, or null (dropped). */
function applyOne(sentence: string, h: MechanicHit, others: string[]): string | null {
  if (h.replace) return others.some((o) => o.trim() === h.replace) ? null : h.replace;
  if (h.clause) {
    const cut = endStop(tidy(sentence.replace(h.clause, "")));
    return /[a-z]{3}/i.test(cut.replace(/[.!?]$/, "")) && cut.split(/\s+/).length >= 2 ? cut : null;
  }
  return null;
}

/**
 * Apply every mechanic hit to `spec`. `fallback(path)`: the caller's rebuild of a line left empty
 * (stale.ts `fallback`). Mutates `spec`; returns the rewrites made, one line each.
 */
/**
 * Whether the text pass rewrites or drops what the mechanic detectors flag. Off: the detectors
 * only warn. It goes on per detector once that detector has no false hit in the measured file
 * (docs/feedback/streams/d-controls-promises.md); the tests of the repair switch it on themselves.
 */
export const MECHANIC_REPAIR = { on: false };

export function keepMechanicPromises(spec: Spec, fallback: (spec: Spec, path: string) => string, world: BuiltWorld | undefined = shippedWorld(spec)): string[] {
  const out: string[] = [];
  const max = limits(spec);
  // A replacement can make a line that names something else false; two rounds settle it.
  for (let round = 0; round < 2; round++) {
    const hits = mechanicPromiseHits(spec, world);
    if (!hits.length) break;
    const emptyIntro: number[] = [];
    const byPath = new Map<string, MechanicHit[]>();
    for (const h of hits) byPath.set(h.path, [...(byPath.get(h.path) ?? []), h]);
    for (const [path, hs] of byPath) {
      const cur = getText(spec, path);
      if (cur === undefined) continue;
      const kept: string[] = [];
      let dropped = false;
      let firstDropped = false;
      let after = false;
      const parts = splitSentences(cur);
      for (const [k, s] of parts.entries()) {
        const h = hs.find((x) => x.sentence === s);
        if (!h) {
          // "It blocks Ink Shots" after a dropped "Take this Book Shield" speaks of what is no longer there.
          if (after && /^(?:it|they|this|these)\b/i.test(s)) continue;
          // "Then defeat the Stag" after a dropped sentence reads on from nothing.
          kept.push(after ? s.replace(/^(?:then|and|but|so|also),?\s+(\w)/i, (_m, c: string) => c.toUpperCase()) : s);
          after = false;
          continue;
        }
        const next = applyOne(s, h, parts);
        if (next === null) { dropped = true; after = true; if (k === 0) firstDropped = true; }
        else { kept.push(next); after = false; }
        out.push(`${path}: ${next === null ? "dropped" : `"${s}" -> "${next}"`} (${mechanicMessage(h).message.replace(/^"[^"]*" /, "").replace(/\.$/, "")})`);
      }
      let text = kept.join(" ").trim();
      const q = /^quests\[(\d+)\]\.desc$/.exec(path);
      if (dropped && q && (firstDropped || text.length < 40)) {
        // The instruction went: the summary of the final stages leads, as reconcileQuests writes it; what else the writer said follows while it fits.
        const quest = spec.quests[Number(q[1])]!;
        const room = (max.get(path) ?? 200) - (text ? text.length + 1 : 0);
        const lead = room >= 40 ? questSummary(spec, quest, room) : "";
        text = lead && !text.startsWith(lead) ? `${lead}${text ? ` ${text}` : ""}` : text || questSummary(spec, quest);
      } else if (dropped && path === "lose.text") {
        const lead = loseLead(spec);
        text = text.startsWith(lead) ? text : `${lead}${text ? ` ${text}` : ""}`;
      }
      if (!text && /^text\.intro\[\d+\]$/.test(path)) { emptyIntro.push(Number(/\d+/.exec(path)![0])); continue; }
      if (!text) text = fallback(spec, path);
      text = clip(text, max.get(path) ?? 240);
      if (text !== cur) setText(spec, path, text);
    }
    // An intro line with nothing true left goes; the briefing keeps at least one line.
    if (emptyIntro.length) {
      spec.text.intro = spec.text.intro.filter((_, k) => !emptyIntro.includes(k));
      if (!spec.text.intro.length) spec.text.intro = [fallback(spec, "text.intro[0]")].filter(Boolean);
    }
  }
  return out;
}

/** What is still promised and not kept after the pass (should be none): warnings for the report. */
export function mechanicLeft(spec: Spec, world: BuiltWorld | undefined = shippedWorld(spec)): Issue[] {
  return mechanicPromiseHits(spec, world).map((h) => {
    const m = mechanicMessage(h);
    return { code: "text.promise_unkept", severity: "warn", path: h.path, message: m.message, hint: m.hint };
  });
}
