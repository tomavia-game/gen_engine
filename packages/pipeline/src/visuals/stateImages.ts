/**
 * When a state earns an image made for this game, and how it is made (docs/PIPELINE.md, "The visual plan").
 *
 * THE RULE. A reachable state earns an image made for this game when all of these hold:
 *
 *   (a) Library art cannot cover it because the thing's base sprite was itself made for this game (a `gen:`
 *       sprite). A library character, enemy or boss already carries its poses (every one of the library's
 *       113 characters has `hurt`; all 149 enemies and 38 bosses have `tell` and `hurt`), while a sprite the
 *       asset stage generates is one still image with only an `idle` frame (`processSprite` in
 *       @gen/assets: trim, fit, one frame). So the poses are exactly what a custom sprite lacks.
 *   (b) Its stand-in is one the player would notice as missing: a `frame` state whose frame most of the
 *       library's art of that kind carries (at least 90%: so the custom sprite is the odd one out next to
 *       library art) and that is seen often (`seen` 60 or more in the reach walk). Today that is the hero's
 *       hurt pose, a custom enemy's hurt and wind-up, and a custom boss's hurt and wind-up. `dead` never earns
 *       one: no library asset has a dead frame, every renderer fades the body (falling back to the hurt pose),
 *       so a made hurt pose covers the dead pose too. Tints, statuses, flashes and blasts never earn one: the
 *       renderer draws them over whatever the base is.
 *   (c) The game's image allowance (MAX_IMAGES_PER_GAME, MAX_USD_PER_GAME, PIPELINE_NO_IMAGES) and the
 *       deadline still have room after the base sprites, which always come first; most seen first, then the
 *       most prominent thing (the hero, the final boss, ...).
 *
 * What never earns one, and why:
 *   - A vehicle's wreck (`char`): vehicles are never generated (a vehicle needs five directional views and a
 *     top view; one image call cannot make that sheet reliably), so a vehicle's base is always library art,
 *     and the runtime bakes its wreck from that vehicle's own directional frames, in its heading. An image of
 *     one view would bring back the single-view wreck that made cars seem to rotate (stream B, decision 2).
 *   - A boss's second phase (`procedural`): a flash and a shake on the same body; nothing reads a phase look.
 *   - A sprite reused from another game (`ref:`, stream F) qualifies under (a) in principle, but its file is
 *     not in this job, so it is not acted on until stream F hands its bytes over.
 *
 * MAKING ONE. The state image is an EDIT of the game's own sprite (the provider's image-edit call with the
 * sprite as input) so the pose is the same character, through the same provider code,
 * style bible, allowance and cost meter as the base sprites. It is trimmed, scaled to the base sprite's
 * height and written next to the base frame in one new atlas file; the base asset's manifest entry in the
 * bundle (`ResolvedAssets.assets["gen:<slot>"]`) gets the frame (`frames.hurt`, `frames.tell`). The runtime
 * reads a pose from the base asset's frames already (render2d and render3d `ANIM_FRAMES`: hurt -> hurt,
 * idle; tell -> tell, attack, idle; dead -> dead, hurt, idle; open-world crowds read `frames.hurt`), so it
 * needs no change, and the plan classes the state `generated`. A refused or failed image is reported as not
 * made; nothing rephrases or retries it. Every image is checked before it is written (imageCheck.ts: not empty,
 * a transparent background, near the base sprite's silhouette); one that fails is not written, the state keeps
 * its stand-in, and the report says `rejected` and why. The image was paid for and is not asked for again.
 */
import type { Asset, AssetKind, AssetManifest, AnimName, Frame, GameSpec, ResolvedAssets, VisualCoverage, VisualStateImage } from "@gen/spec";
import { IMAGE_CALLS, STYLE_BIBLE } from "../assets/resolve";
import type { Run } from "../stages/context";
import { timed } from "../stages/context";
import { slug } from "../util/text";
import { reachableStates, type VisualNeed } from "./reach";
import { checkStateImage } from "./imageCheck";
import { sendImage } from "../assets/imagePrompt";

/** The least share of the library's art of a kind that carries a frame for that frame to be expected. */
export const EXPECTED_FRAME_SHARE = 0.9;
/** The least `seen` weight (reach.ts) of a state worth an image. */
export const MIN_SEEN = 60;

/** Share of the library's assets of a kind that carry a frame. */
export function frameShare(manifest: AssetManifest, kind: AssetKind, frame: AnimName): number {
  const of = manifest.assets.filter((a) => a.kind === kind && !a.id.startsWith("gen:"));
  return of.length ? of.filter((a) => a.frames[frame]?.length).length / of.length : 0;
}

export interface EarnedImage {
  need: VisualNeed;
  /** The base slot whose asset gets the frame. */
  slot: string;
  asset: Asset;
  frame: AnimName;
}

/** The base slot of a frame state: its plain (not `#state`) slot. */
const baseSlotOf = (n: VisualNeed): string | undefined => n.slots.find((s) => !s.includes("#") && !s.startsWith("fx:") && !s.startsWith("vehicle:_wreck_"));

/**
 * The states that earn an image under the rule above, in the order they are made. `prominence` orders
 * equally seen states (the hero before the final boss before a signature enemy).
 */
export function earnedStateImages(spec: GameSpec, coverage: VisualCoverage, resolved: ResolvedAssets, library: AssetManifest, prominence: (slot: string) => number = () => 0): EarnedImage[] {
  const derived = new Set(coverage.items.filter((i) => i.how === "derived").map((i) => `${i.state}|${i.subject}`));
  const out: EarnedImage[] = [];
  const shares = new Map<string, number>();
  for (const n of reachableStates(spec)) {
    if (!n.frame || n.seen < MIN_SEEN || !derived.has(`${n.state}|${n.subject}`)) continue;
    const slot = baseSlotOf(n);
    const id = slot ? resolved.slots[slot]?.asset : undefined;
    // (a) made for this game; a `ref:` sprite's file is not in this job (see the rule).
    if (!slot || !id?.startsWith("gen:")) continue;
    const asset = resolved.assets[id];
    if (!asset || asset.frames[n.frame]?.length) continue;
    // (b) the library's art of this kind carries the frame.
    const k = `${asset.kind}|${n.frame}`;
    if (!shares.has(k)) shares.set(k, frameShare(library, asset.kind, n.frame));
    if (shares.get(k)! < EXPECTED_FRAME_SHARE) continue;
    out.push({ need: n, slot, asset, frame: n.frame });
  }
  return out.sort((a, b) => b.need.seen - a.need.seen || prominence(b.slot) - prominence(a.slot) || a.slot.localeCompare(b.slot));
}

/** What the pose shows, for the edit prompt. Only frames the rule can earn. */
const POSE: Partial<Record<AnimName, string>> = {
  hurt: "in a hurt pose: knocked back by a hit, body recoiling and leaning away, flinching with eyes squeezed shut, arms thrown out",
  tell: "in a wind-up pose just before attacking: crouched and coiled, weight on the back foot, weapon or claws drawn back, ready to strike",
};

/** The edit prompt for one state image. */
export function statePrompt(e: EarnedImage, view: GameSpec["meta"]["view"]): string {
  const facing = view === "side" ? "seen from the side, facing right" : "three-quarter top-down view, facing the viewer slightly right";
  return `${STYLE_BIBLE} The same character as in the input image, ${POSE[e.frame] ?? `in its ${e.frame} pose`}. Keep exactly the same character: same outfit, colours, proportions, markings and art style, ${facing}, full body. A single game sprite on a fully transparent background, centred with a little padding, nothing cropped.`;
}

/** The job's side of making state images: the allowance and the deadline (AssetJob), and the base sprite files. */
export interface StateImageHost {
  takeImage(): boolean;
  /** An image taken with `takeImage` has settled (AssetJob.settleImage("edit"): its cost hold is released). */
  settleImage?(): void;
  files: ReadonlyMap<string, Uint8Array>;
}

/**
 * The media type of a stored sprite file, read from its bytes: `generateOne` stores what `processSprite` wrote,
 * PNG or WebP, so the edit call must say which (code review 5, f7: it always said WebP).
 */
export function imageType(bytes: Uint8Array): "image/png" | "image/webp" | "image/jpeg" | undefined {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.subarray(a, b));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return undefined;
}

/** Images already asked for (started right after the early sprites, `act.ts startStateImages`), by `<slot>|<frame>`. */
export type ReadyImages = Map<string, Promise<Uint8Array | undefined>>;
export const readyKey = (e: Pick<EarnedImage, "slot" | "frame">) => `${e.slot}|${e.frame}`;

/** Why an earned image cannot be asked for now, or undefined when it was taken from the allowance. */
export function takeFor(run: Run, e: EarnedImage, host: StateImageHost): VisualStateImage["how"] | undefined {
  if (!host.files.has(e.slot)) return "failed";
  if (!run.deadline.has(60_000)) return "deadline";
  if (!host.takeImage()) return "budget";
  return undefined;
}

/**
 * One state image: an edit of the sprite. Undefined when the call failed or was refused (never asked again in
 * other words). `settle` runs once the call has settled (the allowance's cost hold is released).
 */
export async function editImage(run: Run, spec: GameSpec, e: EarnedImage, file: Uint8Array, settle?: () => void): Promise<Uint8Array | undefined> {
  try {
    const mediaType = imageType(file);
    if (!mediaType) throw new Error("the sprite file is not a PNG, WebP or JPEG image");
    const img = await timed(run, "state_images", () => sendImage(run, {
      label: `state:${e.slot}#${e.frame}`, prompt: statePrompt(e, spec.meta.view), size: IMAGE_CALLS.edit.size, quality: IMAGE_CALLS.edit.quality, transparent: true, format: "png",
      timeoutMs: run.deadline.callTimeout(90_000, 20_000), images: [{ mediaType, base64: Buffer.from(file).toString("base64") }],
    }));
    return img.bytes;
  } catch (err) {
    run.log(`[state image ${e.slot} ${e.frame}] failed: ${String((err as Error).message).slice(0, 200)}`);
    return undefined;
  } finally {
    settle?.();
  }
}

/**
 * Make the earned images (when `on`), write them into the bundle's assets as frames of their base asset, and
 * report each. Images already asked for (`ready`) are used, not asked again. With `on` false nothing is called
 * and every earned state is reported `off`.
 */
export async function makeStateImages(run: Run, spec: GameSpec, resolved: ResolvedAssets, earned: EarnedImage[], host: StateImageHost, on: boolean, ready: ReadyImages = new Map()): Promise<VisualStateImage[]> {
  const report = (e: EarnedImage, how: VisualStateImage["how"], frame?: string, rejected?: string): VisualStateImage => ({ state: e.need.state, subject: e.need.subject, slot: e.slot, how, ...(frame ? { frame } : {}), ...(rejected ? { rejected } : {}) });
  if (!on) return earned.map((e) => report(e, "off"));
  const out: VisualStateImage[] = [];
  const go: { e: EarnedImage; bytes: Promise<Uint8Array | undefined> }[] = [];
  for (const e of earned) {
    const early = ready.get(readyKey(e));
    if (early) {
      go.push({ e, bytes: early });
      continue;
    }
    const why = takeFor(run, e, host);
    if (why) out.push(report(e, why));
    else go.push({ e, bytes: editImage(run, spec, e, host.files.get(e.slot)!, () => host.settleImage?.()) });
  }
  const made = await Promise.all(go.map(async (g) => ({ e: g.e, bytes: await g.bytes })));
  // One atlas per base asset: the base frame, then each new pose to its right.
  const bySlot = new Map<string, { e: EarnedImage; bytes: Uint8Array }[]>();
  for (const m of made) {
    if (!m.bytes) {
      out.push(report(m.e, "failed"));
      continue;
    }
    // Checked before use (imageCheck.ts): a picture that fails keeps the stand-in and says why.
    const verdict = await checkStateImage(m.bytes, host.files.get(m.e.slot)!).catch((err: unknown) => ({ rejected: `could not be read: ${String((err as Error).message).slice(0, 120)}` }));
    if (verdict.rejected) {
      run.log(`[state image ${m.e.slot} ${m.e.frame}] rejected: ${verdict.rejected}`);
      out.push(report(m.e, "rejected", undefined, verdict.rejected));
      continue;
    }
    bySlot.set(m.e.slot, [...(bySlot.get(m.e.slot) ?? []), { e: m.e, bytes: m.bytes }]);
  }
  for (const [slotKey, poses] of bySlot) {
    try {
      const base = resolved.assets[poses[0]!.e.asset.id]!;
      const atlas = await composeAtlas(host.files.get(slotKey)!, base, poses.map((p) => ({ frame: p.e.frame, bytes: p.bytes })));
      const url = await run.host.putAsset(run.gameId, `${slug(slotKey)}-states.webp`, atlas.file, "image/webp");
      resolved.assets[base.id] = { ...base, file: url, w: atlas.w, h: atlas.h, frames: atlas.frames };
      for (const s of Object.values(resolved.slots)) if (s.asset === base.id) s.url = url;
      for (const p of poses) out.push(report(p.e, "made", `${base.id} ${p.e.frame}`));
    } catch (err) {
      run.log(`[state image ${slotKey}] could not be added to the atlas: ${String((err as Error).message).slice(0, 200)}`);
      for (const p of poses) out.push(report(p.e, "failed"));
    }
  }
  return out;
}

/**
 * The base sprite with new poses to its right, bottom-aligned, each scaled to the base's height (so a pose
 * reads at the same size), with a bottom-centre pivot as `processSprite` gives the base. The base frames keep their pivots.
 */
export async function composeAtlas(baseFile: Uint8Array, base: Asset, poses: { frame: AnimName; bytes: Uint8Array }[]): Promise<{ file: Uint8Array; w: number; h: number; frames: Asset["frames"] }> {
  const { decode, trim, fit, blank, blit, encodeWebp } = await import("@gen/assets/raster");
  const b = await decode(baseFile);
  const imgs = [];
  for (const p of poses) {
    const { img } = await fit(trim(await decode(p.bytes), 2), b.h, "h");
    imgs.push({ frame: p.frame, img });
  }
  const gap = 4;
  const h = Math.max(b.h, ...imgs.map((x) => x.img.h));
  const w = b.w + imgs.reduce((s, x) => s + gap + x.img.w, 0);
  const out = blank(w, h);
  blit(out, b, 0, h - b.h);
  const frames: Asset["frames"] = {};
  for (const [name, list] of Object.entries(base.frames) as [AnimName, Frame[]][]) frames[name] = list.map((f) => ({ ...f, y: f.y + (h - b.h) }));
  let x = b.w;
  for (const { frame, img } of imgs) {
    x += gap;
    blit(out, img, x, h - img.h);
    frames[frame] = [{ x, y: h - img.h, w: img.w, h: img.h, px: Math.round(img.w / 2), py: img.h }];
    x += img.w;
  }
  return { file: await encodeWebp(out, 84), w, h, frames };
}
