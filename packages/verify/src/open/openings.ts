import { splitSentences, type GameSpec } from "@gen/spec";
import type { Ctx } from "../context";

const OPENS = /\b(?:opens|opened|reopens|unlocks|unlocked|unseals|unsealed)\b/;
const sentencesOf = (text: string): string[] => splitSentences(text);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const nameRe = (name: string) => new RegExp(`(^|[^a-z0-9])${escapeRe(name.toLowerCase().replace(/^the\s+/, ""))}($|[^a-z0-9])`);

type Districts = { id: string; re: RegExp; to: RegExp }[];

function districtsOf(spec: Pick<GameSpec, "regions">): Districts {
  return spec.regions.filter((r) => r.layout === "top_open" && r.name.trim()).map((r) => {
    const n = escapeRe(r.name.toLowerCase().replace(/^the\s+/, ""));
    const to = new RegExp(`\\b(?:(?:open|unlock|unseal)s?\\s+(?:up\\s+)?(?:the\\s+)?(?:way\\s+(?:into|to)\\s+(?:the\\s+)?)?|(?:gate|way|road|bridge|door|access)\\s+(?:into|to)\\s+(?:the\\s+)?)${n}\\b`);
    return { id: r.id, re: nameRe(r.name), to };
  });
}

function promisedIn(sentence: string, ds: Districts): string[] {
  const low = sentence.toLowerCase();
  const opens = OPENS.test(low);
  return ds.filter((d) => d.re.test(low) && (opens || d.to.test(low))).map((d) => d.id);
}

export function openingDistricts(spec: Pick<GameSpec, "regions">, text: string): string[] {
  const ds = districtsOf(spec);
  return [...new Set(sentencesOf(text).flatMap((s) => promisedIn(s, ds)))];
}

export function sealedDistricts(spec: Pick<GameSpec, "regions">): Set<string> {
  const out = new Set<string>();
  for (const r of spec.regions) for (const c of r.connections) if (c.gate && c.to !== r.id) out.add(c.to);
  return out;
}

export function dropUnkeptOpenings(spec: Pick<GameSpec, "regions">, text: string, sealed = sealedDistricts(spec)): string {
  const ds = districtsOf(spec);
  return sentencesOf(text).filter((s) => promisedIn(s, ds).every((d) => sealed.has(d))).join(" ").trim();
}

export interface UnkeptOpening {
  path: string;
  text: string;
  districts: string[];
  kept: string;
}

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

export function checkOpenings(ctx: Ctx): void {
  const spec = ctx.spec;
  for (const u of unkeptOpenings(spec)) {
    const names = u.districts.map((d) => spec.regions.find((r) => r.id === d)?.name ?? d).join(" and ");
    ctx.add("open.gate_promise", u.path, `The text says ${names} opens, but no gated connection seals it, so the player can drive in from the start.`,
      `Gate the connection into ${names} with the flag the mission sets, or drop the sentence: "${u.kept}"`);
  }
}
