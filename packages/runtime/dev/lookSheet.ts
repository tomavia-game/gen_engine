import { FIXTURES } from "@gen/spec/fixtures";
import type { ArtFamily, ArtSpec, GameSpec } from "@gen/spec";
import { POSES, SCENE_H, SCENE_W, coverSvg, drawFallback, drawnPalette, makeScene, paletteById, svgUrl, tonesOf, type PoseName, SCENE_KINDS, type Tones } from "@gen/design";
import { Sheet, type RigFrame } from "../src/drawn/frames";
import { paintOps } from "../src/drawn/paint";
import { drawnArt } from "./drawnArt";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
  }
}

const q = new URLSearchParams(location.search);
const family = (q.get("family") ?? "grit") as ArtFamily;
const art = (drawnArt(q).art ?? { family }) as ArtSpec;
const specs: GameSpec[] = Object.values(FIXTURES).map((s) => ({ ...s, look: { ...s.look, art } }));
const canvas = document.getElementById("c") as HTMLCanvasElement;
const g = canvas.getContext("2d")!;
const PAD = 18;
const BIOMES = ["forest", "desert", "snow", "city", "factory", "cave", "beach", "ruins", "castle", "lab", "swamp", "village"];

interface Shown {
  frame: RigFrame;
  label: string;
  scale: number;
}

const tones = (s: GameSpec): Tones => tonesOf(s, { palette: s.regions[0]!.palette, lighting: "day", biome: s.regions[0]!.biome });

function shown(s: GameSpec, ref: string, pose: PoseName = "idle", u = 0, px = 92, label = ref.split(":").slice(1).join(":") || ref): Shown | null {
  const d = drawFallback(ref, s);
  if (!d) return null;
  const hand = ref === "player" && s.player.primary ? drawFallback(`weapon:${s.player.primary}`, s) : null;
  const sheet = new Sheet(d, tones(s), { px: d.tiles > 5 ? px * 0.5 : px }, () => {});
  return { frame: (hand ? sheet.armed(hand) : sheet).frame(pose, u), label, scale: 1 };
}

function flow(list: (Shown | null)[], width = 1600): void {
  const rows: Shown[][] = [[]];
  let x = PAD;
  for (const s of list) {
    if (!s) continue;
    const w = s.frame.tex.frame.width * s.scale + PAD;
    if (x + w > width) {
      rows.push([]);
      x = PAD;
    }
    rows.at(-1)!.push(s);
    x += w;
  }
  const tall = rows.map((r) => Math.max(0, ...r.map((s) => s.frame.tex.frame.height * s.scale)) + 30);
  size(width, tall.reduce((a, b) => a + b, PAD));
  let y = PAD;
  rows.forEach((r, i) => {
    let at = PAD;
    for (const s of r) {
      const f = s.frame.tex.frame, w = f.width * s.scale, h = f.height * s.scale;
      g.drawImage(s.frame.tex.source.resource as HTMLCanvasElement, f.x, f.y, f.width, f.height, at, y + tall[i]! - 30 - h, w, h);
      g.fillStyle = tones(specs[0]!).light;
      g.globalAlpha = 0.6;
      g.font = "10px sans-serif";
      g.fillText(s.label.slice(0, Math.max(6, w / 5)), at, y + tall[i]! - 14);
      g.globalAlpha = 1;
      at += w + PAD;
    }
    y += tall[i]!;
  });
}

function size(w: number, h: number): void {
  canvas.width = w;
  canvas.height = h;
  g.fillStyle = tones(specs[0]!).ground;
  g.fillRect(0, 0, w, h);
}

function pictures(list: { label: string; paint(): void }[], w: number, h: number, cols: number): void {
  size(cols * (w + 8) + 8, Math.ceil(list.length / cols) * (h + 8) + 8);
  list.forEach((p, i) => {
    g.save();
    g.translate(8 + (i % cols) * (w + 8), 8 + Math.floor(i / cols) * (h + 8));
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    p.paint();
    g.restore();
  });
}

const SHEETS: Record<string, () => void | Promise<void>> = {
  figures: () => flow(specs.flatMap((s) => ["player", ...s.npcs.map((n) => `npc:${n.id}`), ...(s.peds ?? []).map((p) => `ped:${p.id}`)].map((r) => shown(s, r)))),
  foes: () => flow(specs.flatMap((s) => [...s.enemies.map((e) => `enemy:${e.id}`), ...(s.creatures ?? []).map((c) => `creature:${c.id}`), ...s.bosses.map((b) => `boss:${b.id}`)].map((r) => shown(s, r)))),
  acts: () => {
    const s = specs[0]!;
    flow((Object.keys(POSES) as PoseName[]).flatMap((p) => Array.from({ length: Math.min(8, POSES[p].n) }, (_, i, n = Math.min(8, POSES[p].n)) => shown(s, "player", p, POSES[p].loop ? i / n : n > 1 ? i / (n - 1) : 0, 84, i ? " " : p))), 1500);
  },
  things: () => flow(specs.flatMap((s) => [...s.weapons.map((w) => `weapon:${w.id}`), ...s.items.map((i) => `item:${i.id}`), ...s.objects.map((o) => `object:${o.id}`), ...(s.vehicles ?? []).map((v) => `vehicle:${v.id}`)].map((r) => shown(s, r, "idle", 0, 72)))),
  places: () => flow([...specs.flatMap((s) => s.regions.flatMap((r) => r.landmarks.map((l) => shown(s, `landmark:${l.id}`, "idle", 0, 44)))), ...BIOMES.flatMap((b) => ["tall", "bush", "rock", "light", "structure"].map((c) => shown(specs[0]!, `prop:${b}:${c}`, "idle", 0, 56, `${b} ${c}`)))]),
  scenes: () => pictures(SCENE_KINDS.map((k) => ({
    label: k,
    paint() {
      const t = tones(specs[0]!), light = k === "city" || k === "void" ? "night" : k === "coast" ? "dusk" : "day";
      const scene = makeScene(k, t, drawnPalette(t, paletteById(specs[0]!.regions[0]!.palette), light), light, `sheet:${k}`);
      g.scale(420 / SCENE_W, 420 / SCENE_W);
      paintOps(g, scene.sky.ops);
      for (const l of scene.layers) paintOps(g, l.pic.ops);
    },
  })), 420, Math.round((420 * SCENE_H) / SCENE_W), 4),
  covers: async () => {
    const images = await Promise.all(specs.map(async (s) => {
      const im = new Image();
      im.src = svgUrl(coverSvg(s));
      await im.decode();
      return im;
    }));
    pictures(images.map((im) => ({ label: "", paint: () => g.drawImage(im, 0, 0, 780, 439) })), 780, 439, 2);
  },
};

Promise.resolve().then(() => SHEETS[q.get("sheet") ?? "figures"]!()).then(
  () => (window.__ready = true),
  (e: unknown) => (window.__error = String(e instanceof Error ? e.stack : e)),
);
