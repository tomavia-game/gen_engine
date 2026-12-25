import type { GameSpec, Issue, ResolvedAssets } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { onScreen, placedEnemies, SPEND_FLOOR } from "./onscreen";
import { slotName } from "../visuals/names";

export const SPRITE_UNSEEN = "visual.sprite_unseen";

interface Given {
  actions: Map<string, Set<string>>;
  spawned: Set<string>;
  held: Set<string>;
}

function givenBy(spec: GameSpec): Given | undefined {
  const g: Given = { actions: new Map(), spawned: new Set(), held: new Set() };
  try {
    for (const a of Object.values(buildWorld(spec, spec.meta.seed).areas)) for (const s of a.spawns) {
      g.spawned.add(s.ref);
      if (s.props?.item) g.held.add(s.props.item);
    }
  } catch {
    return undefined;
  }
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== "object") return;
    const { do: act, ref } = v as { do?: unknown; ref?: unknown };
    if (typeof act === "string" && typeof ref === "string" && ref) g.actions.set(act, (g.actions.get(act) ?? new Set()).add(ref));
    Object.values(v).forEach(walk);
  };
  walk(spec);
  return g;
}

function regionalSeen(spec: GameSpec, g: Given): (key: string) => boolean {
  const by = (act: string, id: string) => !!g.actions.get(act)?.has(id);
  const bosses = spec.bosses.filter((b) => g.spawned.has(b.id) || [...g.actions.values()].some((refs) => refs.has(b.id)));
  const enemies = placedEnemies(spec, [
    ...spec.enemies.filter((e) => g.spawned.has(e.id) || by("spawn_enemy", e.id)).map((e) => e.id),
    ...bosses.flatMap((b) => b.phases.flatMap((p) => p.attacks.map((a) => a.minion))),
  ]);
  const items = new Set([
    ...g.spawned, ...g.held,
    ...(g.actions.get("give_item") ?? []), ...(g.actions.get("spawn_item") ?? []),
    ...spec.player.items.map((i) => i.item),
    ...spec.npcs.flatMap((n) => n.shop.map((x) => x.item)),
    ...[...spec.enemies.filter((e) => enemies.has(e.id)), ...bosses].flatMap((e) => e.drops.map((d) => d.item)),
    spec.progression.currency,
  ]);
  const weapons = new Set([
    spec.player.primary, spec.player.secondary, spec.player.special,
    ...spec.items.filter((i) => i.kind === "weapon" && items.has(i.id)).map((i) => i.ref),
    ...[...g.actions.values()].flatMap((refs) => [...refs]),
  ]);
  return (key) => {
    const [head, id = ""] = key.split(":");
    if (head === "enemy") return enemies.has(id);
    if (head === "boss") return bosses.some((b) => b.id === id);
    if (head === "item") return items.has(id);
    if (head === "weapon") return weapons.has(id);
    if (head === "npc") return spec.npcs.some((n) => n.id === id);
    return true;
  };
}

export function unseenSprites(spec: GameSpec, made: Iterable<string>): string[] {
  const keys = [...new Set(made)].filter((k) => /^(enemy|boss|item|weapon|npc|ped|creature):/.test(k));
  if (!keys.length) return [];
  const given = spec.open ? undefined : givenBy(spec);
  const seen = given ? regionalSeen(spec, given) : (k: string) => onScreen(spec, k) >= SPEND_FLOOR;
  return keys.filter((k) => !seen(k));
}

export const madeSlots = (resolved: Pick<ResolvedAssets, "slots">): string[] =>
  Object.entries(resolved.slots).filter(([k, s]) => k !== "titlecard" && s.asset === `gen:${k}`).map(([k]) => k);

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function unseenReport(spec: GameSpec, made: Iterable<string>): { issues: Issue[]; changes: string[] } {
  const keys = unseenSprites(spec, made);
  if (!keys.length) return { issues: [], changes: [] };
  const name = (k: string) => slotName(spec, k) ?? k.slice(k.indexOf(":") + 1).replace(/_/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const one = keys.length === 1;
  return {
    issues: keys.map((k) => ({
      code: SPRITE_UNSEEN, severity: "warn" as const, path: `assets.slots.${k}`,
      message: `A picture was made for ${name(k)}, which the finished game does not show.`,
      hint: "Spend images only on what the settled game places (assets/onscreen.ts).",
    })),
    changes: [`${one ? "A picture was" : `${keys.length} pictures were`} made for ${list(keys.map(name))}, but the finished game does not show ${one ? "it" : "them"}.`],
  };
}
