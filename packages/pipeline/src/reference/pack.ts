/**
 * The reference pack: what a new game may reuse, from the cards close enough to it.
 *
 * Built only from `closest` (at or above the threshold); null when no card is. Entries are
 * copied from the cards (vocabulary ids, tiers, asset ids, look tags, sprite URLs) and tagged
 * with the game they came from; nothing else can enter, so no story text can reach a prompt
 * through a pack. Identical entries are kept once (from the closest card) and every list is
 * capped (REFERENCE_TUNING.packCaps), closest card first.
 *
 * Indexes: a region's `mix[].enemy` and `boss` index the PACK's `enemies` and `bosses` (they
 * index the card's in a card); a mix entry whose enemy did not fit the cap is dropped, and a
 * boss that did not is -1. A sprite's manifest id becomes `ref:<gameId>:<n>` so sprites from
 * two games never share an id.
 *
 * Set-ups only from games that passed the human check (design review 1, ruling 20): the
 * combinations (enemies, bosses with their balance multipliers and bot fight, regions, the
 * open-world set-up) come only from cards whose `outcome.human.verdict` is
 * REFERENCE_SETUPS_VERDICT ("ok"). A card without a human report, or with another verdict,
 * still lends art, world slots and sprites.
 */
import { REFERENCE_SETUPS_VERDICT } from "@gen/spec";
import type { PackArt, PackSprite, ReferenceBoss, ReferenceCard, ReferenceEnemy, ReferenceOpen, ReferencePack, ReferenceRegion, ReferenceWorldArt } from "@gen/spec";
import { closest, REFERENCE_TUNING, type ReferenceQuery } from "./similarity";

export { queryOf } from "./query";

/** Stable identity of an entry for de-duplication (key order is the card's, which is fixed). */
const sig = (x: unknown) => JSON.stringify(x);

/** Whether a card may lend its combinations and balance: its game passed the human check at its difficulty. */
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
    // Card index -> pack index, for the regions below.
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
