import { SCAR_KINDS, type Drawing, type DrawingShape, type ScarKind } from "@gen/spec";
import type { Rand } from "../rand";
import { box, limb, oval, poly, smooth, type Pt } from "../shapes";
import { S, drawing, part } from "./kit";

export const isScarKind = (k: string): k is ScarKind => Object.hasOwn(SCAR_KINDS, k);

type Colors = Drawing["colors"];
type Shapes = (DrawingShape | false)[];

const BASE: Colors = { cloth: "#5c6f40", cloth2: "#7d766a", wood: "#5f4631", metal: "#7e8589", dark: "#1a1a1b", light: "#cfc8b6", accent: "#b8472b", hair: "#3a4a2a", skin: "#7f98a0", glow: "#ffcf7f" };
const TINTS: Record<ScarKind, Colors> = {
  burned: { cloth: "#4a423d", cloth2: "#5a514b", wood: "#33271f", light: "#7d7168", metal: "#5c5550", glow: "#ff7a2e", dark: "#120e0c" },
  flooded: { cloth: "#4e6a50", light: "#8f9a92", wood: "#4a3f33", skin: "#4f8296", cloth2: "#66706c" },
  collapsed: { light: "#a79c89", cloth2: "#857a6b", wood: "#5a4636" },
  frozen: { cloth: "#8fb0bd", cloth2: "#8ea3b0", light: "#eef5f8", wood: "#5c5a5e", skin: "#b4dbe8", hair: "#6c92a2", glow: "#d6f3ff" },
  overgrown: { cloth: "#4c7a34", hair: "#325a26", light: "#a8a58c", accent: "#d987a0" },
  emptied: { light: "#8d877a", cloth2: "#6a645b", wood: "#5b4c3e", cloth: "#6f6b52" },
  rebuilt: { light: "#efe6d0", wood: "#a4743f", cloth2: "#b5523a", accent: "#e0a63c", glow: "#ffe09a", cloth: "#6f9a4a" },
  occupied: { light: "#8a8174", cloth2: "#4b4642", wood: "#4a372a", accent: "#c23326", glow: "#ff8f45" },
};

export const SCAR_PIECES: { readonly [K in ScarKind]: { flat: readonly string[]; upright: readonly string[]; air: readonly string[] } } = {
  burned: { flat: ["ash", "ash", "embers"], upright: ["stump", "beams", "stump"], air: ["smoke"] },
  flooded: { flat: ["puddle", "puddle", "planks"], upright: ["reeds", "barrel"], air: [] },
  collapsed: { flat: ["shards", "shards", "dust"], upright: ["rubble", "beams", "rubble"], air: [] },
  frozen: { flat: ["drift", "drift", "sheet"], upright: ["spikes", "snowpile"], air: [] },
  overgrown: { flat: ["moss", "moss", "petals"], upright: ["fern", "creeper", "fern"], air: [] },
  emptied: { flat: ["litter", "litter", "dust"], upright: ["boards", "crate"], air: [] },
  rebuilt: { flat: ["petals", "newpath"], upright: ["planter", "bunting", "planter"], air: [] },
  occupied: { flat: ["tracks", "tracks"], upright: ["barricade", "banner", "barricade"], air: ["smoke"] },
};

export function buildScar(kind: ScarKind, piece: string, r: Rand, modern: boolean): Drawing {
  const colors = { ...BASE, ...TINTS[kind] };
  const make = (w: number, h: number, tiles: number, shapes: Shapes, glow?: DrawingShape[]) => drawing("place", w, h, tiles, colors, [part("body", w / 2, h, 0, shapes), glow ? part("glow", w / 2, h / 2, 2, glow) : null]);
  if (piece === "house") return modern ? block(kind, r, make) : house(kind, r, make);
  if (piece === "tree") return tree(kind, r, make);
  return dressing(piece, r, make);
}

type Make = (w: number, h: number, tiles: number, shapes: Shapes, glow?: DrawingShape[]) => Drawing;

const WALL: Pt[] = [[28, 76], [146, 76], [146, 152], [28, 152]];
const frame = (): Shapes => [S("wood", box(28, 76, 6, 76)), S("wood", box(140, 76, 6, 76)), S("wood", box(84, 76, 5, 76)), S("wood", box(28, 108, 118, 5))];
const roof = (shade = -0.05): Shapes => [S("cloth2", poly([[8, 82], [50, 16], [124, 16], [166, 82]]), shade), S("cloth2", poly([[8, 82], [50, 16], [59, 16], [21, 82]]), shade + 0.2), S("cloth2", box(114, 2, 14, 34), 0.05)];

function house(kind: ScarKind, r: Rand, make: Make): Drawing {
  const j = (n: number) => r.between(-n, n);
  switch (kind) {
    case "burned":
      return make(174, 152, 3.5, [
        S("light", poly([[28, 152], [28, 92], [38, 84], [50, 96], [64, 80], [78, 104], [92, 92], [104, 116], [118, 108], [130, 122], [146, 112], [146, 152]]), -0.3),
        S("dark", poly([[42, 152], [42, 116], [54, 108], [70, 114], [72, 152]]), 0.02), S("dark", poly([[100, 152], [102, 124], [122, 120], [124, 152]])),
        S("wood", box(26, 60, 7, 92)), S("wood", limb(143, 152, 7, 140, 66, 5)), S("wood", limb(87, 152, 6, 84, 30, 5)),
        S("wood", limb(12, 86, 6, 88, 18, 4)), S("wood", limb(86, 20, 5, 128, 60, 4)), S("wood", limb(30, 68, 4, 92, 74, 4), 0.1), S("wood", limb(44, 60, 4, 58, 104, 3)), S("wood", limb(64, 40, 4, 74, 92, 3), 0.08),
        S("wood", limb(110, 148, 6, 160, 102, 4), 0.14), S("cloth2", poly([[114, 152], [116, 104], [120, 84], [130, 88], [132, 152]]), 0.1),
        S("cloth", smooth([[14, 152], [34, 140], [70, 146], [104, 138], [146, 144], [168, 152]], 0.4), 0.06),
      ], [S("glow", oval(54, 147, 9, 3)), S("glow", oval(112, 146, 7, 2.6)), S("glow", box(85, 62, 3, 12)), S("glow", box(140, 104, 3, 10))]);
    case "collapsed":
      return make(174, 130, 3.1, [
        S("light", poly([[28, 130], [28, 30], [48, 22], [62, 40], [70, 34], [80, 66], [94, 78], [100, 130]]), -0.12), S("wood", box(28, 28, 6, 102)), S("dark", box(44, 62, 24, 22)), S("wood", box(28, 92, 62, 5)),
        S("cloth2", poly([[56, 130], [74, 96], [96, 82], [118, 90], [140, 76], [160, 104], [172, 130]]), -0.06), S("cloth2", poly([[96, 82], [118, 90], [112, 112], [86, 116]]), 0.16), S("cloth2", poly([[140, 76], [160, 104], [142, 112], [128, 96]]), 0.1),
        S("wood", limb(66, 120, 6, 150, 62, 5)), S("wood", limb(108, 128, 6, 92, 58, 4), 0.1), S("wood", limb(120, 118, 5, 170, 92, 4), -0.1), S("light", poly([[18, 130], [28, 114], [48, 116], [58, 130]]), -0.2), S("light", poly([[88, 130], [98, 118], [114, 122], [118, 130]]), 0.04),
      ]);
    case "flooded":
      return make(174, 152, 3.6, [S("light", poly(WALL), -0.18), ...frame(), ...roof(-0.1), S("dark", box(100, 112, 26, 40)), S("dark", box(44, 88, 26, 16)), S("light", box(28, 122, 118, 30), -0.5), S("skin", smooth([[0, 146], [30, 138], [70, 141], [110, 137], [150, 140], [174, 146], [170, 152], [4, 152]], 0.4), 0.06), S("light", box(18, 144, 40, 1.8, 1), 0.2), S("light", box(98, 142, 46, 1.8, 1), 0.2)]);
    case "frozen":
      return make(174, 152, 3.6, [S("light", poly(WALL), -0.34), ...frame(), ...roof(-0.1), S("dark", box(100, 112, 26, 40)), S("skin", box(44, 88, 26, 16), -0.1),
        S("light", smooth([[2, 84], [18, 62], [48, 12], [66, 6], [112, 8], [130, 14], [156, 60], [172, 84], [150, 88], [128, 82], [104, 90], [80, 82], [56, 90], [30, 83]], 0.34), 0.1), S("light", smooth([[110, 4], [121, -2], [132, 4], [130, 10], [112, 10]], 0.4), 0.14),
        ...[22, 40, 62, 90, 116, 146].map((x, i) => S("skin", poly([[x - 3, 84], [x + 3, 84], [x, 98 + ((i * 7) % 12)]]), 0.2)), S("light", smooth([[8, 152], [26, 138], [60, 142], [96, 146], [134, 138], [168, 152]], 0.4), 0.05)]);
    case "overgrown":
      return make(174, 154, 3.7, [S("light", poly([[28, 78], [146, 78], [146, 154], [28, 154]]), -0.28), ...frame(), ...roof(-0.18), S("dark", box(100, 114, 26, 40)), S("dark", box(44, 90, 26, 16)),
        ...([[30, 60, 26, 20], [66, 26, 30, 18], [112, 22, 24, 16], [146, 66, 24, 22], [34, 112, 16, 34], [140, 116, 16, 34]] as const).map(([x, y, w, h], i) => S("cloth", leaves(x, y, w, h, r), i % 2 ? 0.08 : -0.1)),
        S("hair", smooth([[76, 80], [80, 100], [74, 122], [80, 142], [84, 122], [80, 100], [84, 80]], 0.4)), S("cloth", leaves(80, 130, 9, 16, r), 0.12), S("cloth", leaves(118, 104, 20, 8, r), 0.14), S("cloth", leaves(87, 150, 84, 9, r), -0.14), S("accent", oval(36, 98, 3)), S("accent", oval(142, 102, 3)), S("accent", oval(70, 22, 3))]);
    case "emptied":
      return make(174, 152, 3.6, [S("light", poly(WALL), -0.2), ...frame(), ...roof(-0.14), S("dark", poly([[60, 34], [80, 30], [88, 52], [70, 60]])), S("wood", limb(62, 40, 3, 86, 48, 3)), S("dark", box(100, 112, 26, 40)), S("wood", poly([[126, 112], [142, 118], [142, 152], [126, 152]]), 0.14), S("dark", box(44, 88, 26, 16)), S("wood", limb(40, 90, 5, 76, 102, 5), 0.16), S("wood", limb(40, 102, 5, 76, 90, 5), 0.06), S("cloth", smooth([[20, 152], [26, 138], [32, 150], [40, 134], [46, 152]], 0.2))]);
    case "rebuilt":
      return make(174, 152, 3.7, [S("light", poly(WALL)), ...frame(), ...roof(0.05), S("accent", poly([[92, 104], [134, 104], [138, 114], [88, 114]])), S("wood", box(100, 112, 26, 40), -0.2), S("dark", box(42, 86, 30, 20)), S("wood", box(40, 106, 34, 5), 0.1), S("cloth", leaves(57, 104, 16, 6, r)), S("accent", oval(50, 102, 2.4)), S("accent", oval(62, 101, 2.4)), S("wood", box(4, 40, 4, 112), 0.1), S("wood", box(2, 84, 26, 4), 0.2), S("wood", box(2, 118, 26, 4), 0.2)], [S("glow", box(45, 89, 24, 14))]);
    case "occupied":
      return make(178, 160, 3.8, [S("light", poly([[30, 84], [148, 84], [148, 160], [30, 160]]), -0.3), S("wood", box(30, 84, 6, 76)), S("wood", box(142, 84, 6, 76)), S("wood", box(30, 114, 118, 5)), S("cloth2", poly([[10, 90], [52, 24], [126, 24], [168, 90]]), -0.1), S("dark", box(100, 118, 28, 42)), S("dark", box(44, 94, 28, 18)),
        S("wood", box(86, 0, 4, 34)), S("accent", poly([[90, 2], [126, 6], [116, 15], [126, 24], [90, 24]])), S("accent", poly([[52, 114], [74, 114], [74, 146], [63, 138], [52, 146]]), -0.1),
        ...[2, 16, 30, 134, 148, 162].map((x) => S("wood", poly([[x, 160], [x, 122 + j(5)], [x + 6, 110 + j(5)], [x + 12, 122], [x + 12, 160]]), 0.05)), S("wood", box(0, 136, 44, 5), -0.2), S("wood", box(132, 136, 44, 5), -0.2)], [S("glow", box(48, 98, 20, 10))]);
  }
}

function block(kind: ScarKind, r: Rand, make: Make): Drawing {
  const panes = (fill: "dark" | "skin" | "accent", shade = 0): Shapes => [0, 1, 2].flatMap((i) => [S(fill, box(18 + i * 42, 26, 26, 20), shade), S(fill, box(18 + i * 42, 58, 26, 20), shade)]);
  const shell = (shade: number): Shapes => [S("cloth2", box(8, 12, 134, 128, 1), shade), S("cloth2", box(4, 6, 142, 9, 1), shade + 0.2)];
  const shop = (shade = 0): Shapes => [S("dark", box(18, 96, 70, 44), shade), S("dark", box(104, 92, 26, 48), shade)];
  switch (kind) {
    case "burned":
      return make(150, 140, 3.4, [S("cloth2", poly([[8, 140], [8, 22], [20, 14], [36, 30], [52, 18], [66, 44], [84, 32], [96, 58], [112, 46], [126, 70], [142, 62], [142, 140]]), -0.1), S("dark", box(18, 40, 26, 22)), S("dark", poly([[60, 62], [86, 54], [86, 82], [60, 82]])), S("dark", box(102, 74, 26, 14)), ...shop(), S("metal", limb(66, 44, 3, 62, 8, 2), -0.3), S("metal", limb(112, 46, 3, 122, 16, 2), -0.3), S("wood", limb(20, 136, 6, 86, 100, 5)), S("cloth", smooth([[2, 140], [30, 128], [70, 134], [110, 126], [148, 140]], 0.4), 0.08)], [S("glow", oval(50, 135, 11, 3)), S("glow", box(24, 54, 12, 5)), S("glow", oval(116, 134, 7, 2.6))]);
    case "collapsed":
      return make(160, 130, 3.2, [S("cloth2", poly([[8, 130], [8, 8], [54, 8], [60, 34], [76, 44], [74, 70], [92, 82], [98, 130]])), S("dark", box(18, 22, 26, 20)), S("dark", box(18, 56, 26, 20)), S("dark", box(18, 92, 40, 38)), S("light", poly([[56, 130], [72, 100], [98, 86], [126, 96], [146, 84], [160, 130]]), -0.14), S("light", poly([[98, 86], [126, 96], [112, 116], [88, 112]]), 0.08), S("metal", limb(70, 110, 4, 144, 58, 3), -0.2), S("metal", limb(110, 122, 4, 96, 60, 3), -0.1)]);
    case "flooded":
      return make(160, 142, 3.4, [...shell(-0.08), ...panes("dark"), ...shop(), S("cloth2", box(8, 112, 134, 30), -0.4), S("skin", smooth([[0, 138], [34, 128], [78, 132], [120, 127], [160, 138], [154, 142], [6, 142]], 0.4), 0.05), S("light", box(24, 134, 40, 1.8, 1), 0.2), S("light", box(90, 133, 40, 1.8, 1), 0.2)]);
    case "frozen":
      return make(150, 142, 3.4, [...shell(-0.05), ...panes("skin", -0.1), ...shop(), S("light", smooth([[0, 14], [6, 2], [50, -2], [96, 3], [144, 0], [150, 14], [132, 20], [110, 14], [84, 22], [56, 15], [28, 21]], 0.36), 0.12), ...[14, 34, 60, 92, 118, 138].map((x, i) => S("skin", poly([[x - 3, 16], [x + 3, 16], [x, 30 + ((i * 7) % 11)]]), 0.2)), S("light", smooth([[0, 142], [22, 130], [70, 136], [118, 129], [150, 142]], 0.4), 0.08)]);
    case "overgrown":
      return make(154, 142, 3.4, [...shell(-0.14), ...panes("dark"), ...shop(), ...([[20, 16, 30, 16], [70, 10, 34, 13], [130, 22, 22, 26], [14, 74, 14, 40], [140, 96, 14, 44], [62, 88, 26, 9]] as const).map(([x, y, w, h], i) => S("cloth", leaves(x, y, w, h, r), i % 2 ? 0.08 : -0.1)), S("cloth", leaves(76, 138, 74, 9, r), -0.14), S("accent", oval(22, 60, 3)), S("accent", oval(136, 72, 3))]);
    case "emptied":
      return make(150, 140, 3.4, [...shell(-0.1), ...panes("dark"), ...shop(), S("wood", limb(16, 104, 6, 90, 124, 6), 0.1), S("wood", limb(16, 126, 6, 90, 106, 6)), S("wood", limb(100, 104, 6, 134, 118, 6), 0.1), S("wood", limb(16, 30, 4, 46, 42, 4)), S("light", poly([[108, 122], [124, 120], [126, 134], [110, 136]]))]);
    case "rebuilt":
      return make(150, 140, 3.5, [S("light", box(8, 12, 134, 128, 1), -0.08), S("cloth2", box(4, 6, 142, 9, 1), 0.1), ...panes("dark"), ...shop(), S("accent", poly([[12, 84], [94, 84], [98, 98], [8, 98]])), S("wood", box(107, 95, 20, 45), 0.1), S("cloth", leaves(134, 134, 9, 9, r))], [S("glow", box(21, 100, 64, 22)), S("glow", box(20, 28, 22, 16)), S("glow", box(104, 60, 22, 16))]);
    case "occupied":
      return make(156, 150, 3.6, [S("cloth2", box(10, 22, 134, 128, 1), -0.1), S("cloth2", box(6, 16, 142, 9, 1), 0.1), S("dark", box(20, 36, 26, 20)), S("dark", box(62, 36, 26, 20)), S("dark", box(104, 36, 26, 20)), S("dark", box(20, 106, 70, 44)), S("dark", box(106, 102, 26, 48)), S("accent", poly([[56, 60], [96, 60], [96, 98], [76, 88], [56, 98]])), S("light", poly([[76, 66], [84, 76], [76, 86], [68, 76]])), S("metal", box(4, 128, 100, 5), -0.2), ...[6, 28, 50, 72, 94].map((x) => S("metal", limb(x, 150, 4, x + 12, 118, 3), -0.15)), S("wood", box(16, 134, 80, 16, 1), 0.05)], [S("glow", box(24, 40, 18, 12)), S("glow", box(108, 40, 18, 12))]);
  }
}

function leaves(cx: number, cy: number, rx: number, ry: number, r: Rand): string {
  const n = 9, pts: Pt[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, k = (i % 2 ? 0.74 : 1) * r.between(0.9, 1.1);
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return poly(pts);
}

function tree(kind: ScarKind, r: Rand, make: Make): Drawing {
  const j = (n: number) => r.between(-n, n);
  const bare: Shapes = [S("wood", poly([[60, 170], [64, 118], [58, 70], [66, 60], [74, 72], [74, 118], [82, 170]])), S("wood", limb(66, 92, 8, 26 + j(6), 46, 3)), S("wood", limb(70, 78, 7, 104 + j(6), 26, 3)), S("wood", limb(66, 66, 7, 56 + j(8), 12, 2.4)), S("wood", limb(42, 62, 4, 22, 28 + j(6), 1.8)), S("wood", limb(90, 48, 4, 112, 52 + j(6), 1.8))];
  switch (kind) {
    case "burned":
      return make(140, 170, r.between(2.8, 3.8), [...bare, S("cloth", smooth([[36, 170], [58, 160], [90, 162], [110, 170]], 0.4), 0.1)], [S("glow", box(68, 122, 3, 14)), S("glow", box(64, 98, 2.4, 9))]);
    case "collapsed":
      return make(150, 60, 1.4, [S("wood", limb(20, 44, 16, 140, 30, 9)), S("wood", limb(80, 36, 5, 104, 6, 3)), S("wood", poly([[4, 60], [10, 30], [18, 40], [26, 26], [32, 60]]), 0.1), S("cloth", leaves(128, 26, 22, 14, r))]);
    case "frozen":
      return make(140, 170, r.between(3, 3.8), [...bare, S("light", leaves(28, 42, 24, 11, r), 0.05), S("light", leaves(102, 24, 26, 12, r), 0.1), S("light", leaves(60, 12, 20, 10, r), 0.08), S("skin", poly([[24, 50], [30, 50], [27, 68]]), 0.2), S("skin", poly([[96, 32], [102, 32], [99, 52]]), 0.2), S("light", smooth([[34, 170], [56, 158], [92, 160], [112, 170]], 0.4), 0.1)]);
    default:
      return make(140, 170, r.between(3, 3.8), bare);
  }
}

function dressing(piece: string, r: Rand, make: Make): Drawing {
  const j = (n: number) => r.between(-n, n);
  const patch = (w: number, h: number, jag = 0.24): string => {
    const pts: Pt[] = [], n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, k = 1 + j(jag);
      pts.push([w / 2 + (Math.cos(a) * w * k) / 2.5, h / 2 + (Math.sin(a) * h * k) / 2.5]);
    }
    return smooth(pts, 0.4);
  };
  const chips = (n: number, fill: DrawingShape["fill"], size: number): Shapes => Array.from({ length: n }, () => {
    const x = r.between(12, 88), y = r.between(8, 34), q = size * r.between(0.6, 1.3);
    return S(fill, poly([[x - q, y + q * 0.4], [x - q * 0.2, y - q * 0.6], [x + q, y - q * 0.1], [x + q * 0.5, y + q * 0.6]]), j(0.15));
  });
  const beam = (x0: number, y0: number, x1: number, y1: number, w = 6): DrawingShape => S("wood", limb(x0, y0, w, x1, y1, w * 0.8), j(0.12));
  switch (piece) {
    case "ash": return make(100, 44, 1.1, [S("dark", patch(100, 44), 0.06), S("cloth2", patch(66, 26), 0.1), ...chips(5, "wood", 5)]);
    case "embers": return make(100, 44, 1, [S("dark", patch(96, 40), 0.04), ...chips(4, "wood", 6)], Array.from({ length: 6 }, () => S("glow", oval(r.between(26, 74), r.between(12, 32), r.between(1.6, 3.4), 1.4))));
    case "stump": return make(60, 70, r.between(0.8, 1.5), [S("wood", poly([[16, 70], [20, 34], [16, 16], [24, 24], [28, 4], [34, 20], [42, 10], [40, 36], [46, 70]])), S("wood", poly([[16, 70], [20, 34], [16, 16], [24, 24], [27, 70]]), 0.16)], [S("glow", box(30, 38, 2, 9))]);
    case "beams": return make(120, 70, 1.4, [beam(8, 68, 92, 18, 9), beam(30, 66, 58, 4, 8), beam(62, 68, 114, 40, 8), S("cloth2", smooth([[6, 70], [30, 58], [64, 62], [96, 56], [116, 70]], 0.4))]);
    case "smoke": return make(110, 260, 5.4, [S("dark", smooth([[50, 260], [40, 214], [56, 170], [34, 128], [58, 84], [40, 44], [66, 4], [96, 30], [80, 74], [100, 112], [78, 154], [88, 204], [64, 238]], 0.5), 0.2), S("dark", smooth([[54, 250], [50, 210], [66, 168], [50, 130], [70, 86], [62, 50], [78, 26], [74, 72], [88, 112], [68, 156], [74, 206]], 0.5), 0.32)]);
    case "puddle": return make(120, 50, r.between(1, 1.5), [S("skin", patch(120, 50, 0.16), -0.12), S("skin", patch(92, 32, 0.12), 0.04), S("light", box(40, 18, 26, 1.8, 1), 0.1), S("light", box(58, 28, 18, 1.8, 1), 0.1)]);
    case "planks": return make(110, 46, 0.9, [S("skin", patch(110, 46, 0.14)), beam(18, 14, 82, 30, 7), beam(38, 36, 92, 18, 6)]);
    case "reeds": return make(60, 80, r.between(1, 1.6), Array.from({ length: 7 }, (_, i) => S("cloth", limb(12 + i * 6, 80, 3.4, 8 + i * 7.6 + j(4), 12 + j(9), 1.2), j(0.2))));
    case "barrel": return make(70, 54, 0.9, [S("wood", smooth([[12, 16], [58, 8], [66, 26], [60, 42], [16, 46], [6, 30]], 0.3)), S("metal", limb(24, 12, 4, 27, 46, 4), -0.2), S("metal", limb(46, 9, 4, 49, 44, 4), -0.2), S("skin", smooth([[0, 48], [22, 42], [50, 44], [70, 49], [60, 54], [8, 54]], 0.4))]);
    case "shards": return make(100, 42, 0.9, [...chips(5, "cloth2", 8), ...chips(4, "light", 5)]);
    case "dust": return make(110, 46, 1.1, [S("light", patch(110, 46), -0.22), ...chips(4, "cloth2", 4)]);
    case "rubble": return make(120, 74, r.between(1.2, 1.9), [S("cloth2", poly([[4, 74], [18, 44], [44, 48], [56, 74]]), -0.1), S("cloth2", poly([[36, 74], [48, 26], [76, 10], [94, 34], [100, 74]])), S("cloth2", poly([[48, 26], [76, 10], [80, 34], [58, 44]]), 0.18), S("light", poly([[80, 74], [90, 50], [112, 52], [118, 74]]), -0.1), S("light", poly([[22, 74], [32, 60], [46, 64], [50, 74]]), 0.04), beam(26, 62, 70, 12, 6)]);
    case "drift": return make(120, 44, r.between(1.1, 1.7), [S("light", patch(120, 44, 0.16), -0.04), S("light", patch(84, 26, 0.12), 0.14)]);
    case "sheet": return make(120, 50, 1.4, [S("skin", patch(120, 50, 0.14)), S("light", limb(34, 18, 1.6, 76, 30, 1.2)), S("light", limb(60, 25, 1.4, 54, 38, 1)), S("light", limb(76, 30, 1.4, 88, 20, 1))]);
    case "spikes": return make(80, 90, r.between(1, 1.7), [S("skin", poly([[6, 90], [18, 38], [30, 90]]), -0.1), S("skin", poly([[24, 90], [42, 4], [56, 90]]), 0.05), S("light", poly([[42, 4], [56, 90], [44, 90]]), 0), S("skin", poly([[50, 90], [66, 46], [76, 90]]), -0.05)]);
    case "snowpile": return make(100, 46, 1, [S("light", smooth([[2, 46], [16, 22], [42, 8], [66, 16], [88, 28], [98, 46]], 0.44), 0), S("light", smooth([[26, 26], [42, 12], [60, 18], [48, 28]], 0.4), 0.16)]);
    case "moss": return make(110, 46, r.between(1, 1.6), [S("cloth", leaves(55, 23, 48, 18, r), -0.12), S("cloth", leaves(46, 20, 24, 9, r), 0.1)]);
    case "petals": return make(100, 42, 0.9, [...chips(5, "cloth", 4), ...Array.from({ length: 5 }, () => S("accent", oval(r.between(12, 88), r.between(8, 34), 3, 2.2), j(0.2)))]);
    case "fern": return make(100, 70, r.between(1, 1.7), [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].map((a) => S("cloth", smooth([[50, 70], [50 + Math.sin(a) * 26 - 4, 44 - Math.cos(a) * 16], [50 + Math.sin(a) * 48, 40 - Math.cos(a) * 32], [50 + Math.sin(a) * 26 + 5, 50 - Math.cos(a) * 14]], 0.4), a * 0.12)));
    case "creeper": return make(80, 150, r.between(2, 2.9), [S("hair", smooth([[36, 150], [44, 110], [30, 74], [44, 36], [36, 4], [42, 4], [50, 38], [38, 74], [52, 110], [46, 150]], 0.5)), ...[130, 104, 78, 52, 28, 10].map((y, i) => S("cloth", leaves(i % 2 ? 28 : 54, y, 20, 13, r), i % 2 ? 0.1 : -0.08)), S("accent", oval(56, 66, 4)), S("accent", oval(24, 96, 4))]);
    case "litter": return make(100, 42, 0.8, [...chips(3, "light", 6), ...chips(4, "cloth", 4), ...chips(2, "wood", 5)]);
    case "boards": return make(80, 80, 1.3, [beam(10, 80, 16, 8, 7), beam(64, 80, 60, 6, 7), beam(4, 26, 76, 16, 8), beam(4, 44, 76, 56, 8)]);
    case "crate": return make(80, 56, 0.9, [S("wood", poly([[8, 18], [56, 6], [66, 44], [18, 56]])), S("dark", poly([[16, 22], [50, 14], [56, 38], [23, 47]])), S("light", poly([[54, 50], [74, 46], [78, 54], [58, 56]]))]);
    case "planter": return make(80, 64, 0.95, [S("wood", box(8, 38, 64, 26, 1)), S("wood", box(8, 38, 64, 5), 0.2), S("cloth", leaves(28, 28, 22, 15, r)), S("cloth", leaves(54, 26, 20, 15, r), 0.1), S("accent", oval(24, 20, 4)), S("accent", oval(42, 26, 4)), S("accent", oval(60, 18, 4))]);
    case "bunting": return make(150, 100, 2, [S("wood", box(4, 6, 5, 94), 0.1), S("wood", box(141, 6, 5, 94), 0.1), S("dark", smooth([[8, 10], [75, 30], [142, 10], [142, 12], [75, 32.5], [8, 12]], 0.4)), ...[0, 1, 2, 3, 4, 5].map((i) => { const x = 20 + i * 21, y = 13 + Math.sin(((i + 0.5) / 6) * Math.PI) * 17; return S(i % 2 ? "accent" : "cloth2", poly([[x - 7, y], [x + 8, y + 0.5], [x, y + 17]])); })]);
    case "newpath": return make(100, 44, 1, [S("light", poly([[10, 10], [44, 6], [48, 20], [12, 24]]), -0.1), S("light", poly([[50, 8], [88, 10], [86, 24], [52, 20]]), -0.02), S("light", poly([[16, 28], [54, 24], [58, 38], [20, 40]]), 0)]);
    case "tracks": return make(110, 46, 1.2, [S("dark", poly([[4, 14], [106, 8], [106, 13], [4, 20]]), 0.14), S("dark", poly([[4, 30], [106, 24], [106, 29], [4, 36]]), 0.14)]);
    case "barricade": return make(120, 72, 1.4, [beam(6, 70, 40, 6, 8), beam(38, 70, 10, 6, 8), beam(74, 70, 110, 6, 8), beam(106, 70, 80, 6, 8), beam(4, 42, 116, 38, 9), S("metal", poly([[56, 40], [60, 18], [64, 40]]), 0.1)]);
    case "banner": return make(60, 150, 2.6, [S("wood", box(8, 2, 5, 148)), S("wood", box(8, 8, 46, 4)), S("accent", poly([[14, 12], [52, 12], [52, 84], [42, 74], [33, 86], [24, 74], [14, 84]])), S("dark", poly([[33, 28], [43, 44], [33, 60], [23, 44]]))]);
    default: return make(80, 50, 1, [S("cloth2", poly([[8, 50], [20, 18], [54, 8], [74, 50]]))]);
  }
}
