import { Rectangle, Texture } from "pixi.js";
import { POSES, inkDrawing, rigFor, wield, type PoseName, type Take, type Tones } from "@gen/design";
import type { AnimName, Drawing, DrawingHold } from "@gen/spec";
import type { VisualFrame } from "../assets/library";
import { makeCanvas } from "../assets/procedural";
import { finish, hatchInto, paintOps } from "./paint";

export interface RigFrame extends VisualFrame {
  tiles: number;
  unit: number;
}

export interface DrawnRig {
  drawing: Drawing;
  hold: DrawingHold;
  tiles: number;
  frame(pose: PoseName, u: number, take?: Partial<Take>): RigFrame;
  strip(pose: PoseName, take?: Partial<Take>): RigFrame[];
  armed(weapon: Drawing | null): DrawnRig;
}

export interface BakeOptions {
  px: number;
  still?: boolean;
  rim?: { color: string; alpha: number };
}

const AIMS = 6;

function takeKey(t: Partial<Take> | undefined): string {
  if (!t || !(t.aim || t.combo || t.heavy || t.turn)) return "";
  return `${t.aim ? Math.round((t.aim / (Math.PI / 2)) * AIMS) : 0}|${t.combo ? t.combo % 2 : 0}|${t.heavy ? 1 : 0}|${t.turn ?? ""}`;
}

function settled(t: Partial<Take> | undefined): Partial<Take> {
  if (!t) return {};
  return { ...t, ...(t.aim ? { aim: (Math.round((t.aim / (Math.PI / 2)) * AIMS) / AIMS) * (Math.PI / 2) } : {}), ...(t.combo ? { combo: t.combo % 2 } : {}) };
}

function rimmed(c: HTMLCanvasElement, g: CanvasRenderingContext2D, cols: number, rows: number, fw: number, fh: number, rim: { color: string; alpha: number }, w: number): void {
  const [s, sg] = makeCanvas(c.width, c.height);
  sg.drawImage(c, 0, 0);
  sg.globalCompositeOperation = "source-in";
  sg.fillStyle = rim.color;
  sg.fillRect(0, 0, c.width, c.height);
  const [r, rg] = makeCanvas(c.width, c.height);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const x = col * fw, y = row * fh;
    rg.save();
    rg.beginPath();
    rg.rect(x, y, fw, fh);
    rg.clip();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      rg.drawImage(s, x, y, fw, fh, x + Math.cos(a) * w, y + Math.sin(a) * w, fw, fh);
    }
    rg.restore();
  }
  g.globalCompositeOperation = "destination-over";
  g.globalAlpha = rim.alpha;
  g.drawImage(r, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}

class StripJob {
  private readonly pics: ReturnType<typeof inkDrawing>[] = [];
  private readonly n: number;
  private readonly k: number;
  private painted = 0;
  private sheet: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; x0: number; y0: number; x1: number; y1: number; fw: number; fh: number; cols: number; rows: number } | null = null;
  private out: RigFrame[] | null = null;

  constructor(private readonly d: Drawing, private readonly t: Tones, private readonly o: BakeOptions, private readonly own: (t: Texture) => void, private readonly pose: PoseName, private readonly take: Partial<Take>) {
    this.n = o.still ? 1 : POSES[pose].n;
    this.k = (o.px * d.tiles) / d.h;
  }

  finish(): RigFrame[] {
    while (!this.out) this.step();
    return this.out;
  }

  step(): boolean {
    if (this.out) return true;
    const { n, pics } = this;
    if (pics.length < n) {
      const i = pics.length;
      pics.push(inkDrawing(this.d, this.t, this.pose, POSES[this.pose].loop ? i / n : n > 1 ? i / (n - 1) : 0, this.take));
    } else if (!this.sheet) this.sheet = this.measure();
    else if (this.painted < n) this.paint(this.painted++);
    else this.out = this.close();
    return !!this.out;
  }

  private measure(): NonNullable<StripJob["sheet"]> {
    const { d, k, n } = this;
    const pad = 5 * (Math.max(d.h, d.w * 0.7) / 120) + (this.o.rim ? 5 : 2) / k;
    const boxes = this.pics.map((p) => p.posed.box);
    const x0 = Math.min(...boxes.map((b) => b.x0)) - pad, y0 = Math.min(...boxes.map((b) => b.y0)) - pad;
    const x1 = Math.max(...boxes.map((b) => b.x1)) + pad, y1 = Math.max(...boxes.map((b) => b.y1)) + pad;
    const fw = Math.max(2, Math.ceil((x1 - x0) * k)), fh = Math.max(2, Math.ceil((y1 - y0) * k));
    const cols = Math.max(1, Math.min(n, Math.floor(2048 / fw))), rows = Math.ceil(n / cols);
    const [c, g] = makeCanvas(fw * cols, fh * rows);
    return { c, g, x0, y0, x1, y1, fw, fh, cols, rows };
  }

  private paint(i: number): void {
    const { d, t, k } = this, { g, x0, y0, fw, fh, cols } = this.sheet!;
    const cx = (i % cols) * fw, cy = Math.floor(i / cols) * fh;
    g.save();
    g.beginPath();
    g.rect(cx, cy, fw, fh);
    g.clip();
    g.setTransform(k, 0, 0, k, cx - x0 * k, cy - y0 * k);
    paintOps(g, this.pics[i]!.ops);
    g.restore();
    finish(g, cx, cy, fw, fh, t, d.kind === "figure" ? 0.7 : 1);
    if (t.family === "ink" && d.kind !== "figure" && fh > 90 && d.tiles > 1.4) hatchInto(g, cx, cy, fw, fh, t.dark, 0.5, "left", this.o.px / 96);
  }

  private close(): RigFrame[] {
    const { d, k, n } = this, { c, g, x0, y0, x1, y1, fw, fh, cols, rows } = this.sheet!;
    if (this.o.rim) rimmed(c, g, cols, rows, fw, fh, this.o.rim, Math.max(1.5, this.o.px / 46));
    const tex = Texture.from(c, true);
    this.own(tex);
    const rig = rigFor(d);
    const mx = d.kind === "figure" ? rig.hip[0] : d.w / 2;
    return this.pics.map((_, i) => ({
      tex: n === 1 ? tex : new Texture({ source: tex.source, frame: new Rectangle((i % cols) * fw, Math.floor(i / cols) * fh, fw, fh) }),
      ax: (mx - x0) / (x1 - x0),
      ay: (rig.foot - y0) / (y1 - y0),
      tiles: fh / this.o.px,
      unit: k,
    }));
  }
}

export type StripAsked = (sheet: Sheet, pose: PoseName, take: Partial<Take> | undefined) => void;

export class Sheet implements DrawnRig {
  private strips = new Map<string, RigFrame[]>();
  private jobs = new Map<string, StripJob>();
  private arms = new Map<Drawing | null, Sheet>();
  readonly hold: DrawingHold;
  readonly tiles: number;

  constructor(readonly drawing: Drawing, private readonly tones: Tones, private readonly o: BakeOptions, private readonly own: (t: Texture) => void, private readonly asked: StripAsked = () => {}) {
    this.hold = drawing.hold ?? "none";
    this.tiles = drawing.tiles;
  }

  armed(weapon: Drawing | null): Sheet {
    let s = this.arms.get(weapon);
    if (!s) this.arms.set(weapon, (s = new Sheet(wield(this.drawing, weapon), this.tones, this.o, this.own, this.asked)));
    return s;
  }

  frame(pose: PoseName, u: number, take?: Partial<Take>): RigFrame {
    const list = this.strip(pose, take);
    const p = POSES[pose];
    const n = list.length;
    const i = p.loop ? Math.floor((((u % 1) + 1) % 1) * n) : Math.min(n - 1, Math.max(0, Math.round(u * (n - 1))));
    return list[i]!;
  }

  strip(pose: PoseName, take?: Partial<Take>): RigFrame[] {
    const k = `${pose}|${takeKey(take)}`;
    let s = this.strips.get(k);
    if (!s) {
      this.strips.set(k, (s = this.job(k, pose, take).finish()));
      this.jobs.delete(k);
      this.asked(this, pose, take);
    }
    return s;
  }

  warm(pose: PoseName, take?: Partial<Take>): boolean {
    const k = `${pose}|${takeKey(take)}`;
    if (this.strips.has(k)) return true;
    const job = this.job(k, pose, take);
    if (!job.step()) return false;
    this.strips.set(k, job.finish());
    this.jobs.delete(k);
    return true;
  }

  private job(k: string, pose: PoseName, take: Partial<Take> | undefined): StripJob {
    let j = this.jobs.get(k);
    if (!j) this.jobs.set(k, (j = new StripJob(this.drawing, this.tones, this.o, this.own, pose, settled(take))));
    return j;
  }

  frames(names: Partial<Record<AnimName, PoseName>>): Partial<Record<AnimName, VisualFrame[]>> {
    const out: Partial<Record<AnimName, VisualFrame[]>> = {};
    for (const [a, p] of Object.entries(names) as [AnimName, PoseName][]) {
      let list: VisualFrame[] | null = null;
      Object.defineProperty(out, a, { enumerable: true, get: () => (list ??= this.strip(p)) });
    }
    return out;
  }
}
