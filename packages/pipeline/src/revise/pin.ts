import type { GameSpec } from "@gen/spec";
import { collectText } from "@gen/verify";
import type { Sections } from "../stages/context";
import { applyControls } from "../compile/controls";
import { getText, keyForPath, pathForKey } from "../text/keys";

type Rec = Record<string, unknown>;
const SEG = /^([A-Za-z_]+)(?:\[(\d+)\]|\{([a-z0-9_]+)\})?$/;

const TEXTUAL = new Set(["text", "title", "desc", "name", "intro", "defeat", "bark", "tags"]);
const shell = (x: unknown): string => JSON.stringify(x, (k, v) => (TEXTUAL.has(k) && typeof v === "string" ? undefined : v));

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
      const pa = at(before, bseg.slice(0, i).concat(bseg[i]!.replace(/\[\d+\]$/, "")).join("."));
      const pb2 = at(built, nseg.slice(0, i).concat(nseg[i]!.replace(/\[\d+\]$/, "")).join("."));
      return Array.isArray(pa) && Array.isArray(pb2) && pa.length === pb2.length;
    }
    return shell(a) === shell(b);
  }
  return true;
}

const ALIASES: Record<string, string[]> = { quests: ["quests", "missions"] };
const ENTRY_KEYS = ["id", "boss", "region", "landmark", "npc"] as const;

const entryIs = (x: unknown, id: string) => !!x && typeof x === "object" && ENTRY_KEYS.some((k) => (x as Rec)[k] === id);

export function sectionTextAt(sections: Sections, key: string): string[] | null {
  const segs = key.split(".").map((x) => SEG.exec(x));
  if (segs.some((m) => !m)) return null;
  const [head, ...rest] = segs as RegExpExecArray[];
  const id = head[3];
  if (id === undefined) return null;
  const names = ALIASES[head[1]!] ?? [head[1]!];
  const starts: unknown[] = [];
  const walk = (x: unknown, depth: number) => {
    if (!x || typeof x !== "object" || depth > 4) return;
    for (const [k, v] of Object.entries(x as Rec)) {
      if (k === "textFixes") continue;
      if (Array.isArray(v) && names.includes(k)) for (const e of v) if (entryIs(e, id)) starts.push(e);
      if (v && typeof v === "object") walk(v, depth + 1);
    }
  };
  walk(sections, 0);
  const out: string[] = [];
  for (const start of starts) {
    let cur: unknown = start;
    for (const m of rest) {
      cur = (cur as Rec | undefined)?.[m[1]!];
      if (m[2] !== undefined) cur = Array.isArray(cur) ? cur[Number(m[2])] : undefined;
      else if (m[3] !== undefined) cur = Array.isArray(cur) ? cur.find((e) => entryIs(e, m[3]!)) : undefined;
      if (cur === undefined) break;
    }
    if (typeof cur === "string") out.push(cur);
  }
  return out.length ? out : null;
}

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
    const here = sectionTextAt(sections, key);
    if (here ? !here.includes(t.text) : !written.includes(JSON.stringify(t.text).slice(1, -1))) continue;
    if (gone.some((n) => t.text.toLowerCase().includes(n))) continue;
    if (!sameElement(before, built, key, t.path, pn)) continue;
    pins[key] = t.text;
  }
  if (!Object.keys(pins).length) return sections;
  return { ...sections, textFixes: { ...pins, ...(sections.textFixes ?? {}) } };
}

export function carryOver(before: GameSpec, after: GameSpec): GameSpec {
  let out = after;
  if (before.meta.mature && !after.meta.mature) {
    out = {
      ...out,
      meta: { ...out.meta, mature: true, ...(before.meta.themes ? { themes: [...before.meta.themes] } : {}) },
      look: { ...out.look, ...(before.look.gore ? { gore: true } : {}) },
    };
  }
  if (before.controls && JSON.stringify(before.controls) !== JSON.stringify(out.controls)) out = applyControls(out, before.controls);
  return out;
}
