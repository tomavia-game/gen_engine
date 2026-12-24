/**
 * Stable keys for player-facing strings, so text rewrites survive rebuilds.
 *
 * Verify reports paths like `dialogues[3].nodes[2].text`. Indices can shift
 * when the spec is rebuilt from its authoring sections, but compile is
 * deterministic and ids are canonical, so a rewrite is stored under a key
 * that names elements by id: `dialogues{mara_talk}.nodes{ask}.text`. Arrays
 * without ids (stages, intro lines, choices, actions) keep their index.
 * A key whose element no longer exists is skipped.
 */
import type { GameSpec } from "@gen/spec";
import { collectText, isFactRule } from "@gen/verify";
import { clipBanner } from "../compile/banners";
import { clip } from "../util/text";
import { isReading } from "./readings";

type Rec = Record<string, unknown>;
const SEG = /^([A-Za-z_]+)(?:\[(\d+)\]|\{([a-z0-9_]+)\})?$/;

/** Turn a spec path into a key, naming id-carrying elements by id. */
export function keyForPath(spec: GameSpec, path: string): string {
  let cur: unknown = spec;
  const out: string[] = [];
  for (const seg of path.split(".")) {
    const m = SEG.exec(seg);
    if (!m) return path;
    const [, name, idx] = m;
    let next = (cur as Rec | undefined)?.[name!];
    if (idx !== undefined) {
      const el = Array.isArray(next) ? next[Number(idx)] : undefined;
      const id = el && typeof el === "object" && typeof (el as Rec).id === "string" ? ((el as Rec).id as string) : "";
      out.push(id ? `${name}{${id}}` : `${name}[${idx}]`);
      next = el;
    } else out.push(name!);
    cur = next;
  }
  return out.join(".");
}

/** Resolve a key (or a plain path) back to the current spec path, or null when its element is gone. */
export function pathForKey(spec: GameSpec, key: string): string | null {
  let cur: unknown = spec;
  const out: string[] = [];
  for (const seg of key.split(".")) {
    const m = SEG.exec(seg);
    if (!m) return null;
    const [, name, idx, id] = m;
    const arr = (cur as Rec | undefined)?.[name!];
    if (idx !== undefined || id !== undefined) {
      if (!Array.isArray(arr)) return null;
      const i = id !== undefined ? arr.findIndex((x) => (x as Rec)?.id === id) : Number(idx);
      if (i < 0 || i >= arr.length) return null;
      out.push(`${name}[${i}]`);
      cur = arr[i];
    } else {
      out.push(name!);
      cur = arr;
    }
  }
  return out.join(".");
}

export function getText(spec: GameSpec, path: string): string | undefined {
  let cur: unknown = spec;
  for (const seg of path.split(".")) {
    const m = SEG.exec(seg);
    if (!m) return undefined;
    cur = (cur as Rec | undefined)?.[m[1]!];
    if (m[2] !== undefined) cur = Array.isArray(cur) ? cur[Number(m[2])] : undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

/** Set a string at a spec path in place. False when the path does not lead to a string field. */
export function setText(spec: GameSpec, path: string, text: string): boolean {
  const segs = path.split(".");
  let cur: unknown = spec;
  for (let i = 0; i < segs.length - 1; i++) {
    const m = SEG.exec(segs[i]!);
    if (!m) return false;
    cur = (cur as Rec | undefined)?.[m[1]!];
    if (m[2] !== undefined) cur = Array.isArray(cur) ? cur[Number(m[2])] : undefined;
    if (!cur || typeof cur !== "object") return false;
  }
  const last = SEG.exec(segs[segs.length - 1]!);
  if (!last) return false;
  const holder = cur as Rec;
  if (last[2] !== undefined) {
    const arr = holder[last[1]!];
    if (!Array.isArray(arr) || typeof arr[Number(last[2])] !== "string") return false;
    arr[Number(last[2])] = text;
    return true;
  }
  if (typeof holder[last[1]!] !== "string") return false;
  holder[last[1]!] = text;
  return true;
}

/** The hard length limit of every player-facing string, by path (mirrors the schema). */
export function limits(spec: GameSpec): Map<string, number> {
  return new Map(collectText(spec).map((s) => [s.path, s.max]));
}

/** Apply stored rewrites in place; returns how many landed. Text is clipped to the field's limit. */
export function applyTextFixes(spec: GameSpec, fixes: Record<string, string> | undefined): number {
  if (!fixes) return 0;
  const max = limits(spec);
  const facts = spec.rules.flatMap((r, i) => (isFactRule(spec, r) ? [`rules[${i}].`] : []));
  facts.push(...spec.dialogues.flatMap((d, i) => (isReading(spec, d.id) ? [`dialogues[${i}].`] : [])));
  let n = 0;
  for (const [key, text] of Object.entries(fixes)) {
    const p = pathForKey(spec, key);
    if (!p || !text.trim() || facts.some((x) => p.startsWith(x))) continue;
    const region = /^regions\[(\d+)\]\.intro$/.exec(p);
    const name = region ? spec.regions[Number(region[1])]!.name : "";
    const room = max.get(p) ?? 240;
    if (setText(spec, p, name && text.trim().toLowerCase().startsWith(name.toLowerCase()) ? clipBanner(name, text.trim(), room) : clip(text, room))) n++;
  }
  return n;
}
