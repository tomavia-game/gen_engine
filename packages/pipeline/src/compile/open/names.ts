/**
 * One name, one thing (study round A, 2026-12-14). Runs on the whole compiled open world, after the
 * arsenal is settled:
 * - `settleItemNames` (issue #111): two items whose names differ only by a plural ending ("Static Grenade",
 *   "Static Grenades") are one item when they are the same kind for the same thing (merged, every reference
 *   pointed at the first), and a gun's or bomb's ammo named like the weapon gets a name of its own
 *   ("Static Grenade Pack");
 * - `settlePlaceNames` (issue #79): two landmarks of one game with the same name (bought at one "Drip Loft",
 *   lived in at the other) get names that tell them apart, and so do two regions or two places to buy.
 * Every change is a `fix(...)` line; a game whose names are already distinct is unchanged.
 */
import type { GameSpec } from "@gen/spec";
import { clip } from "../../util/text";

type Fix = (m: string) => void;

/* ------------------------------------------------------------- place names */

/** A name that tells a second place apart from the first: its district's name, or "Upper" within one district. */
function apart(name: string, here: string, there: string, taken: (n: string) => boolean): string {
  const district = here.replace(/^the\s+/i, "");
  for (const cand of [here !== there && district ? `${district} ${name}` : "", `Upper ${name}`, `Back ${name}`, `Far ${name}`]) {
    const c = clip(cand, 40);
    if (c && !taken(c)) return c;
  }
  return name;
}

export function settlePlaceNames(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const lms = spec.regions.flatMap((r) => r.landmarks.map((l) => ({ l, r })));
  const taken = (n: string) => lms.some((x) => x.l.name.toLowerCase() === n.toLowerCase());
  for (let i = 0; i < lms.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = lms[j]!;
      const b = lms[i]!;
      if (a.l.name.toLowerCase() !== b.l.name.toLowerCase()) continue;
      const name = apart(b.l.name, b.r.name, a.r.name, taken);
      if (name === b.l.name) break;
      fix(`landmark ${b.l.id} in ${b.r.id} had the name of ${a.l.id} ("${a.l.name}"); now "${name}"`);
      // A place to buy there carries the place's name.
      for (const p of spec.properties ?? []) if (p.at === b.l.id && p.name === b.l.name) p.name = name;
      b.l.name = name;
      break;
    }
  }
  const regions = spec.regions;
  for (let i = 0; i < regions.length; i++) {
    const b = regions[i]!;
    const a = regions.slice(0, i).find((x) => x.name.toLowerCase() === b.name.toLowerCase());
    if (!a) continue;
    const name = clip(`Upper ${b.name}`, 40);
    fix(`region ${b.id} had the name of ${a.id} ("${a.name}"); now "${name}"`);
    b.name = name;
  }
  const props = spec.properties ?? [];
  for (let i = 0; i < props.length; i++) {
    const b = props[i]!;
    const a = props.slice(0, i).find((x) => x.name.toLowerCase() === b.name.toLowerCase());
    if (!a) continue;
    const lm = lms.find((x) => x.l.id === b.at)?.l;
    const name = lm && lm.name.toLowerCase() !== a.name.toLowerCase() ? lm.name : clip(`Upper ${b.name}`, 40);
    fix(`property ${b.id} had the name of ${a.id} ("${a.name}"); now "${name}"`);
    b.name = name;
  }
}
