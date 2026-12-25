import type { Asset, AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { assetMatchSchema, type AssetMatchOut, type BriefOut } from "../authoring/schemas";
import { ASSET_MATCH_SYSTEM } from "../prompts/stages";
import { clamp, slug } from "../util/text";
import { timed, type Run } from "../stages/context";
import { personScale, type SlotNeed } from "./slots";
import { allNeeds, entityNeeds, judgePick, referencedAssets, resolveNeeds, type Candidate, type OfflinePick } from "./offline";
import { cultureIn, type Culture } from "./culture";
import { itemRank, itemScale } from "./items";
import { figureOf, fitsFigure, isCastSlot, skinHue } from "./figure";
import { fitsKind, kindOf } from "./kind";
import { resolveStateSlots } from "./states";
import { ReferenceUse } from "./reference";
import { spendQueue } from "./spend";
import type { SpriteOutcome } from "../visuals/base";
import { sendImage } from "./imagePrompt";
import { JUDGE_HOLD_USD, judgeSprite, oneBody } from "../visuals/judge";
import { checkBaseSprite } from "../visuals/imageCheck";
import { GENERIC, cardHeroMismatch, lookHead } from "./cardhero";
import { imageHoldUsd, type ImageCallKind } from "../providers/cost";
import { GaveUpImage, mayAskAgain, spriteTimeout } from "./secondTry";

export const STYLE_BIBLE =
  "Hand-painted storybook 2D game art: soft gouache and watercolor texture, clean readable silhouette, thin dark warm-brown ink outline of even weight, gentle three-tone shading with light from the upper left, rich slightly muted colors. No text, no watermark, no ground shadow, no scenery.";

const EMPTY_MANIFEST: AssetManifest = { version: 1, style: "", generatedAt: "", assets: [] };

type Slot = ResolvedAssets["slots"][string];

export type PickFit = "good" | "ok" | "poor" | "wrong_kind" | "none";

interface Pick {
  slot: Slot;
  fit: PickFit;
  candidates: Candidate[];
  kindMismatch?: string;
}

export const offlineFit = (p: OfflinePick): PickFit => (!p.slot.asset ? "none" : p.kindMismatch ? "wrong_kind" : p.poor ? "poor" : "ok");

export const MODEL_MARGIN = 0.6;

export const DEFAULT_MAX_IMAGES = 8;
export const IMAGE_CALLS_AT_ONCE = 4;

export const IMAGE_CALLS = {
  titlecard: { size: "1536x1024", quality: "medium" },
  sprite: { size: "1024x1024", quality: "medium" },
  edit: { size: "1024x1024", quality: "medium", edit: true },
} as const satisfies Record<string, ImageCallKind>;
export type ImageKind = keyof typeof IMAGE_CALLS;

export const imageHold = (kind: ImageKind): number => imageHoldUsd(IMAGE_CALLS[kind]);
export const takeHold = (kind: ImageKind): number => imageHold(kind) + (kind === "sprite" ? JUDGE_HOLD_USD : 0);

export const namesIt = (a: { name: string }, word: string): boolean => {
  const w = word.replace(/s$/, "");
  const head = a.name.toLowerCase().split(/[^a-z]+/).filter(Boolean).pop() ?? "";
  return head === word || head === w || head === `${w}s`;
};

export const needsSprite = (fit: PickFit | undefined): boolean => !fit || fit === "poor" || fit === "wrong_kind" || fit === "none";

export class AssetJob {
  private manifest: AssetManifest = EMPTY_MANIFEST;
  private manifestLoaded?: Promise<void>;
  private picks = new Map<string, Pick>();
  private generated = new Map<string, { slot: Slot; asset: Asset }>();
  private spriteFiles = new Map<string, Uint8Array>();
  private early?: Promise<void>;
  private titleHero?: Asset;
  titleCard?: Promise<string | undefined>;
  imagesUsed = 0;
  private holds = new Map<ImageKind, (() => void)[]>();
  private judgeHolds: (() => void)[] = [];
  private outcomes = new Map<string, SpriteOutcome>();
  readonly reference = new ReferenceUse();

  constructor(private run: Run) {}

  private open = 0;
  private waiting: { go: () => void; giveUp?: () => void }[] = [];
  private async gated<T>(call: () => Promise<T>, giveUp?: () => void): Promise<T> {
    if (this.open >= IMAGE_CALLS_AT_ONCE) await new Promise<void>((go, drop) => this.waiting.push({ go, ...(giveUp ? { giveUp: () => (giveUp(), drop(new GaveUpImage())) } : {}) }));
    else this.open++;
    try {
      return await call();
    } finally {
      const next = this.waiting.shift();
      if (next) next.go();
      else this.open--;
    }
  }

  private maxImages(): number {
    if (this.run.drawn) return 0;
    return clamp(Number(this.run.host.env.MAX_IMAGES_PER_GAME ?? DEFAULT_MAX_IMAGES) || 0, 0, 12);
  }
  private maxUsd(): number {
    return Number(this.run.host.env.MAX_USD_PER_GAME ?? 1.5) || 1.5;
  }
  private canGenerate(kind: ImageKind = "sprite"): boolean {
    if (this.run.host.env.PIPELINE_NO_IMAGES === "1") return false;
    return this.imagesUsed < this.maxImages() && this.run.meter.committed + takeHold(kind) <= this.maxUsd();
  }

  noImageOutcome(kind: ImageKind = "sprite"): SpriteOutcome {
    if (this.run.host.env.PIPELINE_NO_IMAGES === "1") return { outcome: "images_off", why: "images are switched off for this job" };
    if (this.run.drawn) return { outcome: "images_off", why: "this game is drawn by the engine" };
    if (this.imagesUsed >= this.maxImages()) return { outcome: "allowance", why: `the game's image allowance (${this.maxImages()}) went to slots ranked above it` };
    if (this.run.meter.committed + takeHold(kind) > this.maxUsd()) return { outcome: "dollar_cap", why: "the game's spend cap left no room for its image" };
    return { outcome: "not_asked", why: "no image was asked for" };
  }

  private takeSecond(): boolean {
    if (this.takeImage()) return true;
    const last = this.waiting.findLast((w) => w.giveUp);
    if (!last || this.run.meter.committed > this.maxUsd()) return false;
    this.waiting.splice(this.waiting.indexOf(last), 1);
    last.giveUp!();
    return this.takeImage();
  }

  note(key: string, o: SpriteOutcome): void {
    if (this.outcomes.get(key)?.outcome === "generated") return;
    this.outcomes.set(key, o);
  }

  loadLibrary(): Promise<void> {
    return (this.manifestLoaded ??= this.run.host.loadLibrary().then(
      (m) => void (this.manifest = m?.assets ? m : EMPTY_MANIFEST),
      (err) => void this.run.log(`[assets] library failed to load: ${String((err as Error).message).slice(0, 120)}`),
    ));
  }

  startTitleCard(brief: BriefOut): void {
    if (!this.takeImage("titlecard")) {
      this.titleCard = Promise.resolve(undefined);
      return;
    }
    let sent = false;
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      this.settleImage("titlecard");
      if (!sent) this.imagesUsed--;
    };
    this.titleCard = timed(this.run, "titlecard", async () => {
      try {
        await this.loadLibrary();
        const hero = this.titleHeroFor(brief.player?.lookTags ?? "", cultureIn([brief.title, brief.tagline, brief.fantasy, brief.player?.lookTags, ...(brief.regions ?? []).map((r) => r.name)]));
        const prompt = [
          `Title card illustration for a 2D video game, wide cinematic composition. ${brief.titleCard || `${brief.fantasy} Set in ${brief.regions?.[brief.regions.length - 1]?.name ?? "its world"}: ${brief.regions?.[brief.regions.length - 1]?.purpose ?? ""} ${brief.twist}`}`,
          `The hero: ${brief.player?.lookTags ?? ""}.`,
          ...(hero ? [`Draw the hero as this character: ${heroLine(hero)}`] : []),
          `Mood: ${brief.tone}.`,
          "Hand-painted storybook style: soft gouache and watercolor texture, thin warm-brown ink linework, gentle light from the upper left, rich slightly muted colors, strong focal point, clear negative space in the upper third.",
          "Absolutely no text, letters, logos, signatures or watermarks anywhere in the image.",
          "No made-up writing, and no symbols or pictures paired or listed as if they were a lesson, a key or an answer.",
        ].join(" ");
        const req = { label: "titlecard", prompt, ...IMAGE_CALLS.titlecard, transparent: false, format: "jpeg" as const, compression: 85, timeoutMs: this.run.deadline.callTimeout(90_000, 15_000) };
        sent = true;
        const img = await this.gated(() => sendImage(this.run, { ...req, timeoutMs: this.run.deadline.callTimeout(90_000, 15_000) })).finally(settle);
        const url = await this.run.host.putAsset(this.run.gameId, "titlecard.jpg", img.bytes, "image/jpeg");
        this.generated.set("titlecard", { slot: { asset: "gen:titlecard", url }, asset: titleAsset(url) });
        await this.run.progress("assets", "running", 50, { reveal: { titleCardUrl: url } });
        return url;
      } catch (err) {
        this.run.log(`[titlecard] failed: ${String((err as Error).message).slice(0, 200)}`);
        this.run.notes.push("title card generation failed");
        return undefined;
      } finally {
        settle();
      }
    });
  }

  private titleHeroFor(tags: string, culture?: Culture): Asset | undefined {
    if (!tags.trim() || !this.manifest.assets.length) return undefined;
    const need: SlotNeed = { key: "player", kind: "character", text: tags, prefer: ["hero"], world: false, genPriority: 100, ...(culture ? { culture } : {}) };
    const pick = resolveNeeds(this.manifest, [need]).get("player");
    if (!pick?.slot.asset || pick.poor) return undefined;
    const hero = pick.candidates.find((c) => c.asset.id === pick.slot.asset)?.asset;
    if (!hero || cardHeroMismatch(tags, hero)) return undefined;
    this.titleHero = hero;
    return this.titleHero;
  }

  keep(slots: ResolvedAssets["slots"]): void {
    for (const [k, slot] of Object.entries(slots)) this.picks.set(k, { slot, fit: "good", candidates: [] });
  }

  startEarly(preview: GameSpec, opts: { sprites?: boolean; settled?: Promise<GameSpec> } = {}): void {
    const settled = opts.settled?.catch((err) => void this.run.log(`[assets] the settled preview failed: ${String((err as Error).message).slice(0, 160)}`));
    this.early = (async () => {
      await this.loadLibrary();
      await this.matchEntities(preview);
      if (opts.sprites !== false) await this.generateSprites((await settled) ?? preview);
    })().catch((err) => this.run.log(`[assets] early pass failed: ${String((err as Error).message).slice(0, 200)}`));
  }

  private async matchEntities(spec: GameSpec): Promise<void> {
    const needs = entityNeeds(spec).filter((n) => !this.picks.has(n.key));
    const offline = resolveNeeds(this.manifest, needs);
    for (const [k, p] of offline) this.picks.set(k, { slot: p.slot, fit: offlineFit(p), candidates: p.candidates, ...(p.kindMismatch ? { kindMismatch: p.kindMismatch } : {}) });
    this.reference.preferArt(this.run.references, spec, needs, this.picks, this.manifest);
    const pinned = this.pinTitleHero(needs);
    const ask = this.run.drawn ? [] : needs.filter((n) => !n.world && !n.sameAs && n.key !== pinned && (this.picks.get(n.key)?.candidates.length ?? 0) > 1);
    if (!ask.length || !this.run.deadline.has(35_000)) {
      if (ask.length) this.run.notes.push("asset matching used offline search only: behind schedule");
      return;
    }
    let modelPicks: AssetMatchOut["picks"] = [];
    try {
      const palettes = [...new Set(spec.regions.map((r) => r.palette))].join(", ");
      const user = [
        `Game: ${spec.meta.title} (${spec.meta.tone}). Region palettes: ${palettes}.`,
        "Slots (what is needed; preferred roles) and candidates (id | name | roles | description | dominant hue):",
        ...ask.map((n) => [
          `## ${n.key}: ${n.text}${n.prefer.length ? ` (suits: ${n.prefer.join(", ")})` : ""}`,
          ...this.picks.get(n.key)!.candidates.slice(0, 6).map((c) => `- ${c.asset.id} | ${c.asset.name} | ${c.asset.roles.join(",")} | ${c.asset.desc} | hue ${c.asset.hue}`),
        ].join("\n")),
      ].join("\n");
      const out = await timed(this.run, "asset_match", () =>
        this.run.models.json<AssetMatchOut>({
          role: "small", label: "asset_match", system: ASSET_MATCH_SYSTEM, user, schema: assetMatchSchema().json, schemaName: "asset_match",
          effort: "low", maxTokens: 8000, timeoutMs: this.run.deadline.callTimeout(30_000),
        }),
      );
      modelPicks = out.picks ?? [];
    } catch (err) {
      this.run.log(`[asset_match] failed, keeping offline picks: ${String((err as Error).message).slice(0, 160)}`);
      this.run.notes.push("asset matching model failed; offline search picks used");
      return;
    }
    const taken = (except: string) => castAssets(needs, (k) => this.picks.get(k)?.slot.asset, except);
    for (const n of ask) {
      const cur = this.picks.get(n.key)!;
      const mp = modelPicks.find((p) => p.slot === n.key);
      if (!mp) continue;
      const chosen = cur.candidates.find((c) => c.asset.id === mp.asset);
      if (!chosen) {
        if ((mp.asset === "" || mp.fit === "poor") && cur.fit !== "wrong_kind") cur.fit = "poor";
        continue;
      }
      const offline = cur.candidates.find((c) => c.asset.id === cur.slot.asset);
      if (chosen.asset.id !== cur.slot.asset) {
        if (offline && chosen.score < offline.score * MODEL_MARGIN) continue;
        const kind = kindOf(n);
        if (kind && offline && fitsKind(offline.asset, kind) && !fitsKind(chosen.asset, kind)) continue;
        if (offline && itemRank(n, chosen.asset) < itemRank(n, offline.asset)) continue;
        const head = lookHead(n.text);
        if (head && !GENERIC.has(head) && offline && offline.asset.kind === n.kind && namesIt(offline.asset, head) && !namesIt(chosen.asset, head)) continue;
        if (isCastSlot(n.key)) {
          const fig = figureOf(n.text);
          if (!fitsFigure(chosen.asset, fig) || (n.kind === "character" && taken(n.key).has(chosen.asset.id))) continue;
        }
      }
      const judged = judgePick(n, chosen);
      const fit: PickFit = judged.kindMismatch ? "wrong_kind" : judged.poor || mp.fit === "poor" ? "poor" : (mp.fit as PickFit);
      const hue = skinHue(chosen.asset, clamp(Math.round(mp.hue || 0), -180, 180));
      const scale = itemScale(n, chosen.asset);
      const alts = cur.candidates.filter((c) => c !== chosen).slice(0, 3).map((c) => c.asset.id);
      this.picks.set(n.key, { slot: { asset: chosen.asset.id, ...(alts.length ? { alts } : {}), ...(hue ? { hue } : {}), ...(scale !== 1 ? { scale } : {}) }, fit, candidates: cur.candidates, ...(judged.kindMismatch ? { kindMismatch: judged.kindMismatch } : {}) });
    }
    for (const n of needs) if (n.sameAs && this.picks.get(n.sameAs)) this.picks.set(n.key, { ...this.picks.get(n.sameAs)!, slot: { asset: this.picks.get(n.sameAs)!.slot.asset, ...(this.picks.get(n.sameAs)!.slot.hue ? { hue: this.picks.get(n.sameAs)!.slot.hue } : {}) } });
  }

  private pinTitleHero(needs: SlotNeed[]): string {
    const n = needs.find((x) => x.key === "player");
    const hero = this.titleHero;
    const cur = n && this.picks.get(n.key);
    if (!n || !hero || !cur || !fitsFigure(hero, figureOf(n.text))) return "";
    if (cardHeroMismatch(n.text, hero) || (cur.slot.asset === hero.id && cur.fit === "poor")) return "";
    const holder = needs.find((x) => x.key !== n.key && isCastSlot(x.key) && x.kind === "character" && this.picks.get(x.key)?.slot.asset === hero.id);
    if (holder && !this.handOver(holder, needs, hero.id, n.key)) return "";
    if (cur.slot.asset !== hero.id) {
      const alts = [cur.slot.asset, ...(cur.slot.alts ?? [])].filter((id) => id && id !== hero.id).slice(0, 3);
      this.picks.set(n.key, { slot: { asset: hero.id, ...(alts.length ? { alts } : {}) }, fit: "ok", candidates: cur.candidates });
      for (const p of needs) if (p.sameAs === n.key) this.picks.set(p.key, { ...this.picks.get(n.key)!, slot: { asset: hero.id } });
    }
    return n.key;
  }

  private handOver(holder: SlotNeed, needs: SlotNeed[], heroId: string, heroKey: string): boolean {
    const cur = this.picks.get(holder.key)!;
    const taken = new Set(needs.filter((x) => x.key !== holder.key && x.key !== heroKey && isCastSlot(x.key) && x.kind === "character").map((x) => this.picks.get(x.key)?.slot.asset));
    const fig = figureOf(holder.text);
    const next = cur.candidates.find((c) => c.asset.id !== heroId && !taken.has(c.asset.id) && fitsFigure(c.asset, fig));
    if (!next) return false;
    const alts = cur.candidates.filter((c) => c !== next && c.asset.id !== heroId).slice(0, 3).map((c) => c.asset.id);
    this.picks.set(holder.key, { slot: { asset: next.asset.id, ...(alts.length ? { alts } : {}) }, fit: cur.fit === "good" ? "ok" : cur.fit, candidates: cur.candidates });
    for (const p of needs) if (p.sameAs === holder.key) this.picks.set(p.key, { ...this.picks.get(holder.key)!, slot: { asset: next.asset.id } });
    return true;
  }

  private async generateSprites(spec: GameSpec): Promise<void> {
    await this.reference.reuseSprites(this.run.references, spec, this.picks, this.generated, { gameId: this.run.gameId, host: this.run.host, log: this.run.log });
    const queue = spendQueue(spec, entityNeeds(spec).filter((n) => !this.generated.has(n.key)), (k) => {
      const p = this.picks.get(k);
      return p && { asset: p.slot.asset, fit: p.fit };
    }, this.manifest);
    if (!this.run.deadline.has(60_000)) {
      this.run.notes.push("custom sprites skipped: behind schedule");
      for (const q of queue) this.note(q.need.key, { outcome: "deadline", why: "custom sprites were skipped: behind schedule" });
      return;
    }
    const batch: SlotNeed[] = [];
    for (const q of queue) {
      if (!this.takeImage()) {
        this.note(q.need.key, this.noImageOutcome());
        continue;
      }
      batch.push(q.need);
    }
    await Promise.all(batch.map((n) => this.generateOne(n, spec)));
  }

  private async generateOne(n: SlotNeed, spec: GameSpec): Promise<void> {
    let settled = false;
    const settle = () => void (!settled && ((settled = true), this.settleImage("sprite")));
    let judgeSettled = false;
    const settleJudge = () => void (!judgeSettled && ((judgeSettled = true), this.settleJudge()));
    const giveUp = () => {
      this.note(n.key, this.noImageOutcome());
      settle();
      settleJudge();
      this.imagesUsed--;
    };
    try {
      const view = spec.meta.view === "side" ? "seen from the side, facing right, full body" : "three-quarter top-down view, full body, facing the viewer slightly right";
      const prompt = `${STYLE_BIBLE} A single game sprite on a fully transparent background, ${view}, centred with a little padding, nothing cropped: ${n.text}.${n.kind === "boss" ? " Large, imposing, readable from far away." : ""}`;
      const ask = async () => sendImage(this.run, { label: `sprite:${n.key}`, fast: n.kind === "enemy", prompt, ...IMAGE_CALLS.sprite, transparent: true, format: "png", timeoutMs: spriteTimeout(this.run) });
      const askAgain = (err: unknown) => {
        settle();
        settleJudge();
        if (!mayAskAgain(this.run, n.key, err) || !this.takeSecond()) throw err;
        settled = judgeSettled = false;
        this.run.log(`[sprite ${n.key}] no answer (${String((err as Error).message).slice(0, 120)}): asked once more with the same prompt`);
        this.run.notes.push("the hero's image call got no answer and was made once more");
        return ask();
      };
      const img = await timed(this.run, "sprites", () => this.gated(() => ask().catch(askAgain), giveUp).finally(settle));
      const id = `gen:${n.key}`;
      const check = await checkBaseSprite(img.bytes, { oneBody: oneBody(n) });
      if (check.rejected) return this.reject(n.key, check.rejected);
      const { processSprite } = await import("@gen/assets/process");
      const processed = await processSprite(img.bytes, { kind: n.kind, id, name: n.text.slice(0, 60), tags: n.text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 12), roles: n.prefer });
      const verdict = await judgeSprite(this.run, spec, n, processed.file, () => true, { held: true }).finally(settleJudge);
      if (!verdict.ok) return this.reject(n.key, verdict.rejected);
      const ext = processed.file[0] === 0x89 ? "png" : "webp";
      const url = await this.run.host.putAsset(this.run.gameId, `${slug(n.key)}.${ext}`, processed.file, ext === "png" ? "image/png" : "image/webp");
      const asset = { ...processed.asset, id, file: url };
      this.generated.set(n.key, { slot: { asset: id, url }, asset });
      this.spriteFiles.set(n.key, processed.file);
      this.note(n.key, verdict.judged === "passed" ? { outcome: "generated", why: "made and judged the right kind", judged: "passed" } : { outcome: "generated", why: `made; not judged: ${verdict.why}`, judged: "not_judged", cause: verdict.cause });
      if (verdict.judged === "not_judged") this.run.log(`[sprite ${n.key}] kept on the mechanical checks, not judged: ${verdict.why}`);
    } catch (err) {
      if (err instanceof GaveUpImage) return this.run.log(`[sprite ${n.key}] not started: ${err.message}`);
      this.run.log(`[sprite ${n.key}] failed: ${String((err as Error).message).slice(0, 200)}`);
      this.note(n.key, { outcome: "failed", why: "its image failed or was refused" });
    } finally {
      settle();
      settleJudge();
    }
  }

  private reject(key: string, why: string): void {
    this.run.log(`[sprite ${key}] ${why}`);
    this.note(key, { outcome: "rejected", why });
  }

  async finish(spec: GameSpec): Promise<{ resolved: ResolvedAssets; spec: GameSpec; worldError?: string }> {
    await this.loadLibrary();
    await this.early;
    const { needs, worldError } = allNeeds(spec);
    const fresh = resolveNeeds(this.manifest, needs.filter((n) => !this.picks.has(n.key)));
    for (const [k, p] of fresh) this.picks.set(k, { slot: p.slot, fit: offlineFit(p), candidates: p.candidates, ...(p.kindMismatch ? { kindMismatch: p.kindMismatch } : {}) });
    this.reference.preferWorld(this.run.references, needs, this.picks);
    const titleUrl = await this.titleCard;
    const slots: ResolvedAssets["slots"] = {};
    const extra: Asset[] = [];
    for (const n of needs) {
      const g = this.generated.get(n.key) ?? (n.sameAs ? this.generated.get(n.sameAs) : undefined);
      if (g) {
        slots[n.key] = g.slot;
        extra.push(g.asset);
        continue;
      }
      const p = this.picks.get(n.key);
      if (p?.slot.asset) slots[n.key] = p.slot;
    }
    this.followBoss(needs, slots);
    const tc = this.generated.get("titlecard");
    if (tc && titleUrl) {
      slots.titlecard = tc.slot;
      extra.push(tc.asset);
    }
    resolveStateSlots(spec, this.manifest, slots);
    const resolved: ResolvedAssets = { base: this.run.host.cdnBase, slots, assets: referencedAssets(this.manifest, slots, extra) };
    if (worldError) this.run.notes.push(`world slots unavailable: buildWorld failed (${worldError})`);
    return { resolved, spec: applyToSpec(spec, resolved), ...(worldError ? { worldError } : {}) };
  }

  private followBoss(needs: SlotNeed[], slots: ResolvedAssets["slots"]): void {
    const kept = (k: string) => (p => !!p && p.fit === "good" && !p.candidates.length)(this.picks.get(k));
    for (const n of needs) {
      const src = n.sameAs?.startsWith("boss:") ? slots[n.sameAs] : undefined;
      if (!src?.asset || kept(n.key)) continue;
      const tiles = (this.generated.get(n.sameAs!)?.asset ?? this.manifest.assets.find((a) => a.id === src.asset))?.tiles ?? 1;
      const look = { asset: src.asset, ...(src.url ? { url: src.url } : {}), ...(src.hue ? { hue: src.hue } : {}) };
      const scale = personScale(tiles);
      slots[n.key] = { ...look, ...(scale !== 1 ? { scale } : {}) };
      for (const p of needs) if (p.sameAs === n.key && !kept(p.key)) slots[p.key] = look;
    }
  }

  planView(): { fits: ReadonlyMap<string, PickFit>; generated: ReadonlyMap<string, { slot: Slot; asset: Asset }>; files: ReadonlyMap<string, Uint8Array>; manifest: AssetManifest; canGenerate: boolean; slots: ReadonlyMap<string, Slot>; outcomes: ReadonlyMap<string, SpriteOutcome> } {
    return { fits: new Map([...this.picks].map(([k, p]) => [k, p.fit])), generated: this.generated, files: this.spriteFiles, manifest: this.manifest, canGenerate: this.canGenerate("sprite"), slots: new Map([...this.picks].map(([k, p]) => [k, p.slot])), outcomes: this.outcomes };
  }

  earlyPass(): Promise<void> {
    return this.early ?? Promise.resolve();
  }

  takeImage(kind: ImageKind = "sprite"): boolean {
    if (!this.canGenerate(kind)) return false;
    this.imagesUsed++;
    const list = this.holds.get(kind) ?? [];
    list.push(this.run.meter.reserve(imageHold(kind)));
    this.holds.set(kind, list);
    if (kind === "sprite") this.judgeHolds.push(this.run.meter.reserve(JUDGE_HOLD_USD));
    return true;
  }

  settleImage(kind: ImageKind = "sprite"): void {
    this.holds.get(kind)?.shift()?.();
  }

  settleJudge(): void {
    this.judgeHolds.shift()?.();
  }

  async generateNow(spec: GameSpec, needs: SlotNeed[]): Promise<Map<string, { slot: Slot; asset: Asset; file: Uint8Array }>> {
    await Promise.all(needs.map((n) => this.generateOne(n, spec)));
    const out = new Map<string, { slot: Slot; asset: Asset; file: Uint8Array }>();
    for (const n of needs) {
      const g = this.generated.get(n.key);
      const f = this.spriteFiles.get(n.key);
      if (g && f) out.set(n.key, { ...g, file: f });
    }
    return out;
  }

  static rematch(resolved: ResolvedAssets, key: string): boolean {
    const s = resolved.slots[key];
    if (!s?.alts?.length) return false;
    const [next, ...rest] = s.alts;
    resolved.slots[key] = { ...s, asset: next!, alts: [...rest, s.asset] };
    return true;
  }
}

export function castAssets(needs: readonly SlotNeed[], assetOf: (key: string) => string | undefined, except: string): Set<string> {
  return new Set(needs.filter((x) => isCastSlot(x.key) && x.kind === "character" && x.key !== except).map((x) => assetOf(x.key)).filter((a): a is string => !!a));
}

export function heroLine(a: Asset): string {
  const desc = a.desc.replace(/^[^:]{0,24}:\s*/, "").trim();
  const tags = a.tags.filter((t) => !["hero", "player", "chibi", "character", "humanoid", "npc"].includes(t)).slice(0, 10).join(", ");
  return `${desc}${desc && !/[.!?]$/.test(desc) ? "." : ""} (${tags}).`;
}

function titleAsset(url: string): Asset {
  return {
    id: "gen:titlecard", kind: "titlecard", name: "Title card", tags: ["titlecard"], desc: "Generated title card", biomes: [], file: url,
    w: 1536, h: 1024, frames: { idle: [{ x: 0, y: 0, w: 1536, h: 1024, px: 768, py: 512 }] }, tiles: 0, facing: "none", hue: 0, hueShare: 0,
    colors: [], roles: [], source: { model: "generated", sheet: "", batch: "" },
  };
}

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
