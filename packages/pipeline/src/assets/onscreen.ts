import type { GameSpec } from "@gen/spec";
import { openTables } from "@gen/spec";

export const SPEND_FLOOR = 20;

export type NeedsArt = "wrong_kind" | "poor" | "none";

const REF_KEYS = new Set(["item", "ref", "food", "gives", "to", "giver"]);

function countRefs(spec: GameSpec): Map<string, number> {
  const out = new Map<string, number>();
  const walk = (v: unknown, key: string) => {
    if (typeof v === "string") {
      if (v && REF_KEYS.has(key)) out.set(v, (out.get(v) ?? 0) + 1);
    } else if (Array.isArray(v)) for (const x of v) walk(x, key);
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(spec, "");
  return out;
}

const SECRET_KINDS = ["collectible", "currency", "heal", "upgrade", "consumable"] as const;

export function placedEnemies(spec: GameSpec, from: Iterable<string>): Set<string> {
  const byId = new Map(spec.enemies.map((e) => [e.id, e]));
  const out = new Set<string>();
  const todo = [...from];
  while (todo.length) {
    const e = byId.get(todo.pop()!);
    if (!e || out.has(e.id)) continue;
    out.add(e.id);
    if (e.minion) todo.push(e.minion);
  }
  return out;
}

function namedOutside(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (typeof v === "string") out.add(v);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk({ ...spec, enemies: null, brief: null, text: null });
  return out;
}

function settled(spec: GameSpec, placed: ReadonlySet<string>): GameSpec {
  const secretKind = SECRET_KINDS.find((k) => spec.items.some((i) => i.kind === k));
  const kindOf = new Map(spec.items.map((i) => [i.id, i.kind]));
  const gives = (b: GameSpec["regions"][number]["beats"][number]) => spec.open || b.beat !== "secret" || kindOf.get(b.ref) === secretKind;
  return { ...spec, enemies: spec.enemies.filter((e) => placed.has(e.id)), regions: spec.regions.map((r) => ({ ...r, beats: r.beats.filter(gives) })) };
}

const memo = new WeakMap<GameSpec, Map<string, number>>();

function scores(spec: GameSpec): Map<string, number> {
  const hit = memo.get(spec);
  if (hit) return hit;
  const m = new Map<string, number>();
  const placed = placedEnemies(spec, namedOutside(spec));
  const refs = countRefs(settled(spec, placed));
  m.set("player", 100);
  const finalBoss = spec.win.kind === "boss" ? spec.win.ref : spec.regions.map((r) => r.boss).filter(Boolean).pop();
  for (const b of spec.bosses) m.set(`boss:${b.id}`, b.id === finalBoss ? 90 : 70);
  const appearances = new Map<string, number>();
  for (const r of spec.regions) for (const e of r.enemies) appearances.set(e.enemy, (appearances.get(e.enemy) ?? 0) + e.weight);
  const ranked = [...spec.enemies].sort((a, b) => (appearances.get(b.id) ?? 0) + b.toughness - ((appearances.get(a.id) ?? 0) + a.toughness));
  spec.enemies.forEach((e) => m.set(`enemy:${e.id}`, placed.has(e.id) ? Math.max(30, 60 - 5 * ranked.indexOf(e)) : 0));
  const held = [spec.player.primary, spec.player.secondary, spec.player.special];
  for (const w of spec.weapons) {
    const by = held.indexOf(w.id);
    m.set(`weapon:${w.id}`, by === 0 ? 85 : by > 0 ? 75 : Math.min(70, 10 + 10 * (refs.get(w.id) ?? 0)));
  }
  const start = new Set(spec.player.items.map((i) => i.item));
  for (const i of spec.items) {
    m.set(`item:${i.id}`, i.id === spec.progression.currency ? 80 : start.has(i.id) ? 75 : Math.min(70, 10 + 10 * (refs.get(i.id) ?? 0)));
  }
  const givers = new Set(spec.quests.map((q) => q.mission?.giver).filter((x): x is string => !!x));
  const starts = new Set(spec.dialogues.filter((d) => d.nodes.some((n) => JSON.stringify(n).includes('"start_quest"'))).map((d) => d.id));
  for (const n of spec.npcs) m.set(`npc:${n.id}`, givers.has(n.id) || starts.has(n.dialogue) ? 55 : n.shop.length ? 50 : 40);
  const { vehicles, peds } = openTables(spec);
  for (const v of vehicles) m.set(`vehicle:${v.id}`, spec.open?.startVehicle === v.id ? 95 : 35);
  for (const p of peds) m.set(`ped:${p.id}`, 30);
  for (const c of spec.creatures ?? []) m.set(`creature:${c.id}`, 20 + 5 * c.abundance);
  memo.set(spec, m);
  return m;
}

export function onScreen(spec: GameSpec, key: string): number {
  const s = scores(spec).get(key);
  if (s !== undefined) return s;
  return key.startsWith("proj:") ? 5 : 0;
}

export interface RuleNeed {
  key: string;
  kind: string;
  world: boolean;
  sameAs?: string;
}

export function ineligibleKind(n: RuleNeed): string | undefined {
  const head = n.key.split(":")[0];
  if (n.sameAs || head === "portrait") return "follows another slot's art";
  if (n.world || n.kind === "texture" || n.kind === "cap" || n.kind === "backdrop") return "a world piece (tile, backdrop or prop) drawn from the biome's set: never generated";
  if (n.kind === "vehicle" || head === "vehicle") return "a vehicle needs a sheet of five directional views and a top view, which one image cannot give";
  if (n.kind === "projectile" || head === "proj") return "a projectile is drawn small and turned to its flight from the element set: never generated";
  return undefined;
}

export function ineligible(spec: GameSpec, n: RuleNeed): string | undefined {
  const kind = ineligibleKind(n);
  if (kind) return kind;
  const s = onScreen(spec, n.key);
  if (s < SPEND_FLOOR) return `seen too little in play to spend an image on (nothing in the game places, gives, sells or asks for it)`;
  return undefined;
}

export interface SpendRow {
  key: string;
  how: NeedsArt;
  score: number;
}

const top = (k: string) => k === "player" || k.startsWith("boss:");
const CLASS_RANK: Record<NeedsArt, number> = { wrong_kind: 0, poor: 1, none: 2 };
const TOP_RANK: Record<NeedsArt, number> = { wrong_kind: 0, none: 0, poor: 1 };

export function spendOrder(a: SpendRow, b: SpendRow): number {
  const ta = top(a.key), tb = top(b.key);
  if (ta !== tb) return ta ? -1 : 1;
  if (ta) return b.score - a.score || TOP_RANK[a.how] - TOP_RANK[b.how] || a.key.localeCompare(b.key);
  return CLASS_RANK[a.how] - CLASS_RANK[b.how] || b.score - a.score || a.key.localeCompare(b.key);
}
