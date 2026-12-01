/**
 * The asset stage.
 *
 * - World slots (terrain, caps, props, backdrops, landmarks, generic object
 *   looks) resolve by biome and role with several alternates. No model call.
 * - Entity slots are shortlisted locally; then the small model picks the best
 *   candidate for every slot in one call and chooses a hue rotation.
 * - Custom sprites are generated last, only where the library match is poor,
 *   for the hero, then bosses, then signature enemies, within the image cap.
 * - The title card is generated separately, starting right after the brief.
 *
 * Started early from the preview spec (after the skeleton) so generation
 * overlaps the fill stages; finish() resolves the final spec, reusing work.
 */
import type { Asset, AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { processSprite, searchLibrary, type LibraryHit } from "../adapters/assets";
import { assetMatchSchema, type AssetMatchOut, type BriefOut } from "../authoring/schemas";
import { ASSET_MATCH_SYSTEM } from "../prompts/stages";
import { clamp, slug } from "../util/text";
import { timed, type Run } from "../stages/context";
import { entitySlots, worldSlotNeeds, type SlotNeed } from "./slots";

export const STYLE_BIBLE =
  "Hand-painted storybook 2D game art: soft gouache and watercolor texture, clean readable silhouette, thin dark warm-brown ink outline of even weight, gentle three-tone shading with light from the upper left, rich slightly muted colors. No text, no watermark, no ground shadow, no scenery.";

/** Below this the library match is "poor" when the model gave no rating. */
const POOR_SCORE = 0.34;
const EMPTY_MANIFEST: AssetManifest = { version: 1, style: "", generatedAt: "", assets: [] };

type Slot = ResolvedAssets["slots"][string];

interface Pick {
  slot: Slot;
  fit: "good" | "ok" | "poor" | "none";
}

export class AssetJob {
  private manifest: AssetManifest = EMPTY_MANIFEST;
  private manifestLoaded?: Promise<void>;
  private picks = new Map<string, Pick>();
  private candidates = new Map<string, LibraryHit[]>();
  private generated = new Map<string, { slot: Slot; asset: Asset }>();
  private early?: Promise<void>;
  titleCard?: Promise<string | undefined>;
  imagesUsed = 0;

  constructor(private run: Run) {}

  private maxImages(): number {
    return clamp(Number(this.run.host.env.MAX_IMAGES_PER_GAME ?? 4) || 0, 0, 12);
  }
  private maxUsd(): number {
    return Number(this.run.host.env.MAX_USD_PER_GAME ?? 1.5) || 1.5;
  }
  /** One more image fits the count cap, the spend cap and the image switch. */
  private canGenerate(): boolean {
    if (this.run.host.env.PIPELINE_NO_IMAGES === "1") return false;
    return this.imagesUsed < this.maxImages() && this.run.meter.usd + 0.06 <= this.maxUsd();
  }

  loadLibrary(): Promise<void> {
    return (this.manifestLoaded ??= this.run.host.loadLibrary().then(
      (m) => void (this.manifest = m?.assets ? m : EMPTY_MANIFEST),
      (err) => void this.run.log(`[assets] library failed to load: ${String((err as Error).message).slice(0, 120)}`),
    ));
  }

  /** Title card: 1536x1024, no text, composed from the brief. Resolves to its URL. */
  startTitleCard(brief: BriefOut): void {
    if (!this.canGenerate()) {
      this.titleCard = Promise.resolve(undefined);
      return;
    }
    this.imagesUsed++;
    const prompt = [
      `Title card illustration for a 2D video game, wide cinematic composition. ${brief.titleCard || `${brief.fantasy} Set in ${brief.regions?.[brief.regions.length - 1]?.name ?? "its world"}: ${brief.regions?.[brief.regions.length - 1]?.purpose ?? ""} ${brief.twist}`}`,
      `The hero: ${brief.player?.lookTags ?? ""}.`,
      `Mood: ${brief.tone}.`,
      "Hand-painted storybook style: soft gouache and watercolor texture, thin warm-brown ink linework, gentle light from the upper left, rich slightly muted colors, strong focal point, clear negative space in the upper third.",
      "Absolutely no text, letters, logos, signatures or watermarks anywhere in the image.",
    ].join(" ");
    this.titleCard = timed(this.run, "titlecard", async () => {
      try {
        const img = await this.run.models.image({ label: "titlecard", prompt, size: "1536x1024", quality: "medium", transparent: false, format: "jpeg", compression: 85, timeoutMs: this.run.deadline.callTimeout(90_000, 15_000) });
        const url = await this.run.host.putAsset(this.run.gameId, "titlecard.jpg", img.bytes, "image/jpeg");
        this.generated.set("titlecard", { slot: { asset: "gen:titlecard", url }, asset: titleAsset(url) });
        await this.run.progress("assets", "running", 50, { reveal: { titleCardUrl: url } });
        return url;
      } catch (err) {
        this.run.log(`[titlecard] failed: ${String((err as Error).message).slice(0, 200)}`);
        this.run.notes.push("title card generation failed");
        return undefined;
      }
    });
  }

  /** Match entity slots and generate the priority sprites from the preview spec, in the background. */
  startEarly(preview: GameSpec): void {
    this.early = (async () => {
      await this.loadLibrary();
      await this.matchEntities(preview);
      await this.generateSprites(preview);
    })().catch((err) => this.run.log(`[assets] early pass failed: ${String((err as Error).message).slice(0, 200)}`));
  }

  private async matchEntities(spec: GameSpec): Promise<void> {
    const needs = entitySlots(spec).filter((n) => !n.world && !this.picks.has(n.key));
    for (const n of needs) {
      let hits = searchLibrary(this.manifest, { text: n.text, kinds: [n.kind], biome: n.biome }, 5);
      if (!hits.length && n.biome) hits = searchLibrary(this.manifest, { text: n.text, kinds: [n.kind] }, 5);
      this.candidates.set(n.key, hits);
    }
    const withCands = needs.filter((n) => (this.candidates.get(n.key) ?? []).length);
    let modelPicks: AssetMatchOut["picks"] = [];
    if (withCands.length && this.run.deadline.has(30_000)) {
      try {
        const palettes = [...new Set(spec.regions.map((r) => r.palette))].join(", ");
        const user = [
          `Game: ${spec.meta.title} (${spec.meta.tone}). Region palettes: ${palettes}.`,
          "Slots and candidates (id | name | description | dominant hue | search score):",
          ...withCands.map((n) => [`## ${n.key}: ${n.text}`, ...this.candidates.get(n.key)!.map((h) => `- ${h.asset.id} | ${h.asset.name} | ${h.asset.desc} | hue ${h.asset.hue} | ${h.score.toFixed(2)}`)].join("\n")),
        ].join("\n");
        const out = await timed(this.run, "asset_match", () =>
          this.run.models.json<AssetMatchOut>({
            role: "small", label: "asset_match", system: ASSET_MATCH_SYSTEM, user, schema: assetMatchSchema().json, schemaName: "asset_match",
            effort: "low", maxTokens: 6000, timeoutMs: this.run.deadline.callTimeout(30_000),
          }),
        );
        modelPicks = out.picks ?? [];
      } catch (err) {
        this.run.log(`[asset_match] failed, using top search hits: ${String((err as Error).message).slice(0, 160)}`);
      }
    }
    for (const n of needs) {
      const hits = this.candidates.get(n.key) ?? [];
      const mp = modelPicks.find((p) => p.slot === n.key);
      const chosen = (mp && hits.find((h) => h.asset.id === mp.asset)) || (mp && mp.asset === "" ? undefined : hits[0]);
      if (!chosen) {
        this.picks.set(n.key, { slot: { asset: "" }, fit: "none" });
        continue;
      }
      const fit = mp && mp.asset ? (mp.fit as Pick["fit"]) : chosen.score >= POOR_SCORE ? "ok" : "poor";
      const hue = mp ? clamp(Math.round(mp.hue || 0), -180, 180) : 0;
      this.picks.set(n.key, { slot: { asset: chosen.asset.id, alts: hits.filter((h) => h !== chosen).slice(0, 3).map((h) => h.asset.id), ...(hue ? { hue } : {}) }, fit });
    }
  }

  private async generateSprites(spec: GameSpec): Promise<void> {
    if (!this.run.deadline.has(60_000)) {
      this.run.notes.push("custom sprites skipped: behind schedule");
      return;
    }
    const needs = entitySlots(spec)
      .filter((n) => n.genPriority > 0 && !this.generated.has(n.key))
      .filter((n) => {
        const p = this.picks.get(n.key);
        return !p || p.fit === "poor" || p.fit === "none";
      })
      .sort((a, b) => b.genPriority - a.genPriority);
    const batch: SlotNeed[] = [];
    for (const n of needs) {
      if (!this.canGenerate()) break;
      this.imagesUsed++;
      batch.push(n);
    }
    await Promise.all(batch.map((n) => this.generateOne(n, spec)));
  }

  private async generateOne(n: SlotNeed, spec: GameSpec): Promise<void> {
    const view = spec.meta.view === "side" ? "seen from the side, facing right, full body" : "three-quarter top-down view, full body, facing the viewer slightly right";
    const prompt = `${STYLE_BIBLE} A single game sprite on a fully transparent background, ${view}, centred with a little padding, nothing cropped: ${n.text}.${n.kind === "boss" ? " Large, imposing, readable from far away." : ""}`;
    try {
      const img = await timed(this.run, "sprites", () =>
        this.run.models.image({ label: `sprite:${n.key}`, fast: n.kind === "enemy", prompt, size: "1024x1024", quality: "medium", transparent: true, format: "png", timeoutMs: this.run.deadline.callTimeout(70_000, 20_000) }),
      );
      const id = `gen:${n.key}`;
      const processed = await processSprite(img.bytes, { kind: n.kind, id, name: n.text.slice(0, 60), tags: n.text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 12) });
      const ext = processed.file[0] === 0x89 ? "png" : "webp";
      const url = await this.run.host.putAsset(this.run.gameId, `${slug(n.key)}.${ext}`, processed.file, ext === "png" ? "image/png" : "image/webp");
      const asset = { ...processed.asset, id, file: url };
      this.generated.set(n.key, { slot: { asset: id, url }, asset });
    } catch (err) {
      this.run.log(`[sprite ${n.key}] failed: ${String((err as Error).message).slice(0, 200)}`);
    }
  }

  /** Resolve every slot of the final spec. Waits for the early pass and the title card. */
  async finish(spec: GameSpec): Promise<{ resolved: ResolvedAssets; spec: GameSpec; worldSource: string }> {
    await this.loadLibrary();
    await this.early;
    await this.matchEntities(spec); // only slots new since the preview
    const titleUrl = await this.titleCard;
    const slots: ResolvedAssets["slots"] = {};
    const used = new Map<string, Asset>();
    const byId = new Map(this.manifest.assets.map((a) => [a.id, a]));
    const note = (s: Slot) => {
      for (const id of [s.asset, ...(s.alts ?? [])]) {
        const a = byId.get(id);
        if (a) used.set(id, a);
      }
    };
    for (const n of entitySlots(spec)) {
      const g = this.generated.get(n.key);
      if (g) {
        slots[n.key] = g.slot;
        used.set(g.asset.id, g.asset);
        continue;
      }
      const p = this.picks.get(n.key);
      if (p?.slot.asset) {
        slots[n.key] = p.slot;
        note(p.slot);
      } else if (n.world) {
        const s = resolveWorld(this.manifest, n);
        if (s) (slots[n.key] = s), note(s);
      }
    }
    const world = worldSlotNeeds(spec);
    for (const n of world.needs) {
      const s = resolveWorld(this.manifest, n);
      if (s) (slots[n.key] = s), note(s);
    }
    const tc = this.generated.get("titlecard");
    if (tc && titleUrl) {
      slots.titlecard = tc.slot;
      used.set(tc.asset.id, tc.asset);
    }
    const resolved: ResolvedAssets = { base: this.run.host.cdnBase, slots, assets: Object.fromEntries(used) };
    return { resolved, spec: applyToSpec(spec, resolved), worldSource: world.source };
  }

  /** Visual-check fix: use the next alternate for a slot. */
  static rematch(resolved: ResolvedAssets, key: string): boolean {
    const s = resolved.slots[key];
    if (!s?.alts?.length) return false;
    const [next, ...rest] = s.alts;
    resolved.slots[key] = { ...s, asset: next!, alts: [...rest, s.asset] };
    return true;
  }
}

function resolveWorld(manifest: AssetManifest, n: SlotNeed): Slot | undefined {
  let hits = searchLibrary(manifest, { text: n.text, kinds: [n.kind], biome: n.biome, role: n.role }, 6);
  if (!hits.length && n.role) hits = searchLibrary(manifest, { text: n.text, kinds: [n.kind], biome: n.biome }, 6);
  if (!hits.length) return undefined;
  return { asset: hits[0]!.asset.id, alts: hits.slice(1).map((h) => h.asset.id) };
}

function titleAsset(url: string): Asset {
  return {
    id: "gen:titlecard", kind: "titlecard", name: "Title card", tags: ["titlecard"], desc: "Generated title card", biomes: [], file: url,
    w: 1536, h: 1024, frames: { idle: [{ x: 0, y: 0, w: 1536, h: 1024, px: 768, py: 512 }] }, tiles: 0, facing: "none", hue: 0, hueShare: 0,
    colors: [], roles: [], source: { model: "generated", sheet: "", batch: "" },
  };
}

/** Write resolved asset ids and hue shifts into the spec's look refs, and the title card into look. */
export function applyToSpec(spec: GameSpec, r: ResolvedAssets): GameSpec {
  const s: GameSpec = JSON.parse(JSON.stringify(spec));
  const set = (look: { asset?: string; hue?: number } | undefined, key: string) => {
    const slot = r.slots[key];
    if (!look || !slot?.asset) return;
    look.asset = slot.asset;
    if (slot.hue) look.hue = slot.hue;
  };
  set(s.player.look, "player");
  s.enemies.forEach((e) => set(e.look, `enemy:${e.id}`));
  s.bosses.forEach((b) => set(b.look, `boss:${b.id}`));
  s.npcs.forEach((n) => set(n.look, `npc:${n.id}`));
  s.items.forEach((i) => set(i.look, `item:${i.id}`));
  s.weapons.forEach((w) => set(w.look, `weapon:${w.id}`));
  s.objects.forEach((o) => set(o.look, `object:${o.id}`));
  if (r.slots.titlecard?.asset) s.look.titleCard = r.slots.titlecard.asset;
  return s;
}
