/**
 * X1 exploration: secrets (docs/FLESHOUT.md). Stashes (containers in buildings and
 * hidden caches outside) and notes are searched with interact; collectibles are taken
 * by walking into them. Each is found once (saved in g.d.ow.explore.found): a stash
 * gives its item or money (EXPLORE.stashMoney of the first mission reward), a note is
 * read (its text shows like a sign, `ref` sets a flag), a collectible counts toward the
 * HUD total. Finding one emits `secret` and fires the `discovered` trigger with ref
 * "secret".
 */
import { ECONOMY, EXPLORE, type Secret } from "@gen/spec";
import type { Game } from "../../game";
import { giveItem } from "../../logic/items";
import { cache, ed, type ExploreData } from "./data";

/** Secrets of the current area not found yet, at the player's level, within `r` (nearest first). */
export function secretsNear(g: Game, r: number, d: ExploreData = ed(g)): Secret[] {
  const list = cache(g).secrets.get(g.area.id);
  if (!list) return [];
  const p = g.player;
  const out: { s: Secret; dd: number }[] = [];
  for (const s of list) {
    if (s.level !== d.level || d.found.includes(s.id)) continue;
    const dd = (s.x - p.x) * (s.x - p.x) + (s.y - p.y) * (s.y - p.y);
    if (dd <= r * r) out.push({ s, dd });
  }
  return out.sort((a, b) => a.dd - b.dd || (a.s.id < b.s.id ? -1 : 1)).map((x) => x.s);
}

/** The stash or note interact would search now. */
export function searchable(g: Game, d: ExploreData = ed(g)): Secret | null {
  return secretsNear(g, EXPLORE.useRange, d).find((s) => s.kind !== "collectible") ?? null;
}

/** Collectibles the player walks into are taken. */
export function grabCollectibles(g: Game, d: ExploreData): void {
  for (const s of secretsNear(g, EXPLORE.grab, d)) if (s.kind === "collectible") find(g, d, s);
}

/** Take what a secret holds and mark it found. */
export function find(g: Game, d: ExploreData, s: Secret): void {
  if (d.found.includes(s.id)) return;
  d.found.push(s.id);
  const c = cache(g);
  const item = s.item ? g.spec.items.find((i) => i.id === s.item) : undefined;
  if (item) giveItem(g, item.id, 1, { x: s.x, y: s.y });
  else if (s.kind === "stash") {
    const cur = g.spec.progression.currency;
    const amount = Math.max(1, Math.round((ECONOMY.reward[1] ?? 50) * EXPLORE.stashMoney));
    if (cur && g.spec.items.some((i) => i.id === cur)) giveItem(g, cur, amount, { x: s.x, y: s.y });
    else g.emit({ t: "toast", text: "Nothing useful in here." });
  }
  const found = s.kind === "collectible" ? d.found.filter((id) => c.byId.get(id)?.kind === "collectible").length : d.found.filter((id) => c.byId.get(id)?.kind === "stash").length;
  const total = s.kind === "collectible" ? c.collectibles : s.kind === "stash" ? c.stashes : 0;
  g.emit({ t: "secret", kind: s.kind, found, total, x: s.x, y: s.y });
  if (s.kind === "collectible" && item) g.emit({ t: "toast", text: `${item.name}: ${found} of ${total} found` });
  g.d.state.stats.secretsFound++;
  g.signal("discovered", `${s.id}|secret`, 0);
}
