/**
 * The asset table of a shipped bundle: for every slot the game needs (the pipeline's own
 * list, `allNeeds` in packages/pipeline/src/assets/offline.ts), what it got, and flags for
 * what a person would notice:
 *
 * - `missing`: the game needs the slot and the bundle has no asset for it (the renderer
 *   draws a placeholder or a procedural shape).
 * - `generated`: a picture made for this game (slot.url), not a library asset.
 * - `kind`: the asset is of another kind than the slot asks for (a boss drawn with an
 *   enemy sprite, an NPC with an enemy).
 * - `poor match`: the library asset shares almost nothing with the slot's look tags (the
 *   pipeline's own text score, below POOR_TEXT_SCORE), so it likely looks unlike what the
 *   game describes (a 1930s policeman drawn as a kobold miner).
 * - `figure`: a cast slot (hero, NPC, boss) whose asset is another species or sex than its
 *   look tags say (`fitsFigure`).
 * - `shared`: two cast or enemy slots drawn with the same asset (and the same hue), so two
 *   named characters look alike.
 * - `not in manifest`: the asset id is in neither the bundle nor the library manifest.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Asset, AssetManifest, GameSpec, ResolvedAssets } from "../../../packages/spec/src/index.ts";
import { allNeeds, rank, POOR_TEXT_SCORE } from "../../../packages/pipeline/src/assets/offline.ts";
import { figureOf, fitsFigure, isCastSlot } from "../../../packages/pipeline/src/assets/figure.ts";
import type { SlotNeed } from "../../../packages/pipeline/src/assets/slots.ts";

export interface AssetRow {
  slot: string;
  /** What the slot is for: the entity's name or the world slot. */
  what: string;
  needKind: string;
  asset: string;
  assetName: string;
  assetKind: string;
  source: "library" | "generated" | "none";
  hue?: number;
  alts: number;
  /** The pipeline's text relevance of the asset to the slot's look tags (library assets). */
  textScore?: number;
  /** The library asset with the best text relevance for the slot, and its score. */
  best?: { id: string; text: number };
  flags: string[];
}

export interface AssetTable {
  rows: AssetRow[];
  /** Slots in the bundle the need list does not name (extra, older or renamed). */
  extra: string[];
  counts: { slots: number; generated: number; missing: number; flagged: number };
  worldError?: string;
}

function loadManifest(root: string): AssetManifest {
  const file = join(root, "library", "manifest.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as AssetManifest) : { version: 1, style: "", generatedAt: "", assets: [] };
}

function whatOf(spec: GameSpec, key: string): string {
  const [head, id = ""] = key.split(":");
  const find = <T extends { id: string; name?: string }>(xs: T[] | undefined) => xs?.find((x) => x.id === id)?.name ?? id;
  switch (head) {
    case "player": return spec.player.name;
    case "portrait": return `portrait of ${id === "player" ? spec.player.name : find(spec.npcs)}`;
    case "enemy": return find(spec.enemies);
    case "boss": return find(spec.bosses);
    case "npc": return find(spec.npcs);
    case "item": return find(spec.items);
    case "weapon": return find(spec.weapons);
    case "vehicle": return find(spec.vehicles);
    case "ped": return id;
    case "creature": return find(spec.creatures);
    case "block": return find(spec.blocks);
    default: return key;
  }
}

export function assetTable(spec: GameSpec, assets: ResolvedAssets, repoRoot: string): AssetTable {
  const manifest = loadManifest(repoRoot);
  const lib = new Map(manifest.assets.map((a) => [a.id, a]));
  const { needs, worldError } = allNeeds(spec);
  const rows: AssetRow[] = [];
  const keyOfAsset = (s: ResolvedAssets["slots"][string]) => `${s.asset}|${s.hue ?? 0}|${s.tint ?? ""}`;
  for (const need of needs as SlotNeed[]) {
    const got = assets.slots[need.key];
    const a: Asset | undefined = got ? assets.assets[got.asset] ?? lib.get(got.asset) : undefined;
    const flags: string[] = [];
    const source: AssetRow["source"] = !got || !got.asset ? "none" : got.url ? "generated" : "library";
    if (source === "none") flags.push(need.sameAs ? "missing (drawn from " + need.sameAs + ")" : "missing");
    if (got?.asset && !a && !got.url) flags.push("not in manifest");
    if (a && a.kind !== need.kind && !(need.kind === "character" && a.kind === "portrait")) flags.push(`kind: ${a.kind} asset for a ${need.kind} slot`);
    let textScore: number | undefined;
    let best: { id: string; text: number } | undefined;
    // Engine slots (`vehicle:_wreck_car`) are fixed looks, not matches to the game's tags.
    const engineSlot = /^[a-z]+:_/.test(need.key);
    if (a && source === "library" && !engineSlot && !need.world && !need.sameAs && need.kind !== "projectile" && a.kind === need.kind) {
      // The pipeline's own text relevance, over the same pool it chose from (its scores are relative to the pool).
      const pool = lib.has(a.id) ? manifest : { ...manifest, assets: [...manifest.assets, a] };
      const ranked = rank(pool, { ...need, steps: undefined } as SlotNeed, 100_000);
      const mine = ranked.find((c) => c.asset.id === a.id);
      textScore = Math.round((mine?.text ?? 0) * 10) / 10;
      const top = [...ranked].sort((x, y) => y.text - x.text)[0];
      if (top) best = { id: top.asset.id, text: Math.round(top.text * 10) / 10 };
      if (textScore < POOR_TEXT_SCORE) flags.push(best && best.text >= POOR_TEXT_SCORE && best.id !== a.id ? `poor match (library has ${best.id} at ${best.text})` : "poor match (nothing in the library fits better)");
    }
    if (a && source === "library" && isCastSlot(need.key) && !fitsFigure(a, figureOf(need.text))) flags.push("figure: not the species or sex the look tags say");
    rows.push({
      slot: need.key, what: whatOf(spec, need.key), needKind: need.kind, asset: got?.asset ?? "", assetName: a?.name ?? (got?.url ? "(generated)" : ""), assetKind: a?.kind ?? "",
      source, ...(got?.hue ? { hue: got.hue } : {}), alts: got?.alts?.length ?? 0, ...(textScore !== undefined ? { textScore } : {}), ...(best ? { best } : {}), flags,
    });
  }
  // Two named characters, bosses or enemies drawn alike.
  const groups = new Map<string, AssetRow[]>();
  for (const r of rows) {
    if (r.source === "none" || r.slot.startsWith("portrait:")) continue;
    if (!(isCastSlot(r.slot) || r.slot.startsWith("enemy:") || r.slot.startsWith("ped:"))) continue;
    const k = keyOfAsset(assets.slots[r.slot]!);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    // Pedestrians share looks with each other by design; a ped sharing with a named character is worth a note.
    if (g.every((r) => r.slot.startsWith("ped:"))) continue;
    for (const r of g) r.flags.push(`shared with ${g.filter((x) => x !== r).map((x) => x.slot).join(", ")}`);
  }
  const needKeys = new Set(needs.map((n) => n.key));
  const extra = Object.keys(assets.slots).filter((k) => !needKeys.has(k));
  return {
    rows, extra,
    counts: { slots: rows.length, generated: rows.filter((r) => r.source === "generated").length, missing: rows.filter((r) => r.source === "none").length, flagged: rows.filter((r) => r.flags.length).length },
    ...(worldError ? { worldError } : {}),
  };
}
