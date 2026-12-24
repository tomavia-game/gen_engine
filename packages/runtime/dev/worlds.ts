import { Tile, type Area, type BuiltWorld, type Decor } from "@gen/spec";

class Grid {
  tiles: number[];
  mat: number[];
  floor: number[];
  constructor(readonly w: number, readonly h: number) {
    this.tiles = new Array(w * h).fill(0);
    this.mat = new Array(w * h).fill(0);
    this.floor = new Array(w * h).fill(1);
  }
  set(x: number, y: number, t: number, m = 1): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.tiles[y * this.w + x] = t;
    this.mat[y * this.w + x] = t === Tile.Solid || t === Tile.Breakable ? m : 0;
  }
  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? Tile.Solid : this.tiles[y * this.w + x]!;
  }
  rect(x: number, y: number, w: number, h: number, t: number, m = 1): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, t, m);
  }
  floorRect(x: number, y: number, w: number, h: number, f: number): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.floor[j * this.w + i] = f;
  }
}

function area(id: string, g: Grid, o: Partial<Area> & Pick<Area, "view" | "biome" | "palette" | "lighting" | "weather">): Area {
  return {
    id, regionId: id, layout: o.view === "side" ? "side_linear" : "top_overworld", w: g.w, h: g.h,
    tiles: g.tiles, mat: g.mat, floor: o.view === "top" ? g.floor : undefined,
    materials: o.materials ?? [{ key: "" }, { key: `terrain:${o.biome}:ground`, cap: `cap:${o.biome}` }, { key: `terrain:${o.biome}:path` }],
    rooms: o.rooms ?? [{ id: "main", rect: { x: 0, y: 0, w: g.w, h: g.h }, beat: "intro", lock: false, seal: false }],
    spawns: [], decor: o.decor ?? [], anchors: o.anchors ?? { start: { x: 4, y: 4 } }, exits: [], backdrop: o.backdrop ?? [], route: [],
    ...o,
  } as Area;
}

const D = (key: string, x: number, y: number, layer: Decor["layer"], scale = 1, extra: Partial<Decor> = {}): Decor => ({ key, x, y, layer, scale, flip: (Math.floor(x * 7 + y * 3) & 1) === 1, ...extra });

export function pinewood(over: Partial<Area> = {}): Area {
  const W = 120, H = 30;
  const g = new Grid(W, H);
  const groundY = (x: number) => {
    if (x < 14) return 20;
    if (x < 20) return 19;
    if (x < 26) return 18;
    if (x < 33) return 19;
    if (x < 38) return 24;
    if (x < 56) return 20;
    if (x < 72) return 16;
    if (x < 96) return 20;
    if (x < 104) return 18;
    return 20;
  };
  for (let x = 0; x < W; x++) g.rect(x, groundY(x), 1, H - groundY(x), Tile.Solid);
  g.rect(33, 20, 5, 4, Tile.Water);
  g.rect(60, 17, 9, 2, Tile.Empty);
  g.rect(60, 19, 9, 1, Tile.Solid);
  g.rect(42, 15, 4, 1, Tile.OneWay);
  g.rect(48, 12, 4, 1, Tile.OneWay);
  for (let y = 16; y < 20; y++) g.set(55, y, Tile.Ladder);
  g.rect(74, 19, 4, 1, Tile.Hazard);
  g.rect(82, 18, 2, 2, Tile.Breakable);
  g.rect(87, 13, 7, 2, Tile.Solid);
  g.rect(88, 15, 5, 1, Tile.Solid);
  g.rect(98, 14, 1, 4, Tile.Solid);
  const decor: Decor[] = [];
  for (let x = 3; x < W; x += 7) {
    if (x > 32 && x < 39) continue;
    decor.push(D("prop:forest:tall", x + (x % 3), groundY(x + (x % 3)), "back", 0.9 + (x % 5) * 0.06, { sway: true }));
  }
  for (let x = 6; x < W; x += 9) decor.push(D("prop:forest:tall", x, Math.min(20, groundY(x)), "far", 0.6));
  for (let x = 5; x < W; x += 6) {
    if (x > 32 && x < 39) continue;
    decor.push(D(x % 12 < 6 ? "prop:forest:bush" : "prop:forest:rock", x + 1.5, groundY(x + 1), "mid", 0.8));
  }
  decor.push(D("prop:forest:sign", 8, 20, "mid", 1));
  decor.push(D("prop:forest:light", 46, 20, "mid", 1));
  decor.push(D("prop:forest:light", 66, 16, "mid", 1));
  for (let x = 12; x < W; x += 23) decor.push(D("prop:forest:bush", x, groundY(x) + 0.4, "front", 1.3));
  for (let x = 2; x < W; x += 3.5) if (groundY(Math.floor(x)) < 24) decor.push(D("prop:forest:small", x, groundY(Math.floor(x)), "mid", 0.7));
  return area("pinewood", g, {
    view: "side", biome: "forest", palette: "misty_morning", lighting: "day", weather: "leaves", decor,
    anchors: { start: { x: 5, y: 20 } }, ...over,
  });
}

export function summit(over: Partial<Area> = {}): Area {
  const W = 46, H = 24;
  const g = new Grid(W, H);
  g.rect(0, 18, W, H - 18, Tile.Solid);
  g.rect(0, 0, 2, H, Tile.Solid);
  g.rect(W - 2, 0, 2, H, Tile.Solid);
  g.rect(8, 13, 5, 1, Tile.OneWay);
  g.rect(33, 13, 5, 1, Tile.OneWay);
  g.rect(18, 17, 10, 1, Tile.Solid);
  const decor: Decor[] = [];
  for (let x = 4; x < W - 3; x += 6) decor.push(D("prop:snow:tall", x, 18, "back", 0.9));
  decor.push(D("prop:snow:light", 6, 18, "mid", 1, { light: { r: 5, color: "#ff9a4a" } }));
  decor.push(D("prop:snow:light", W - 6, 18, "mid", 1, { light: { r: 5, color: "#ff9a4a" } }));
  decor.push(D("landmark:beacon_dais", 23, 17, "back", 1));
  for (let x = 3; x < W; x += 5) decor.push(D("prop:snow:rock", x, 18, "mid", 0.7));
  return area("summit", g, {
    view: "side", biome: "snow", palette: "ember_dusk", lighting: "night", weather: "embers", decor,
    anchors: { start: { x: 8, y: 18 } }, rooms: [{ id: "arena", rect: { x: 0, y: 0, w: W, h: H }, beat: "boss", lock: true, seal: true }], ...over,
  });
}

export function town(over: Partial<Area> = {}): Area {
  const W = 56, H = 40;
  const g = new Grid(W, H);
  g.rect(0, 0, W, 2, Tile.Solid);
  g.rect(0, H - 2, W, 2, Tile.Solid);
  g.rect(0, 0, 2, H, Tile.Solid);
  g.rect(W - 2, 0, 2, H, Tile.Solid);
  g.rect(5, 11, 7, 4, Tile.Solid);
  g.rect(28, 9, 8, 5, Tile.Solid);
  g.rect(40, 24, 7, 4, Tile.Solid);
  g.rect(20, 23, 8, 6, Tile.Water);
  for (const [x, y] of [[20, 23], [27, 23], [20, 28], [27, 28]]) g.set(x!, y!, Tile.Empty);
  g.rect(44, 8, 4, 3, Tile.Pit);
  g.rect(4, 31, 11, 1, Tile.Low);
  g.rect(6, 34, 3, 2, Tile.Hazard);
  g.rect(48, 32, 2, 2, Tile.Breakable);
  g.floorRect(0, 17, W, 3, 2);
  g.floorRect(15, 0, 3, H, 2);
  g.floorRect(32, 11, 3, 6, 2);
  const decor: Decor[] = [];
  const blocked = (x: number, y: number) => g.get(Math.floor(x), Math.floor(y)) !== Tile.Empty || g.floor[Math.floor(y) * W + Math.floor(x)] === 2;
  const pts: [number, number][] = [[4, 5], [22, 4], [26, 13], [5, 13], [42, 15], [50, 6], [50, 16], [36, 31], [10, 25], [30, 34], [52, 37], [4, 37], [24, 9]];
  for (const [x, y] of pts) if (!blocked(x, y)) decor.push(D("prop:village:tall", x, y, "mid", 0.95, { sway: true }));
  for (let i = 0; i < 26; i++) {
    const x = 3 + ((i * 37) % 50), y = 3 + ((i * 23) % 34);
    if (blocked(x, y)) continue;
    decor.push(D(i % 3 ? "prop:village:bush" : "prop:village:rock", x + 0.5, y + 0.5, "mid", 0.75));
  }
  for (let i = 0; i < 40; i++) {
    const x = 3 + ((i * 29) % 50), y = 3 + ((i * 17) % 35);
    if (!blocked(x, y)) decor.push(D("prop:village:small", x + 0.3, y + 0.6, "back", 0.6));
  }
  for (const x of [6, 22, 38, 50]) decor.push(D("prop:village:light", x, 16.6, "mid", 0.9));
  decor.push(D("prop:village:sign", 19, 21.5, "mid", 0.9));
  return area("town", g, {
    view: "top", biome: "village", palette: "golden_hour", lighting: "dusk", weather: "fireflies", decor,
    anchors: { start: { x: 13, y: 16.5 } },
    materials: [{ key: "" }, { key: "terrain:village:floor" }, { key: "terrain:village:path" }],
    ...over,
  });
}

export function crypt(over: Partial<Area> = {}): Area {
  const W = 48, H = 36;
  const g = new Grid(W, H);
  g.rect(0, 0, W, H, Tile.Solid);
  const rooms = [[3, 3, 14, 10], [24, 3, 18, 11], [3, 20, 16, 12], [26, 19, 18, 13]];
  for (const [x, y, w, h] of rooms) g.rect(x!, y!, w!, h!, Tile.Empty);
  g.rect(17, 7, 7, 3, Tile.Empty);
  g.rect(9, 13, 3, 7, Tile.Empty);
  g.rect(33, 14, 3, 5, Tile.Empty);
  g.rect(19, 25, 7, 3, Tile.Empty);
  g.rect(30, 23, 4, 4, Tile.Pit);
  g.rect(8, 25, 3, 2, Tile.Hazard);
  g.rect(36, 8, 2, 2, Tile.Solid);
  g.rect(28, 8, 2, 2, Tile.Solid);
  g.floorRect(26, 21, 16, 9, 2);
  const decor: Decor[] = [];
  for (const [x, y] of [[4, 3.4], [16, 3.4], [25, 3.4], [41, 3.4], [4, 20.4], [18, 20.4], [27, 19.4], [43, 19.4]]) decor.push(D("prop:dungeon:light", x!, y!, "mid", 0.8, { light: { r: 4.5, color: "#ffb05a" } }));
  for (const [x, y] of [[6, 10], [14, 6], [38, 12], [12, 29], [40, 30], [28, 30]]) decor.push(D("prop:dungeon:container", x!, y!, "mid", 0.8));
  return area("crypt", g, {
    view: "top", biome: "dungeon", palette: "deep_cave", lighting: "dark", weather: "dust", decor,
    anchors: { start: { x: 10, y: 9 } },
    rooms: rooms.map(([x, y, w, h], i) => ({ id: `r${i}`, rect: { x: x!, y: y!, w: w!, h: h! }, beat: "combat_room", lock: true, seal: false })),
    ...over,
  });
}

export function sideCourse(over: Partial<Area> = {}): Area {
  const W = 220, H = 30, floor = 20;
  const g = new Grid(W, H);
  g.rect(0, floor, W, H - floor, Tile.Solid);
  g.rect(0, 0, 2, H, Tile.Solid);
  g.rect(W - 2, 0, 2, H, Tile.Solid);
  g.rect(150, floor - 2, 30, 2, Tile.Solid);
  const look = pinewood();
  const decor: Decor[] = [];
  for (let x = 6; x < W; x += 4) decor.push(D("prop:forest:rock", x, floor, "back", 0.7));
  return area("pinewood", g, { view: "side", biome: look.biome, palette: look.palette, lighting: look.lighting, weather: "none", backdrop: look.backdrop, decor, anchors: { start: { x: 14.5, y: floor } }, ...over });
}

export function topCourse(over: Partial<Area> = {}): Area {
  const W = 140, H = 44;
  const g = new Grid(W, H);
  g.rect(0, 0, W, 2, Tile.Solid);
  g.rect(0, H - 2, W, 2, Tile.Solid);
  g.rect(0, 0, 2, H, Tile.Solid);
  g.rect(W - 2, 0, 2, H, Tile.Solid);
  const look = town();
  const decor: Decor[] = [];
  for (let x = 6; x < W; x += 4) for (const y of [8, 16, 28, 36]) decor.push(D("prop:village:bush", x, y, "mid", 0.7));
  return area("town", g, { view: "top", biome: look.biome, palette: look.palette, lighting: look.lighting, weather: "none", decor, anchors: { start: { x: 14.5, y: 22.5 } }, ...over });
}

export const SCENES: Record<string, (over?: Partial<Area>) => Area> = { pinewood, summit, town, crypt, sideCourse, topCourse };

export function worldFor(scene: string, over: Partial<Area> = {}): BuiltWorld {
  const a = (SCENES[scene] ?? pinewood)(over);
  return { seed: 1, areas: { [a.id]: a }, startArea: a.id, startAnchor: "start" };
}
