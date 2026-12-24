import { THROWN_WEAPON_KINDS, type ArsenalView, type GameSpec } from "@gen/spec";

const THROWN: ReadonlySet<string> = new Set(THROWN_WEAPON_KINDS);

export type AmmoLine =
  | { kind: "rounds"; mag: number; magMax: number; reserve: number }
  | { kind: "left"; n: number; text: string }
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

export function ammoWords(line: AmmoLine): string {
  if (!line) return "";
  if (line.kind === "left") return line.text;
  return line.mag >= 0 ? `${line.mag} loaded, ${line.reserve} spare` : `${line.reserve} spare rounds`;
}
