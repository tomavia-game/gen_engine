/**
 * What a stored game has that a rebuild from its sections cannot give back.
 *
 * A revision that adds or removes things rebuilds the game from its authoring sections
 * (decompile, edit, compile). Some of a stored game is written after compile and is in no
 * section: the open-world repair ladder softens a timer or a fail condition, drops a stage or
 * turns a chase into a drive, and compile may number a duplicate id differently the second
 * time. An unedited rebuild of such a game differs from the game, and the revision used to stop
 * there ("made with an older version of the engine"), which was untrue of a game made the same
 * day (the study's first live revisions, 2026-12-14).
 *
 * A keep is one such difference: the path (tables addressed by id, as confine.ts diffById
 * writes them), the stored value and the value the unedited rebuild gives. Applied to a build,
 * it puts the stored value back wherever the build still gives the rebuilt value. A place the
 * edit, or the ladder in this run, really changed no longer holds the rebuilt value and is
 * left alone. The gate (run.ts rebuildsToItself) then asks for exactly this: the unedited
 * rebuild with its keeps applied is the stored game.
 */
import type { GameSpec } from "@gen/spec";
import type { DiffEntry } from "./confine";

export interface Keep {
  path: string;
  /** The stored game's value; absent when the stored game has nothing there. */
  stored?: unknown;
  /** The unedited rebuild's value; absent when the rebuild has nothing there. */
  rebuilt?: unknown;
  /** For a whole entry the stored game has and the rebuild lacks: its place in the stored list. */
  at?: number;
}

type Rec = Record<string, unknown>;
const SEG = /^([A-Za-z_][A-Za-z0-9_]*)(?:\[(\d+)\]|\{([a-z0-9_]+)\})?$/;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const clone = <T>(x: T): T => (x === undefined ? x : (JSON.parse(JSON.stringify(x)) as T));

/** The keeps of a stored game, from the differences between it and its unedited rebuild. */
export function keepsOf(stored: GameSpec, diffs: readonly DiffEntry[]): Keep[] {
  return diffs.map((d) => {
    const k: Keep = { path: d.path };
    if (d.before !== undefined) k.stored = clone(d.before);
    if (d.after !== undefined) k.rebuilt = clone(d.after);
    const m = /^(.*)\{([a-z0-9_]+)\}$/.exec(d.path);
    if (m && d.after === undefined) {
      const list = valueAt(stored, m[1]!);
      if (Array.isArray(list)) k.at = list.findIndex((x) => (x as Rec | undefined)?.id === m[2]);
    }
    return k;
  });
}

function step(cur: unknown, seg: string): unknown {
  const m = SEG.exec(seg);
  if (!m || cur === null || typeof cur !== "object") return undefined;
  const v = (cur as Rec)[m[1]!];
  if (m[2] !== undefined) return Array.isArray(v) ? v[Number(m[2])] : undefined;
  if (m[3] !== undefined) return Array.isArray(v) ? v.find((x) => (x as Rec | undefined)?.id === m[3]) : undefined;
  return v;
}

function valueAt(root: unknown, path: string): unknown {
  let cur = root;
  for (const seg of path.split(".")) cur = step(cur, seg);
  return cur;
}

/** Put the stored values back, in place, wherever the build still holds the rebuilt value. Returns how many were put back. */
export function applyKeep(spec: GameSpec, keeps: readonly Keep[] | undefined): number {
  let n = 0;
  for (const k of keeps ?? []) {
    const segs = k.path.split(".");
    const last = SEG.exec(segs.pop()!);
    if (!last) continue;
    let parent: unknown = spec;
    for (const seg of segs) parent = step(parent, seg);
    if (parent === null || typeof parent !== "object" || Array.isArray(parent)) continue;
    const obj = parent as Rec;
    const [, name, idx, id] = last;
    if (idx === undefined && id === undefined) {
      if (!same(obj[name!], k.rebuilt)) continue;
      if (k.stored === undefined) delete obj[name!];
      else obj[name!] = clone(k.stored);
      n++;
      continue;
    }
    const list = obj[name!];
    if (!Array.isArray(list)) continue;
    if (idx !== undefined) {
      const i = Number(idx);
      if (i >= list.length || k.stored === undefined || !same(list[i], k.rebuilt)) continue;
      list[i] = clone(k.stored);
      n++;
      continue;
    }
    const i = list.findIndex((x) => (x as Rec | undefined)?.id === id);
    if (k.rebuilt === undefined) {
      // The stored game has an entry the rebuild lacks: put it back at its place, unless something took its id.
      if (i >= 0 || k.stored === undefined) continue;
      list.splice(Math.min(Math.max(k.at ?? list.length, 0), list.length), 0, clone(k.stored));
      n++;
    } else if (i >= 0 && same(list[i], k.rebuilt)) {
      if (k.stored === undefined) list.splice(i, 1);
      else list[i] = clone(k.stored);
      n++;
    }
  }
  return n;
}
