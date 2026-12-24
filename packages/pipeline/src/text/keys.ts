import { wholeSentences, type GameSpec } from "@gen/spec";
import { collectText, isFactRule, textKinds } from "@gen/verify";
import { clipBanner } from "../compile/banners";
import { canLeaveOut } from "./whole";
import { clip } from "../util/text";
import { isReading } from "./readings";

type Rec = Record<string, unknown>;
const SEG = /^([A-Za-z_]+)(?:\[(\d+)\]|\{([a-z0-9_]+)\})?$/;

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

export function limits(spec: GameSpec): Map<string, number> {
  return new Map(collectText(spec).map((s) => [s.path, s.max]));
}

function droppable(spec: GameSpec): Set<string> {
  return wholeSentences(spec.meta.text) ? new Set(textKinds(spec).filter((l) => canLeaveOut(spec, l) || l.kind === "intro").map((l) => l.path)) : new Set();
}

export function applyTextFixes(spec: GameSpec, fixes: Record<string, string> | undefined): number {
  if (!fixes) return 0;
  const may = droppable(spec);
  const max = limits(spec);
  const facts = spec.rules.flatMap((r, i) => (isFactRule(spec, r) ? [`rules[${i}].`] : []));
  facts.push(...spec.dialogues.flatMap((d, i) => (isReading(spec, d.id) ? [`dialogues[${i}].`] : [])));
  let n = 0;
  for (const [key, text] of Object.entries(fixes)) {
    const p = pathForKey(spec, key);
    if (!p || (!text.trim() && !may.has(p)) || facts.some((x) => p.startsWith(x))) continue;
    const region = /^regions\[(\d+)\]\.intro$/.exec(p);
    const name = region ? spec.regions[Number(region[1])]!.name : "";
    const room = max.get(p) ?? 240;
    if (setText(spec, p, name && text.trim().toLowerCase().startsWith(name.toLowerCase()) ? clipBanner(name, text.trim(), room) : clip(text, room))) n++;
  }
  return n;
}
