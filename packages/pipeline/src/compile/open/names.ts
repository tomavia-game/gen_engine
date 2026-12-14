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
import { refSites } from "@gen/verify";
import { clip } from "../../util/text";

type Fix = (m: string) => void;

/** The forms a name can take, singular and plural, for comparing ("static grenades" -> static grenade). */
function forms(name: string): Set<string> {
  const n = name.toLowerCase().replace(/^the\s+/, "").replace(/\s+/g, " ").trim();
  const out = new Set([n]);
  if (n.endsWith("es")) out.add(n.slice(0, -2));
  if (n.endsWith("s")) out.add(n.slice(0, -1));
  return out;
}
const alike = (a: string, b: string) => [...forms(a)].some((x) => forms(b).has(x));

/** Point every reference to `from` at `to`, including the tables refSites does not list. */
function repoint(spec: GameSpec, from: string, to: string): void {
  for (const site of refSites(spec)) if (site.kind === "item" && site.value === from) site.set(to);
  const ex = spec.open?.explore;
  if (ex) ex.loot = [...new Set(ex.loot.map((x) => (x === from ? to : x)))];
  if (ex && ex.collectible === from) ex.collectible = to;
  for (const c of spec.creatures ?? []) for (const d of c.drops) if (d.item === from) d.item = to;
  for (const j of spec.jobs ?? []) if (j.item === from) j.item = to;
  for (const n of spec.npcs) n.shop = n.shop.filter((x, i) => n.shop.findIndex((y) => y.item === x.item) === i);
  const merged = new Map<string, number>();
  for (const x of spec.player.items) merged.set(x.item, (merged.get(x.item) ?? 0) + x.n);
  if (merged.size < spec.player.items.length) spec.player.items = [...merged].map(([item, n]) => ({ item, n }));
}

/** Weapon kinds that are thrown rather than loaded: their ammo is a pack, a gun's is rounds. */
const THROWN = /bomb|grenade|throw|lob/;

export function settleItemNames(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  for (let i = 0; i < spec.items.length; i++) {
    for (let j = i + 1; j < spec.items.length; j++) {
      const a = spec.items[i]!;
      const b = spec.items[j]!;
      if (!alike(a.name, b.name)) continue;
      if (a.kind === b.kind && a.ref === b.ref && a.kind !== "currency") {
        // The same thing written twice: the first is kept, the other's references point at it.
        repoint(spec, b.id, a.id);
        if (!a.desc && b.desc) a.desc = b.desc;
        spec.items.splice(j, 1);
        j--;
        fix(`items ${a.id} and ${b.id} ("${a.name}", "${b.name}") are one ${a.kind}; merged into ${a.id}`);
        continue;
      }
      // A weapon's ammo named like the weapon: the ammo gets a name of its own.
      const ammo = a.kind === "ammo" ? a : b.kind === "ammo" ? b : undefined;
      const gun = ammo === a ? b : a;
      if (!ammo || gun.kind !== "weapon") continue;
      const w = spec.weapons.find((x) => x.id === gun.ref);
      if (!w || (ammo.ref !== w.id && w.ammo !== ammo.id)) continue;
      const name = clip(`${gun.name.replace(/s$/, "")} ${THROWN.test(`${w.kind} ${gun.name}`.toLowerCase()) ? "Pack" : "Rounds"}`, 40);
      if (spec.items.some((x) => x.name === name)) continue;
      fix(`item ${ammo.id}: the ammo of ${w.id} was called "${ammo.name}" like the weapon "${gun.name}"; now "${name}"`);
      ammo.name = name;
    }
  }
}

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
