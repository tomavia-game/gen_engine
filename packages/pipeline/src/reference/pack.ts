import { REFERENCE_SETUPS_VERDICT } from "@gen/spec";
import type { PackArt, PackSprite, ReferenceBoss, ReferenceCard, ReferenceEnemy, ReferenceOpen, ReferencePack, ReferenceRegion, ReferenceWorldArt } from "@gen/spec";
import { closest, REFERENCE_TUNING, type ReferenceQuery } from "./similarity";

export { queryOf } from "./query";

const sig = (x: unknown) => JSON.stringify(x);

export function provenForSetups(card: ReferenceCard): boolean {
  return card.outcome?.human?.verdict === REFERENCE_SETUPS_VERDICT;
}

export function buildPack(query: ReferenceQuery, cards: ReferenceCard[]): ReferencePack | null {
  const hits = closest(query, cards);
  if (!hits.length) return null;
  const caps = REFERENCE_TUNING.packCaps;
  const art: PackArt[] = [];
  const world: (ReferenceWorldArt & { from: string })[] = [];
  const sprites: PackSprite[] = [];
  const enemies: (ReferenceEnemy & { from: string })[] = [];
  const bosses: (ReferenceBoss & { from: string })[] = [];
  const regions: (ReferenceRegion & { from: string })[] = [];
  const seen = { art: new Set<string>(), world: new Set<string>(), sprites: new Set<string>(), enemies: new Map<string, number>(), bosses: new Map<string, number>(), regions: new Set<string>() };

  for (const { card, score } of hits) {
    const from = card.gameId;
    for (const a of card.used.art) {
      const k = sig(a);
      if (art.length >= caps.art || seen.art.has(k)) continue;
      seen.art.add(k);
      art.push({ ...a, from, score });
    }
    for (const w of card.used.world) {
      if (world.length >= caps.world || seen.world.has(w.slot)) continue;
      seen.world.add(w.slot);
      world.push({ ...w, from });
    }
    card.used.sprites.forEach((s, n) => {
      if (sprites.length >= caps.sprites || seen.sprites.has(s.url)) return;
      seen.sprites.add(s.url);
      sprites.push({ ...s, asset: { ...s.asset, id: from ? `ref:${from}:${n}` : `ref:${n}` }, from, score });
    });
    if (!provenForSetups(card)) continue;
    const enemyAt = card.made.enemies.map((e) => {
      const k = sig(e);
      if (seen.enemies.has(k)) return seen.enemies.get(k)!;
      if (enemies.length >= caps.enemies) return -1;
      seen.enemies.set(k, enemies.length);
      enemies.push({ ...e, from });
      return enemies.length - 1;
    });
    const bossAt = card.made.bosses.map((b) => {
      const k = sig(b);
      if (seen.bosses.has(k)) return seen.bosses.get(k)!;
      if (bosses.length >= caps.bosses) return -1;
      seen.bosses.set(k, bosses.length);
      bosses.push({ ...b, from });
      return bosses.length - 1;
    });
    for (const r of card.made.regions) {
      if (regions.length >= caps.regions) break;
      const mapped: ReferenceRegion = {
        ...r,
        mix: r.mix.map((m) => ({ enemy: enemyAt[m.enemy] ?? -1, weight: m.weight })).filter((m) => m.enemy >= 0),
        boss: r.boss >= 0 ? bossAt[r.boss] ?? -1 : -1,
      };
      const k = sig(mapped);
      if (seen.regions.has(k)) continue;
      seen.regions.add(k);
      regions.push({ ...mapped, from });
    }
  }
  const openCard = hits.find((h) => h.card.made.open && provenForSetups(h.card))?.card;
  const open: (ReferenceOpen & { from: string }) | undefined = openCard?.made.open ? { ...openCard.made.open, from: openCard.gameId } : undefined;
  return {
    sources: hits.map(({ card, score }) => ({ gameId: card.gameId, score, kind: card.what.kind, genre: card.what.axes.genre ?? "" })),
    art, world, sprites, enemies, bosses, regions,
    ...(open ? { open } : {}),
  };
}
