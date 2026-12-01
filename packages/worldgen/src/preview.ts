/**
 * Debug renderings of an Area: a PPM image (convert to PNG with ImageMagick)
 * and an ASCII map. Tiles by kind, rooms, decor, the route, spawns, anchors
 * and exits.
 */
import { Tile, type Area } from "@gen/spec";

type RGB = [number, number, number];

const TILE_RGB: Record<number, RGB> = {
  [Tile.Empty]: [24, 28, 38],
  [Tile.Solid]: [120, 104, 86],
  [Tile.OneWay]: [196, 160, 90],
  [Tile.Ladder]: [150, 110, 60],
  [Tile.Hazard]: [230, 40, 60],
  [Tile.Water]: [40, 110, 200],
  [Tile.Pit]: [4, 4, 6],
  [Tile.Breakable]: [170, 130, 200],
  [Tile.Low]: [70, 140, 70],
};

const SPAWN_RGB: Record<string, RGB> = {
  enemy: [255, 60, 60],
  boss: [255, 0, 255],
  npc: [0, 230, 255],
  pickup: [255, 255, 255],
  object: [255, 210, 0],
};
const OBJ_RGB: Record<string, RGB> = {
  door: [255, 140, 0],
  chest: [255, 215, 80],
  checkpoint: [60, 255, 120],
  switch: [120, 200, 255],
  moving_platform: [230, 230, 120],
  falling_platform: [200, 170, 100],
};

export function renderPpm(area: Area, scale = 6): Buffer {
  const W = area.w * scale, H = area.h * scale;
  const px = new Uint8Array(W * H * 3);
  const set = (x: number, y: number, c: RGB, a = 1) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    px[i] = px[i]! * (1 - a) + c[0] * a;
    px[i + 1] = px[i + 1]! * (1 - a) + c[1] * a;
    px[i + 2] = px[i + 2]! * (1 - a) + c[2] * a;
  };
  const rect = (x: number, y: number, w: number, h: number, c: RGB, a = 1) => {
    for (let yy = Math.floor(y); yy < y + h; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) set(xx, yy, c, a);
  };
  const outline = (x: number, y: number, w: number, h: number, c: RGB) => {
    for (let xx = x; xx < x + w; xx++) { set(xx, y, c); set(xx, y + h - 1, c); }
    for (let yy = y; yy < y + h; yy++) { set(x, yy, c); set(x + w - 1, yy, c); }
  };
  const line = (x0: number, y0: number, x1: number, y1: number, c: RGB) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  };

  for (let y = 0; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      const t = area.tiles[y * area.w + x]!;
      let c = TILE_RGB[t] ?? [255, 0, 255];
      if (t === Tile.Empty && area.floor) {
        const f = area.floor[y * area.w + x]!;
        const key = area.materials[f]?.key ?? "";
        c = key.endsWith(":path") ? [92, 80, 62] : f ? [52, 58, 48] : c;
      }
      rect(x * scale, y * scale, scale, scale, c);
      // Edge shading on exposed top edges reads as terrain.
      if (t === Tile.Solid && y > 0 && area.tiles[(y - 1) * area.w + x] !== Tile.Solid) rect(x * scale, y * scale, scale, Math.max(1, scale / 4), [150, 200, 110]);
    }
  for (const r of area.rooms) outline(r.rect.x * scale, r.rect.y * scale, r.rect.w * scale, r.rect.h * scale, r.seal ? [255, 90, 90] : [120, 120, 200]);
  for (const d of area.decor) {
    const c: RGB = d.key.startsWith("landmark:") ? [255, 120, 255] : d.light ? [255, 240, 150] : [90, 160, 90];
    const y = area.view === "side" ? d.y * scale - 2 : d.y * scale;
    rect(d.x * scale - 1, y - 1, 2, 2, c, d.light ? 0.9 : 0.6);
  }
  for (let i = 1; i < area.route.length; i++) {
    const a = area.route[i - 1]!, b = area.route[i]!;
    const off = area.view === "side" ? -0.5 : 0;
    line(a.x * scale, (a.y + off) * scale, b.x * scale, (b.y + off) * scale, [200, 200, 255]);
  }
  for (const e of area.exits) outline(e.rect.x * scale, e.rect.y * scale, e.rect.w * scale, e.rect.h * scale, [0, 255, 0]);
  for (const s of area.spawns) {
    const c = (s.kind === "object" && OBJ_RGB[s.objectType ?? ""]) || (s.kind === "object" && s.props?.gate ? OBJ_RGB.door! : SPAWN_RGB[s.kind]!);
    const cx = s.x * scale, cy = (area.view === "side" ? s.y - 0.6 : s.y) * scale;
    const r = s.kind === "boss" ? scale * 1.2 : scale * 0.45;
    if (s.kind === "object" && s.props?.w && s.props?.h && area.view === "side") rect((s.x - s.props.w / 2) * scale, (s.y - s.props.h) * scale, s.props.w * scale, s.props.h * scale, c, 0.7);
    else rect(cx - r, cy - r, r * 2, r * 2, c, s.dormant ? 0.5 : 1);
    for (const p of s.props?.path ?? []) rect(p.x * scale - 1, (area.view === "side" ? p.y - 0.2 : p.y) * scale - 1, 3, 3, c, 0.6);
  }
  for (const [name, p] of Object.entries(area.anchors)) {
    const c: RGB = name === "start" ? [0, 255, 0] : name.startsWith("from:") ? [60, 200, 255] : name.startsWith("to:") ? [0, 160, 0] : [255, 255, 255];
    const cx = p.x * scale, cy = (area.view === "side" ? p.y - 0.5 : p.y) * scale;
    line(cx - scale, cy, cx + scale, cy, c);
    line(cx, cy - scale, cx, cy + scale, c);
  }
  const head = Buffer.from(`P6\n${W} ${H}\n255\n`, "ascii");
  return Buffer.concat([head, Buffer.from(px)]);
}

const TILE_CH: Record<number, string> = {
  [Tile.Empty]: " ", [Tile.Solid]: "#", [Tile.OneWay]: "=", [Tile.Ladder]: "H", [Tile.Hazard]: "^",
  [Tile.Water]: "~", [Tile.Pit]: "O", [Tile.Breakable]: "%", [Tile.Low]: "+",
};

export function renderAscii(area: Area): string {
  const g: string[][] = [];
  for (let y = 0; y < area.h; y++) {
    const row: string[] = [];
    for (let x = 0; x < area.w; x++) {
      const t = area.tiles[y * area.w + x]!;
      let ch = TILE_CH[t] ?? "?";
      if (t === Tile.Empty && area.floor && (area.materials[area.floor[y * area.w + x]!]?.key ?? "").endsWith(":path")) ch = ".";
      row.push(ch);
    }
    g.push(row);
  }
  const put = (x: number, y: number, ch: string) => {
    const xx = Math.floor(x), yy = Math.floor(y);
    if (yy >= 0 && yy < area.h && xx >= 0 && xx < area.w) g[yy]![xx] = ch;
  };
  const yOf = (y: number) => (area.view === "side" ? y - 0.5 : y);
  for (const s of area.spawns) {
    const ch = s.kind === "enemy" ? "e" : s.kind === "boss" ? "B" : s.kind === "npc" ? "N" : s.kind === "pickup" ? "*" :
      s.objectType === "door" || s.props?.gate ? "D" : s.objectType === "chest" ? "C" : s.objectType === "checkpoint" ? "K" : s.objectType === "switch" ? "/" : "o";
    put(s.x, yOf(s.y), ch);
  }
  for (const e of area.exits) put(e.rect.x, e.rect.y + e.rect.h - 1, ">");
  for (const [n, p] of Object.entries(area.anchors)) if (n === "start" || n.startsWith("from:")) put(p.x, yOf(p.y), "@");
  return g.map((r) => r.join("")).join("\n");
}
