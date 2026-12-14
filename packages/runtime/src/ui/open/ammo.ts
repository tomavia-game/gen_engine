/**
 * What the weapon card and the weapon wheel say about a weapon's ammunition (#157), from
 * the sim's rules in packages/sim/src/open/crime/arsenal.ts:
 *
 *   - a weapon with `ammo` uses that item, one unit a shot or a throw; the inventory holds
 *     every unit (the magazine is a share of it, the reserve the rest).
 *       a gun:        rounds: "7/10 | 24" on the card, "7 loaded · 24 spare" on the wheel;
 *       a throwable:  how many are left to throw: "3 left" (a magazine means nothing there).
 *   - a weapon without `ammo` never runs dry, so nothing is said about ammo at all (a
 *     melee weapon, and a thrown weapon whose spec gives it no ammo item).
 *
 * Pure, so the card and the wheel cannot drift apart and a test can read it.
 */
import { THROWN_WEAPON_KINDS, type ArsenalView, type GameSpec } from "@gen/spec";

/** Weapon kinds that are thrown, one unit each: the sim's own list (arsenal.ts reads the same one). */
const THROWN: ReadonlySet<string> = new Set(THROWN_WEAPON_KINDS);

export type AmmoLine =
  /** A gun. `mag` is -1 when the weapon is not the one in hand (the view holds only that magazine). */
  | { kind: "rounds"; mag: number; magMax: number; reserve: number }
  /** A counted throwable: `n` left in all, and the words for it. */
  | { kind: "left"; n: number; text: string }
  /** Nothing to say: it never runs out. */
  | null;

export function ammoLine(spec: GameSpec, arsenal: ArsenalView, inventory: Record<string, number>, id: string): AmmoLine {
  const w = spec.weapons.find((x) => x.id === id);
  if (!w?.ammo) return null;
  if (THROWN.has(w.kind)) {
    const n = Math.max(0, inventory[w.ammo] ?? 0);
    return { kind: "left", n, text: n > 0 ? `${n} left` : "None left" };
  }
  const inHand = arsenal.weapons[arsenal.current] === id;
  return { kind: "rounds", mag: inHand ? arsenal.mag : -1, magMax: arsenal.magMax, reserve: arsenal.reserve[id] ?? 0 };
}

/** The same in one plain phrase, for labels read aloud and the wheel ("" when there is nothing to say). */
export function ammoWords(line: AmmoLine): string {
  if (!line) return "";
  if (line.kind === "left") return line.text;
  return line.mag >= 0 ? `${line.mag} loaded, ${line.reserve} spare` : `${line.reserve} spare rounds`;
}
