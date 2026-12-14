/**
 * What a revision must not change by accident (docs/feedback/streams/e-revise.md, "a no-op must be a
 * no-op").
 *
 * A revision decompiles the published spec, has the model rewrite the sections the request touches, and
 * compiles the whole game again. Compile is deterministic, but the shipped text went through more than
 * compile: the text pass, the template rewrites and the refresh after repair, made by the code of the day
 * the game was generated. Building again can word an untouched line differently, and a "make the boss
 * easier" revision would then quietly rewrite text all over the game. `pinText` carries every untouched
 * line of the published game over as a stored rewrite (`Sections.textFixes`, keyed by text/keys.ts), so
 * the rebuilt game says exactly what it said before wherever the request did not reach.
 *
 * `carryOver` puts back what the run adds after compile and a rebuild cannot know: the content notice
 * of a mature game (prompts/mature.ts markMature).
 */
import type { GameSpec } from "@gen/spec";
import { collectText } from "@gen/verify";
import type { Sections } from "../stages/context";
import { getText, keyForPath, pathForKey } from "../text/keys";

type Rec = Record<string, unknown>;
const SEG = /^([A-Za-z_]+)(?:\[(\d+)\]|\{([a-z0-9_]+)\})?$/;

/** Text fields left out when comparing the shell of an element addressed by index (its text may differ). */
const TEXTUAL = new Set(["text", "title", "desc", "name", "intro", "defeat", "bark", "tags"]);
const shell = (x: unknown): string => JSON.stringify(x, (k, v) => (TEXTUAL.has(k) && typeof v === "string" ? undefined : v));

/** The value at a spec path ("quests[2].stages[1]"), or undefined. */
function at(spec: GameSpec, path: string): unknown {
  let cur: unknown = spec;
  for (const seg of path.split(".")) {
    const m = SEG.exec(seg);
    if (!m) return undefined;
    cur = (cur as Rec | undefined)?.[m[1]!];
    if (m[2] !== undefined) cur = Array.isArray(cur) ? cur[Number(m[2])] : undefined;
  }
  return cur;
}

/**
 * Whether a key names the same element in both specs. Elements with ids are the same by id; an element
 * addressed by its index (a stage, an action, an intro line) is the same only when everything but its
 * text matches, so a pinned line never lands on another action that took its place in a list.
 */
function sameElement(before: GameSpec, built: GameSpec, key: string, pb: string, pn: string): boolean {
  const kseg = key.split(".");
  const bseg = pb.split(".");
  const nseg = pn.split(".");
  for (let i = kseg.length - 1; i >= 0; i--) {
    const m = SEG.exec(kseg[i]!);
    if (!m || m[2] === undefined) continue;
    const a = at(before, bseg.slice(0, i + 1).join("."));
    const b = at(built, nseg.slice(0, i + 1).join("."));
    if (typeof a === "string" || typeof b === "string") {
      // A list of plain strings (intro lines, small talk): the same only while the list keeps its length.
      const pa = at(before, bseg.slice(0, i).concat(bseg[i]!.replace(/\[\d+\]$/, "")).join("."));
      const pb2 = at(built, nseg.slice(0, i).concat(nseg[i]!.replace(/\[\d+\]$/, "")).join("."));
      return Array.isArray(pa) && Array.isArray(pb2) && pa.length === pb2.length;
    }
    return shell(a) === shell(b);
  }
  return true;
}

/** Names the game before had and the rebuilt game no longer has (lower case, without "the"): text that says them is stale. */
function goneNames(before: GameSpec, built: GameSpec): string[] {
  const names = (s: GameSpec) =>
    new Set([
      s.player.name, ...s.weapons, ...s.enemies, ...s.bosses, ...s.npcs, ...s.items, ...s.upgrades, ...s.regions,
      ...s.regions.flatMap((r) => r.landmarks), ...(s.vehicles ?? []), ...(s.factions ?? []), ...(s.creatures ?? []),
      ...(s.jobs ?? []), ...(s.properties ?? []), ...(s.blocks ?? []),
    ].map((x) => (typeof x === "string" ? x : x.name).replace(/^the\s+/i, "").trim().toLowerCase()).filter((n) => n.length >= 3));
  const now = names(built);
  return [...names(before)].filter((n) => !now.has(n));
}

/**
 * Sections whose `textFixes` hold every player-facing line of `before` that the rebuild worded differently
 * and the revision did not touch. Call it on the revised sections with the spec they compile to
 * (`build(run, sections).spec`), then verify and repair the returned sections as usual.
 *
 * A line is carried over only when
 * - its key (text/keys.ts) names the same element in both games (by id, or by index with nothing else changed),
 * - the line as published is still in the sections word for word (the rewrite left it alone: a line the
 *   model rewrote, or an entity it replaced, is not there any more), and
 * - it names nothing the revision renamed or removed (an engine-written stage line such as "Defeat the Crab
 *   King" must follow the boss's new name).
 * Stored rewrites already in the sections win over pinned ones. The build still applies the plain-text rules
 * after the pins, so a line today's rules reject is rewritten as in a new game.
 */
export function pinText(before: GameSpec, sections: Sections, built: GameSpec): Sections {
  const written = JSON.stringify({ ...sections, textFixes: undefined });
  const gone = goneNames(before, built);
  const pins: Record<string, string> = {};
  for (const t of collectText(before)) {
    if (!t.text.trim() || t.path.startsWith("brief.")) continue;
    const key = keyForPath(before, t.path);
    const pn = pathForKey(built, key);
    if (!pn) continue;
    const now = getText(built, pn);
    if (now === undefined || now === t.text) continue;
    if (!written.includes(JSON.stringify(t.text).slice(1, -1))) continue;
    if (gone.some((n) => t.text.toLowerCase().includes(n))) continue;
    if (!sameElement(before, built, key, t.path, pn)) continue;
    pins[key] = t.text;
  }
  if (!Object.keys(pins).length) return sections;
  return { ...sections, textFixes: { ...pins, ...(sections.textFixes ?? {}) } };
}

/** The revised spec with what the run adds after compile carried over from the game before (the mature content notice). */
export function carryOver(before: GameSpec, after: GameSpec): GameSpec {
  if (!before.meta.mature || after.meta.mature) return after;
  return {
    ...after,
    meta: { ...after.meta, mature: true, ...(before.meta.themes ? { themes: [...before.meta.themes] } : {}) },
    look: { ...after.look, ...(before.look.gore ? { gore: true } : {}) },
  };
}
