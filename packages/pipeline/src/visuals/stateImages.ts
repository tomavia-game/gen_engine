import type { Asset, AssetKind, AssetManifest, AnimName, Frame, GameSpec, ResolvedAssets, VisualCoverage, VisualStateImage } from "@gen/spec";
import { IMAGE_CALLS, STYLE_BIBLE } from "../assets/resolve";
import type { Run } from "../stages/context";
import { timed } from "../stages/context";
import { slug } from "../util/text";
import { reachableStates, type VisualNeed } from "./reach";
import { checkStateImage } from "./imageCheck";
import { sendImage } from "../assets/imagePrompt";

export const EXPECTED_FRAME_SHARE = 0.9;
export const MIN_SEEN = 60;

export function frameShare(manifest: AssetManifest, kind: AssetKind, frame: AnimName): number {
  const of = manifest.assets.filter((a) => a.kind === kind && !a.id.startsWith("gen:"));
  return of.length ? of.filter((a) => a.frames[frame]?.length).length / of.length : 0;
}

export interface EarnedImage {
  need: VisualNeed;
  slot: string;
  asset: Asset;
  frame: AnimName;
}

const baseSlotOf = (n: VisualNeed): string | undefined => n.slots.find((s) => !s.includes("#") && !s.startsWith("fx:") && !s.startsWith("vehicle:_wreck_"));

export function earnedStateImages(spec: GameSpec, coverage: VisualCoverage, resolved: ResolvedAssets, library: AssetManifest, prominence: (slot: string) => number = () => 0): EarnedImage[] {
  const derived = new Set(coverage.items.filter((i) => i.how === "derived").map((i) => `${i.state}|${i.subject}`));
  const out: EarnedImage[] = [];
  const shares = new Map<string, number>();
  for (const n of reachableStates(spec)) {
    if (!n.frame || n.seen < MIN_SEEN || !derived.has(`${n.state}|${n.subject}`)) continue;
    const slot = baseSlotOf(n);
    const id = slot ? resolved.slots[slot]?.asset : undefined;
    if (!slot || !id?.startsWith("gen:")) continue;
    const asset = resolved.assets[id];
    if (!asset || asset.frames[n.frame]?.length) continue;
    const k = `${asset.kind}|${n.frame}`;
    if (!shares.has(k)) shares.set(k, frameShare(library, asset.kind, n.frame));
    if (shares.get(k)! < EXPECTED_FRAME_SHARE) continue;
    out.push({ need: n, slot, asset, frame: n.frame });
  }
  return out.sort((a, b) => b.need.seen - a.need.seen || prominence(b.slot) - prominence(a.slot) || a.slot.localeCompare(b.slot));
}

const POSE: Partial<Record<AnimName, string>> = {
  hurt: "in a hurt pose: knocked back by a hit, body recoiling and leaning away, flinching with eyes squeezed shut, arms thrown out",
  tell: "in a wind-up pose just before attacking: crouched and coiled, weight on the back foot, weapon or claws drawn back, ready to strike",
};

export function statePrompt(e: EarnedImage, view: GameSpec["meta"]["view"]): string {
  const facing = view === "side" ? "seen from the side, facing right" : "three-quarter top-down view, facing the viewer slightly right";
  return `${STYLE_BIBLE} The same character as in the input image, ${POSE[e.frame] ?? `in its ${e.frame} pose`}. Keep exactly the same character: same outfit, colours, proportions, markings and art style, ${facing}, full body. A single game sprite on a fully transparent background, centred with a little padding, nothing cropped.`;
}

export interface StateImageHost {
  takeImage(): boolean;
  settleImage?(): void;
  files: ReadonlyMap<string, Uint8Array>;
}

export function imageType(bytes: Uint8Array): "image/png" | "image/webp" | "image/jpeg" | undefined {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.subarray(a, b));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return undefined;
}

export type ReadyImages = Map<string, Promise<Uint8Array | undefined>>;
export const readyKey = (e: Pick<EarnedImage, "slot" | "frame">) => `${e.slot}|${e.frame}`;

export function takeFor(run: Run, e: EarnedImage, host: StateImageHost): VisualStateImage["how"] | undefined {
  if (!host.files.has(e.slot)) return "failed";
  if (!run.deadline.has(60_000)) return "deadline";
  if (!host.takeImage()) return "budget";
  return undefined;
}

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
  const bySlot = new Map<string, { e: EarnedImage; bytes: Uint8Array }[]>();
  for (const m of made) {
    if (!m.bytes) {
      out.push(report(m.e, "failed"));
      continue;
    }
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
