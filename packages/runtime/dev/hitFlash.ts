/**
 * Hit-flash harness (#142, scripts/hitflash-check.mjs): a stored game bundle (scripts/study-bundle.ts)
 * on the real sim and the real 2D renderer, with its boss standing just below the player so the boss is
 * drawn in front of it (top view: further down the screen is in front) and its body covers the player,
 * a ring telegraph at the boss's feet and a circle warning under the player. The sim does not step; the
 * boss's hurt time is set on the state's way to the renderer, as dev/stateRegional.ts does.
 *
 *   game=<bundle name under dist/games/>  boss=<boss id, default the first>  quality=low|high
 * window.__hf = { set(look), run(n), measure(opts), snap(width) }: `measure` does the pixel work in the
 * page (masks, barrage of hits at a rate, calm against hurt) and returns numbers only.
 */
import { NO_INPUT, type BuiltWorld, type EntityView, type GameSpec, type ResolvedAssets, type SimState, type Telegraph } from "@gen/spec";
import { Renderer2D } from "../src/render2d/Renderer2D";
import { resolveCreateSim } from "../src/player/deps";

interface Look {
  hurtT: number;
  boss: boolean;
  player: boolean;
  tele: boolean;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __hf?: {
      run(n: number): void;
      measure(o: { period: number; frames: number; avg: number }): unknown;
      snap(width: number, look?: Partial<Look>): string;
      info(): Record<string, unknown>;
    };
  }
}

const q = new URLSearchParams(location.search);
const BOSS_ID = 910001;
const MASK_THR = 40;

async function main(): Promise<void> {
  const name = q.get("game") ?? "pumpkin_watch";
  const bundle = (await (await fetch(`./dist/games/${name}.json`)).json()) as { spec: GameSpec; world: BuiltWorld; assets: ResolvedAssets; balance: Record<string, number> };
  const { spec, world } = bundle;
  const boss = spec.bosses.find((b) => b.id === q.get("boss")) ?? spec.bosses[0]!;
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = new Renderer2D();
  await r.init({ canvas, spec, world, assets: bundle.assets, quality: (q.get("quality") as "high" | "low") ?? "high" });
  r.resize(canvas.clientWidth, canvas.clientHeight, 1);
  const sim = resolveCreateSim()!({ spec, world, seed: spec.meta.seed ?? 1, balance: bundle.balance, autostart: true });
  sim.inject({ godMode: true });
  for (let i = 0; i < 30; i++) {
    sim.step(NO_INPUT);
    r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
  }
  const s0 = sim.state;
  const pe = s0.entities.find((e) => e.id === s0.player.entity)!;
  // The boss stands half a tile below the player: drawn in front, its body (scale from the spec) over the player.
  const bx = pe.x, by = pe.y + 0.5;
  const look: Look = { hurtT: -1, boss: true, player: true, tele: true };
  let extra = 0;
  const ring: Telegraph = { shape: "ring", x: bx, y: by, r: 2.2, w: 0.5, dir: 0, t: 0.45 };
  const circle: Telegraph = { shape: "circle", x: pe.x, y: pe.y, r: 1.1, w: 0, dir: 0, t: 0.45 };
  const bossView = (): EntityView => ({
    ...pe, id: BOSS_ID, kind: "boss", ref: boss.id, x: bx, y: by, z: 0, vx: 0, vy: 0, w: 2.4, h: 2.4, facing: -1, dir: Math.PI,
    anim: look.hurtT >= 0 && look.hurtT < 12 ? "hurt" : "idle", animT: Math.max(0, look.hurtT), hurtT: look.hurtT, hp: 80, maxHp: 100,
    flags: 0, scale: boss.look.scale ?? 1, telegraphs: look.tele ? [ring, circle] : [], variant: "", light: 0,
  });
  const state = (): SimState => {
    const s = sim.state;
    const ents: EntityView[] = [];
    // A body left out is drawn as "hidden" (alpha 0), not removed: its lights, camera and warnings stay the same.
    ents.push({ ...pe, anim: look.player ? "idle" : "hidden", animT: 0, hurtT: -1, telegraphs: [] });
    const b = bossView();
    if (!look.boss) b.anim = "hidden";
    ents.push(b);
    return { ...s, tick: s.tick + extra, entities: ents };
  };
  // One frame: the tick moves (the renderer's clock and interpolation run), the sim does not.
  const frame = (dt = 1 / 60) => {
    if (dt > 0) extra++;
    r.frame(state(), [], 1, dt);
  };
  const W = canvas.width, H = canvas.height;
  const read = (): Uint8ClampedArray => {
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(canvas, 0, 0);
    return g.getImageData(0, 0, W, H).data;
  };
  /** The same instant drawn again with `o` changed (dt 0: no time passes), read, then put back. */
  const variant = (o: Partial<Look>): Uint8ClampedArray => {
    const keep = { ...look };
    Object.assign(look, o);
    frame(0);
    const px = read();
    Object.assign(look, keep);
    frame(0);
    return px;
  };
  const maskOf = (a: Uint8ClampedArray, b: Uint8ClampedArray): Uint8Array => {
    const m = new Uint8Array(W * H);
    for (let p = 0, i = 0; p < m.length; p++, i += 4) m[p] = Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > MASK_THR ? 1 : 0;
    return m;
  };
  const boxOf = (m: Uint8Array): Box | null => {
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let p = 0; p < m.length; p++) if (m[p]) {
      const x = p % W, y = (p / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };
  const count = (m: Uint8Array) => m.reduce((t, v) => t + v, 0);
  /** Mean channel difference (0..255) inside a mask. */
  const diffIn = (a: ArrayLike<number>, b: ArrayLike<number>, m: Uint8Array): number => {
    let s = 0, n = 0;
    for (let p = 0, i = 0; p < m.length; p++, i += 4) if (m[p]) {
      s += Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!);
      n++;
    }
    return n ? s / n / 3 : 0;
  };
  /** Mean distance from a pure-white fill (0..255 per channel) inside a mask. */
  const fromWhite = (a: ArrayLike<number>, m: Uint8Array): number => {
    let s = 0, n = 0;
    for (let p = 0, i = 0; p < m.length; p++, i += 4) if (m[p]) {
      s += 765 - a[i]! - a[i + 1]! - a[i + 2]!;
      n++;
    }
    return n ? s / n / 3 : 0;
  };
  /** Share of saturated-white pixels (every channel at least 240) in a box. */
  const whiteShare = (a: ArrayLike<number>, b: Box): number => {
    let n = 0;
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      const i = (y * W + x) * 4;
      if (a[i]! >= 240 && a[i + 1]! >= 240 && a[i + 2]! >= 240) n++;
    }
    return n / Math.max(1, b.w * b.h);
  };
  const avg = (n: number): Float32Array => {
    const acc = new Float32Array(W * H * 4);
    for (let k = 0; k < n; k++) {
      frame();
      const d = read();
      for (let i = 0; i < d.length; i++) acc[i] += d[i]!;
    }
    for (let i = 0; i < acc.length; i++) acc[i] /= n;
    return acc;
  };
  const layer = (r as unknown as { entities: { gfx: Map<number, { visual: { placeholder: boolean } | null; flash: { visible: boolean; alpha: number; blendMode: string; tint: number }; rim: { alpha: number; tint: number }; share: number; luma: number; ghost: { alpha: number; tint: number } | null }> } }).entities;
  const info = () => {
    const g = layer.gfx.get(BOSS_ID), p = layer.gfx.get(pe.id);
    return {
      boss: boss.id, scale: boss.look.scale ?? 1, placeholder: g?.visual?.placeholder ?? null,
      flash: g ? (g.flash.visible ? +g.flash.alpha.toFixed(3) : 0) : null, blend: g?.flash.blendMode, flashTint: g ? g.flash.tint.toString(16) : null,
      rim: g ? +g.rim.alpha.toFixed(3) : null, share: g && g.share !== undefined ? +g.share.toFixed(4) : null, luma: g && g.luma !== undefined ? +g.luma.toFixed(3) : null,
      ghost: p?.ghost ? { alpha: +p.ghost.alpha.toFixed(3), tint: p.ghost.tint.toString(16) } : null,
    };
  };

  window.__hf = {
    run(n) {
      for (let i = 0; i < n; i++) frame();
    },
    info,
    measure({ period, frames, avg: nAvg }) {
      look.hurtT = -1;
      for (let i = 0; i < 20; i++) frame();
      // Footprints, each drawn alone against the same instant without it.
      const none = variant({ boss: false, player: false, tele: false });
      const playerMask = maskOf(variant({ boss: false, player: true, tele: false }), none);
      const teleMask = maskOf(variant({ boss: false, player: false, tele: true }), none);
      const bossMask = maskOf(variant({ boss: true, player: false, tele: false }), none);
      const bossBox = boxOf(bossMask)!;
      // The parts of the player and of the warnings that the boss's body covers.
      const under = (m: Uint8Array) => m.map((v, p) => v & bossMask[p]!);
      const pUnder = under(playerMask), tUnder = under(teleMask);
      // Barrage: a hit every `period` ticks, the hurt time counting one tick a frame.
      const rows: { white: number; playerFromWhite: number; teleFromWhite: number; playerShows: number; teleShows: number; flash: number; rim: number }[] = [];
      let hurt = -1;
      for (let f = 0; f < frames; f++) {
        hurt = f % period === 0 ? 0 : hurt + 1;
        look.hurtT = hurt;
        frame();
        const cur = read();
        const noP = variant({ player: false });
        const noT = variant({ tele: false });
        const inf = info();
        rows.push({
          white: whiteShare(cur, bossBox),
          playerFromWhite: fromWhite(cur, pUnder),
          teleFromWhite: fromWhite(cur, tUnder),
          playerShows: diffIn(cur, noP, pUnder),
          teleShows: diffIn(cur, noT, tUnder),
          flash: inf.flash ?? 0,
          rim: inf.rim ?? 0,
        });
      }
      const max = (k: keyof (typeof rows)[0]) => Math.max(...rows.map((x) => x[k]));
      const min = (k: keyof (typeof rows)[0]) => Math.min(...rows.map((x) => x[k]));
      const mean = (k: keyof (typeof rows)[0]) => rows.reduce((t, x) => t + x[k], 0) / rows.length;
      // Calm against hurt inside the boss's silhouette (the regional flow's rule: difference over the noise floor).
      look.hurtT = -1;
      for (let i = 0; i < 12; i++) frame();
      const calm1 = avg(nAvg), calm2 = avg(nAvg);
      look.hurtT = 1;
      for (let i = 0; i < 12; i++) frame();
      const hurtInfo = info();
      const hurt1 = avg(nAvg), hurt2 = avg(nAvg);
      look.hurtT = -1;
      const nCalm = diffIn(calm1, calm2, bossMask), nHurt = diffIn(hurt1, hurt2, bossMask), d = diffIn(calm1, hurt1, bossMask);
      return {
        bossBox, px: { player: count(playerMask), playerUnderBoss: count(pUnder), tele: count(teleMask), teleUnderBoss: count(tUnder), boss: count(bossMask) },
        barrage: {
          period, frames,
          whiteShareMax: max("white"), whiteShareMean: mean("white"),
          playerFromWhiteMin: min("playerFromWhite"), teleFromWhiteMin: min("teleFromWhite"),
          playerShowsMin: min("playerShows"), playerShowsMean: mean("playerShows"), teleShowsMin: min("teleShows"),
          flashMax: max("flash"), flashMean: mean("flash"), rimMax: max("rim"),
        },
        hurtVsCalm: { diff: d, noiseCalm: nCalm, noiseHurt: nHurt, x: d / Math.max(0.25, nCalm, nHurt), drawn: hurtInfo },
      };
    },
    snap(width, o) {
      const keep = { ...look };
      if (o) Object.assign(look, o);
      frame(0);
      const cv = document.createElement("canvas");
      cv.width = width;
      cv.height = Math.round((canvas.height * width) / canvas.width);
      cv.getContext("2d")!.drawImage(canvas, 0, 0, cv.width, cv.height);
      Object.assign(look, keep);
      return cv.toDataURL("image/png");
    },
  };
  // Let the boss's own art arrive (the library loads it in the background); up to 60 s.
  for (let i = 0; i < 600; i++) {
    frame();
    if (layer.gfx.get(BOSS_ID)?.visual?.placeholder === false) break;
    await new Promise((res) => setTimeout(res, 100));
  }
  for (let i = 0; i < 30; i++) frame();
  window.__ready = true;
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
});
