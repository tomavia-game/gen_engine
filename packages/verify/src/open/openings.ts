/**
 * Promised openings (issue #22): a mission's description or an act's intro that says a district opens ("the
 * gate to Slag Yards opens", "You open Gull Docks") must name a district the game really seals, or the
 * player finds it open from the first minute and the promise means nothing.
 *
 * - `openingDistricts(spec, text)`: the districts a text promises to open (a sentence naming the district
 *   and an opening word).
 * - `sealedDistricts(spec)`: the districts behind a gated connection.
 * - `unkeptOpenings(spec)`: every line promising a district that is not sealed, with the line as it should
 *   read (those sentences dropped). The pipeline rewrites them (text/stale.ts); `checkOpenings` reports them.
 */
import { splitSentences, type GameSpec } from "@gen/spec";
import type { Ctx } from "../context";

/** An opening said outright ("the gate opens", "Slag Yards is unlocked"). */
const OPENS = /\b(?:opens|opened|reopens|unlocks|unlocked|unseals|unsealed)\b/;
/** Shared with the text pass so "Mr. Finch" stays one sentence. */
const sentencesOf = (text: string): string[] => splitSentences(text);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The district's name as a sentence says it: "The Cinderwaste" matches "the Cinderwaste" and "Cinderwaste". */
const nameRe = (name: string) => new RegExp(`(^|[^a-z0-9])${escapeRe(name.toLowerCase().replace(/^the\s+/, ""))}($|[^a-z0-9])`);

type Districts = { id: string; re: RegExp; to: RegExp }[];

function districtsOf(spec: Pick<GameSpec, "regions">): Districts {
  return spec.regions.filter((r) => r.layout === "top_open" && r.name.trim()).map((r) => {
    const n = escapeRe(r.name.toLowerCase().replace(/^the\s+/, ""));
    // "open Gull Docks", "unlock the way into Slag Yards", "the gate to Slag Yards", "the road into the Cinderwaste".
    const to = new RegExp(`\\b(?:(?:open|unlock|unseal)s?\\s+(?:up\\s+)?(?:the\\s+)?(?:way\\s+(?:into|to)\\s+(?:the\\s+)?)?|(?:gate|way|road|bridge|door|access)\\s+(?:into|to)\\s+(?:the\\s+)?)${n}\\b`);
    return { id: r.id, re: nameRe(r.name), to };
  });
}

/** Districts a sentence says open: it names the district and says it opens, or opens the way to it. */
function promisedIn(sentence: string, ds: Districts): string[] {
  const low = sentence.toLowerCase();
  const opens = OPENS.test(low);
  return ds.filter((d) => d.re.test(low) && (opens || d.to.test(low))).map((d) => d.id);
}

/** Districts a text promises to open: a sentence that names the district and says it opens. */
export function openingDistricts(spec: Pick<GameSpec, "regions">, text: string): string[] {
  const ds = districtsOf(spec);
  return [...new Set(sentencesOf(text).flatMap((s) => promisedIn(s, ds)))];
}

/** Districts some region's connection into them carries a gate. */
export function sealedDistricts(spec: Pick<GameSpec, "regions">): Set<string> {
  const out = new Set<string>();
  for (const r of spec.regions) for (const c of r.connections) if (c.gate && c.to !== r.id) out.add(c.to);
  return out;
}

/** The text without its sentences that promise opening a district not in `sealed`. */
export function dropUnkeptOpenings(spec: Pick<GameSpec, "regions">, text: string, sealed = sealedDistricts(spec)): string {
  const ds = districtsOf(spec);
  return sentencesOf(text).filter((s) => promisedIn(s, ds).every((d) => sealed.has(d))).join(" ").trim();
}

export interface UnkeptOpening {
  path: string;
  text: string;
  /** The districts promised and not sealed. */
  districts: string[];
  /** The line with those sentences dropped ("" when nothing is left). */
  kept: string;
}

/** Mission descriptions and act intros that promise a district opens when nothing seals it. Open worlds only. */
export function unkeptOpenings(spec: GameSpec): UnkeptOpening[] {
  if (!spec.open) return [];
  const sealed = sealedDistricts(spec);
  const lines: { path: string; text: string }[] = [];
  spec.quests.forEach((q, i) => { if (q.mission) lines.push({ path: `quests[${i}].desc`, text: q.desc }); });
  (spec.open.story?.acts ?? []).forEach((a, i) => lines.push({ path: `open.story.acts[${i}].intro`, text: a.intro }));
  const out: UnkeptOpening[] = [];
  for (const l of lines) {
    const districts = openingDistricts(spec, l.text).filter((d) => !sealed.has(d));
    if (districts.length) out.push({ ...l, districts, kept: dropUnkeptOpenings(spec, l.text, sealed) });
  }
  return out;
}

/** Reports every unkept opening; the pipeline drops the sentence (text/stale.ts). */
export function checkOpenings(ctx: Ctx): void {
  const spec = ctx.spec;
  for (const u of unkeptOpenings(spec)) {
    const names = u.districts.map((d) => spec.regions.find((r) => r.id === d)?.name ?? d).join(" and ");
    ctx.add("open.gate_promise", u.path, `The text says ${names} opens, but no gated connection seals it, so the player can drive in from the start.`,
      `Gate the connection into ${names} with the flag the mission sets, or drop the sentence: "${u.kept}"`);
  }
}
