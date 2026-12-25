import type { ArtFamily, DecorCategory, Drawing, DrawingShape } from "@gen/spec";
import { broadleaf, puff } from "../foliage";
import type { Rand } from "../rand";
import { box, limb, oval, poly, smooth, type Pt } from "../shapes";
import { sink } from "../tint";
import { buildFitting } from "./fitting";
import { S, drawing, part } from "./kit";

export type PropStyle = "wood" | "autumn" | "dry" | "cold" | "cave" | "crystal" | "lava" | "ruin" | "gothic" | "village" | "urban" | "works" | "lab" | "alien" | "sea" | "room" | "tropic";

const OF: Record<string, PropStyle> = {
  forest: "wood", meadow: "wood", autumn_woods: "autumn", jungle: "tropic", swamp: "tropic", desert: "dry", beach: "tropic", snow: "cold", mountain: "cold", cave: "cave", crystal_cave: "crystal", volcano: "lava", ruins: "ruin", temple: "ruin", castle: "gothic", dungeon: "gothic", crypt: "gothic", haunted: "gothic", village: "village", farm: "village", city: "urban", downtown: "urban", suburbs: "urban", harbor: "works", sewer: "works", factory: "works", lab: "lab", space_station: "lab", alien: "alien", sky_islands: "wood", underwater: "sea", candyland: "alien", library: "room",
};
export const propStyle = (biome: string): PropStyle => OF[biome] ?? "wood";

const LEAF: Record<PropStyle, string> = { wood: "#4c5f3a", autumn: "#96562c", dry: "#6f7446", cold: "#3d5148", cave: "#5a6a4c", crystal: "#5d6796", lava: "#4a4038", ruin: "#5b6b42", gothic: "#40483c", village: "#5c6f40", urban: "#4a5a42", works: "#5a5f48", lab: "#4f7466", alien: "#3f8078", sea: "#3f7a6c", room: "#5a6a46", tropic: "#3f6a3e" };
const STONE: Record<PropStyle, string> = { wood: "#6d6b64", autumn: "#6b6258", dry: "#a07b55", cold: "#7d8892", cave: "#55515c", crystal: "#574f7a", lava: "#3c3230", ruin: "#857b66", gothic: "#56525c", village: "#7d766a", urban: "#706d6c", works: "#6a6763", lab: "#8a949b", alien: "#4a5a72", sea: "#5e6f78", room: "#6b6257", tropic: "#6c6d5c" };

export function buildProp(biome: string, cat: DecorCategory, r: Rand, family: ArtFamily, indoors = false): Drawing {
  const st = propStyle(biome);
  const plain = family === "minimal";
  const leaf = LEAF[st], stone = STONE[st];
  const modern = st === "urban" || st === "works" || st === "lab";
  const col: Drawing["colors"] = { cloth: leaf, cloth2: stone, wood: st === "gothic" || st === "lava" ? "#3f352f" : "#5f4631", metal: "#7e8589", dark: "#1a1a1b", light: "#cfc8b6", accent: "#b8472b", hair: sink(leaf, 0.4), skin: "#7f98a0", glow: st === "crystal" ? "#b6a2ff" : st === "alien" ? "#7ff0d0" : st === "lab" ? "#a5ecff" : st === "sea" ? "#9ff0e0" : "#ffcf7f" };
  const make = (w: number, h: number, tiles: number, shapes: (DrawingShape | false)[], glow?: DrawingShape[]) => drawing("place", w, h, tiles, col, [part("body", w / 2, h, 0, shapes), glow ? part("glow", w / 2, h / 2, 2, glow) : null]);
  const j = (n: number) => r.between(-n, n);
  const clump = (cx: number, cy: number, rx: number, ry: number, n = 9, k = 0.16): string => {
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2, q = 1 + j(k);
      pts.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]);
    }
    return family === "minimal" ? smooth(pts, 0.5) : smooth(pts, 0.36);
  };
  const boulder = (cx: number, base: number, rx: number, ry: number): DrawingShape[] => {
    const a: Pt[] = [[cx - rx, base], [cx - rx * 0.95 + j(3), base - ry * 0.5], [cx - rx * 0.45 + j(4), base - ry * 0.95], [cx + rx * 0.2 + j(4), base - ry * 1.05], [cx + rx * 0.8 + j(3), base - ry * 0.62], [cx + rx, base]];
    return [S("cloth2", poly(a)), S("cloth2", poly([a[1]!, a[2]!, [cx - rx * 0.1, base - ry * 0.6], [cx - rx * 0.4, base - ry * 0.24]]), 0.2), !plain ? S("cloth2", poly([a[3]!, a[4]!, a[5]!, [cx + rx * 0.35, base], [cx + rx * 0.14, base - ry * 0.58]]), -0.26) : S("cloth2", poly([a[3]!, a[4]!, a[5]!, [cx + rx * 0.35, base]]), -0.18)];
  };
  const built = indoors && !["cave", "crystal", "alien", "sea"].includes(st);
  switch (cat) {
    case "tall": {
      if (built && !modern && st !== "room") return r.chance(0.6)
        ? make(70, 190, r.between(3, 3.6), [S("cloth2", box(8, 178, 54, 12, 1), -0.1), S("cloth2", box(13, 168, 44, 10, 1)), S("cloth2", poly([[18, 168], [20, 26], [50, 26], [52, 168]])), !plain && S("cloth2", box(27, 28, 3, 138), -0.34), !plain && S("cloth2", box(37, 28, 3, 138), -0.34), S("cloth2", poly([[20, 26], [12, 12], [58, 12], [50, 26]]), 0.1), S("cloth2", box(8, 2, 54, 10, 1))])
        : make(70, 170, 2.9, [S("metal", box(33, 6, 4, 158), -0.3), S("metal", oval(35, 5, 4), 0.1), S("metal", box(12, 14, 46, 3), -0.2), S("accent", poly([[14, 17], [56, 17], [56, 112], [35, 98], [14, 112]]), -0.12), S("light", poly([[35, 38], [45, 56], [35, 74], [25, 56]]), -0.1), S("metal", poly([[16, 170], [33, 158], [37, 158], [54, 170]]), -0.3)]);
      if (st === "dry") return make(100, 160, r.between(2.6, 3.6), [S("cloth", box(40, 10, 22, 150, 11)), S("cloth", smooth([[40, 92], [14, 90], [10, 78], [10, 48], [18, 42], [26, 48], [27, 72], [40, 76]], 0.4), -0.05), S("cloth", smooth([[60, 74], [84, 72], [88, 62], [88, 34], [80, 28], [73, 34], [72, 56], [60, 58]], 0.4), 0.04), !plain && S("cloth", box(46, 16, 1.6, 140), 0.24), !plain && S("cloth", box(54, 16, 1.6, 140), -0.3)]);
      if (st === "cold" || (st === "wood" && r.chance(0.5))) {
        const n = 5;
        const tiers = Array.from({ length: n }, (_, i) => {
          const y = 6 + i * 26, w = 16 + i * 9.5;
          return [S("cloth", poly([[60, y - 4], [60 + w + j(3), y + 38], [60 + w * 0.5, y + 32], [60, y + 38], [60 - w * 0.5, y + 32], [60 - w - j(3), y + 38]]), 0.06 - i * 0.03), st === "cold" && S("light", poly([[60, y - 4], [60 + w * 0.6, y + 20], [60 + w * 0.2, y + 14], [60 - w * 0.2, y + 19], [60 - w * 0.5, y + 14]]), 0.1)] as const;
        }).reverse().flat();
        return make(120, 170, r.between(3.4, 4.8), [S("wood", box(54, 140, 12, 30)), ...tiers]);
      }
      if (st === "gothic" || st === "lava") return make(140, 170, r.between(3.2, 4.4), [S("wood", smooth([[58, 170], [64, 120], [54, 84], [34, 58], [12, 44], [30, 48], [52, 64], [56, 30], [46, 6], [62, 28], [68, 62], [92, 40], [98, 14], [102, 40], [128, 34], [104, 48], [78, 78], [80, 122], [90, 170]], 0.3)), !plain && S("wood", smooth([[68, 160], [71, 116], [66, 84], [70, 84], [76, 118], [76, 160]], 0.4), -0.35)]);
      if (st === "cave" || st === "crystal") return st === "crystal"
        ? make(110, 150, r.between(2.2, 3.4), [S("cloth", poly([[20, 150], [6, 96], [18, 74], [34, 104], [40, 150]])), S("cloth", poly([[36, 150], [28, 60], [52, 4], [72, 54], [70, 150]]), 0.1), S("cloth", poly([[52, 4], [72, 54], [70, 150], [54, 150]]), -0.2), S("cloth", poly([[68, 150], [72, 90], [90, 64], [104, 100], [96, 150]]), -0.05)], [S("glow", poly([[46, 96], [52, 72], [57, 96], [52, 124]]))])
        : make(90, 160, r.between(2, 3.2), [S("cloth2", poly([[10, 160], [24, 104], [30, 60], [42, 4], [52, 50], [62, 96], [80, 160]])), S("cloth2", poly([[42, 4], [52, 50], [62, 96], [80, 160], [52, 160], [46, 90]]), -0.28)]);
      if (st === "ruin") return make(80, 160, r.between(2.8, 4), [S("cloth2", box(8, 146, 64, 14, 1), 0.06), S("cloth2", poly([[18, 146], [20, 30], [30, 22], [40, 32], [52, 18], [60, 34], [62, 146]])), !plain && S("cloth2", box(28, 38, 3, 108), -0.3), !plain && S("cloth2", box(39, 38, 3, 108), -0.3), !plain && S("cloth2", box(50, 38, 3, 108), -0.3), S("cloth", smooth([[18, 60], [28, 54], [36, 76], [28, 112], [22, 92]], 0.4))]);
      if (st === "urban") return make(90, 190, r.between(4.2, 5), [S("dark", box(34, 178, 22, 12, 2), 0.1), S("dark", box(42, 24, 6, 160), 0.14), S("dark", smooth([[42, 40], [44, 16], [58, 8], [82, 8], [82, 13], [60, 14], [49, 22], [48, 40]], 0.3), 0.14), S("dark", poly([[66, 8], [90, 8], [86, 17], [68, 17]]), 0.05), S("accent", box(28, 74, 34, 22, 1)), S("light", box(32, 82, 26, 3))], [S("glow", box(69, 16, 16, 3, 1.4))]);
      if (st === "works" || st === "lab") return make(100, 180, r.between(3.2, 4.2), [S("metal", box(20, 0, 26, 180), -0.2), S("metal", box(16, 40, 34, 8, 1)), S("metal", box(16, 120, 34, 8, 1)), S("metal", box(60, 50, 16, 130), -0.35), S("metal", smooth([[46, 58], [60, 58], [76, 62], [76, 70], [58, 68], [46, 70]], 0.3), -0.25), S("accent", oval(68, 96, 10)), S("dark", oval(68, 96, 5)), S("metal", box(57, 140, 22, 6, 1))]);
      if (st === "alien" || st === "sea") return make(110, 160, r.between(2.6, 3.8), [S("cloth", smooth([[46, 160], [50, 110], [38, 70], [10, 52], [6, 30], [20, 40], [44, 50], [50, 20], [44, 2], [60, 16], [64, 54], [88, 36], [102, 18], [100, 44], [70, 76], [68, 112], [74, 160]], 0.46)), S("accent", oval(8, 32, 6)), S("accent", oval(46, 4, 6)), S("accent", oval(101, 20, 6))], [S("glow", oval(56, 84, 3.4)), S("glow", oval(59, 106, 2.6)), S("glow", oval(55, 62, 2.6))]);
      if (st === "tropic") {
        const frond = (a: number, len: number, sh: number): DrawingShape => {
          const x = 70 + Math.cos(a) * len, y = 34 + Math.sin(a) * len * 0.7 + 14;
          return S("cloth", smooth([[70, 30], [(70 + x) / 2, 26 + Math.sin(a) * len * 0.3], [x, y], [(70 + x) / 2, 40 + Math.sin(a) * len * 0.35]], 0.5), sh);
        };
        return make(140, 180, r.between(3.6, 4.8), [S("wood", smooth([[62, 180], [68, 128], [64, 76], [68, 32], [75, 32], [72, 76], [77, 128], [77, 180]], 0.5)), frond(3.0, 66, -0.2), frond(0.1, 66, -0.25), frond(-2.6, 58, 0), frond(-0.5, 60, -0.05), frond(2.4, 60, 0.1), frond(0.7, 62, 0.08), frond(-1.6, 34, 0.12)]);
      }
      if (st === "room") return make(90, 150, 2.6, [S("wood", box(4, 0, 82, 150, 2), -0.25), ...[0, 1, 2, 3].flatMap((k) => [S("dark", box(10, 8 + k * 36, 70, 28), 0.05), ...Array.from({ length: 4 }, (_, i) => S(r.pick(["accent", "cloth", "cloth2", "light"] as const), box(12 + i * 17 + j(1), 13 + k * 36 + r.between(0, 6), r.between(8, 14), 23 - r.between(0, 4)), -0.15))])]);
      const tree = broadleaf(80, 178, 172, r, plain, st === "village" || st === "autumn" ? 1.1 : 0.95);
      const tier = [-0.26, -0.06, 0.05, 0.2];
      return make(160, 180, r.between(4, 5.4), [S("wood", tree.wood), ...tree.masses.map((m) => S("cloth", m.d, tier[m.tier]))]);
    }
    case "bush":
      if (built && !modern) return make(70, 90, 1.1, [S("cloth", smooth([[34, 60], [14, 48], [6, 24], [22, 30], [26, 4], [38, 24], [54, 8], [52, 32], [66, 34], [54, 52], [38, 60]], 0.4), 0.02), S("cloth", smooth([[34, 60], [30, 34], [44, 26], [42, 50]], 0.4), 0.16), S("cloth2", poly([[16, 58], [54, 58], [48, 90], [22, 90]]), -0.08), S("cloth2", box(13, 54, 44, 8, 1), 0.08)]);
      if (st === "works" || st === "urban" || st === "lab") return make(100, 66, 1.1, [S("metal", box(4, 10, 92, 56, 2), -0.2), S("metal", box(4, 10, 92, 6, 1), 0.15), ...[0, 1, 2, 3, 4].map((i) => S("dark", box(14, 24 + i * 7, 36, 3))), S("accent", box(62, 26, 24, 10, 1)), S("dark", oval(74, 50, 6))]);
      if (st === "crystal") return make(90, 60, 0.9, [S("cloth", poly([[6, 60], [2, 36], [14, 20], [24, 40], [28, 60]])), S("cloth", poly([[24, 60], [26, 24], [42, 4], [54, 30], [54, 60]]), 0.12), S("cloth", poly([[52, 60], [58, 30], [74, 16], [86, 38], [80, 60]]), -0.12)]);
      if (st === "dry") return make(90, 60, 0.75, Array.from({ length: 9 }, (_, i) => S("cloth", poly([[42 + i * 0.8, 60], [6 + i * 9.8, 10 + Math.abs(4 - i) * 6 + j(3)], [48 + i * 0.8, 60]]), j(0.2))));
      if (plain) return make(120, 70, r.between(0.7, 1.1), [S("cloth", puff(42, 44, 38, 28, r, true), -0.12), S("cloth", puff(80, 48, 34, 24, r, true))]);
      return make(120, 70, r.between(0.8, 1.2), [S("cloth", puff(28, 50, 26, 22, r, false, 13), -0.24), S("cloth", puff(92, 50, 26, 22, r, false, 13), -0.16), S("cloth", puff(58, 40, 36, 30, r, false, 18)), S("cloth", puff(74, 30, 17, 11, r, false, 10), 0.16), S("cloth", puff(44, 28, 14, 9, r, false, 9), 0.12)]);
    case "rock":
      if (modern) return make(110, 70, 0.9, [S("cloth2", poly([[2, 70], [12, 44], [34, 38], [44, 52], [40, 70]])), S("cloth2", poly([[36, 70], [48, 28], [78, 22], [94, 44], [108, 70]]), 0.08), S("cloth2", poly([[78, 22], [94, 44], [108, 70], [76, 70]]), -0.24), S("metal", limb(58, 30, 1.4, 66, 4, 1.2), -0.2), S("metal", limb(70, 28, 1.4, 84, 8, 1.2), -0.2)]);
      return make(120, 80, r.between(0.8, 1.4), [...boulder(76, 80, 40, 50), ...boulder(34, 80, 32, 66), (st === "cold") && S("light", poly([[14, 30], [30, 14], [50, 22], [40, 34], [26, 30]]), 0.1), (st === "wood" || st === "ruin" || st === "tropic") && S("cloth", smooth([[18, 24], [34, 12], [52, 24], [44, 32], [28, 30]], 0.4))]);
    case "small":
      if (modern || st === "room") return make(50, 24, 0.32, [S("metal", box(4, 12, 18, 12, 1), -0.2), S("light", poly([[24, 24], [30, 14], [46, 16], [44, 24]]), -0.1), S("accent", box(8, 16, 10, 3))]);
      if (st === "cave" || st === "lava" || st === "gothic" || st === "cold") return make(60, 24, 0.3, [S("cloth2", poly([[2, 24], [8, 10], [20, 8], [26, 24]])), S("cloth2", poly([[26, 24], [34, 14], [46, 16], [56, 24]]), -0.14)]);
      return make(60, 40, r.between(0.4, 0.62), Array.from({ length: 8 }, (_, i) => S("cloth", poly([[23 + i * 2, 40], [6 + i * 6.8 + j(3), 4 + Math.abs(3.5 - i) * 4 + j(3)], [28 + i * 2, 40]]), j(0.18))));
    case "structure":
      if (built) return buildFitting(r.pick(modern ? ["shelf", "machine", "case"] : ["shelf", "table", "case", "picture"]), r, modern);
      if (st === "works" || st === "lab") return make(170, 150, 3.4, [S("metal", box(10, 50, 100, 100, 3), -0.15), S("metal", box(10, 50, 100, 8, 1), 0.14), S("dark", box(24, 72, 46, 30, 3)), S("metal", box(82, 0, 20, 52), -0.3), S("metal", box(110, 96, 50, 54, 2), -0.3), S("metal", smooth([[100, 20], [140, 20], [150, 32], [150, 98], [138, 98], [138, 34], [100, 32]], 0.24), -0.05), S("accent", box(10, 124, 100, 8)), S("dark", oval(90, 84, 9)), S("light", oval(90, 84, 6))], [S("glow", box(28, 76, 38, 22, 2))]);
      if (st === "urban") return make(150, 130, 3, [S("cloth2", box(10, 22, 130, 108, 1), -0.1), S("dark", box(22, 52, 66, 56, 1)), S("skin", box(26, 56, 58, 48), -0.3), S("accent", poly([[4, 30], [146, 30], [138, 48], [12, 48]])), S("light", poly([[26, 30], [46, 30], [44, 48], [27, 48]])), S("light", poly([[68, 30], [88, 30], [88, 48], [68, 48]])), S("light", poly([[110, 30], [130, 30], [125, 48], [106, 48]])), S("dark", box(100, 56, 28, 74), 0.1), S("metal", oval(122, 94, 2.4))], [S("glow", box(30, 60, 50, 14, 1))]);
      if (st === "village" || st === "wood" || st === "autumn" || st === "tropic") return make(170, 150, 3.6, [S("light", box(26, 72, 118, 78), -0.2), S("wood", box(26, 72, 6, 78)), S("wood", box(138, 72, 6, 78)), S("wood", box(82, 72, 5, 78)), S("wood", box(26, 104, 118, 5)), S("cloth2", poly([[8, 78], [50, 12], [122, 12], [162, 78]]), -0.1), S("cloth2", poly([[8, 78], [50, 12], [58, 12], [20, 78]]), 0.2), S("cloth2", box(112, 0, 14, 34), 0.1), S("dark", box(98, 108, 26, 42)), S("wood", box(100, 110, 22, 40), -0.2)], [S("glow", box(44, 84, 24, 16))]);
      return make(170, 150, 3.4, [S("cloth2", poly([[6, 150], [8, 40], [18, 30], [26, 40], [40, 28], [42, 150]])), S("cloth2", poly([[116, 150], [118, 52], [130, 60], [142, 48], [158, 56], [162, 150]]), -0.06), S("cloth2", smooth([[40, 60], [44, 26], [80, 6], [118, 24], [120, 62], [108, 58], [98, 40], [80, 32], [60, 42], [52, 62]], 0.3), 0.06), !plain && S("cloth2", box(10, 70, 30, 2), -0.35), !plain && S("cloth2", box(9, 104, 32, 2), -0.35), !plain && S("cloth2", box(120, 92, 40, 2), -0.35), S("cloth2", poly([[46, 150], [58, 136], [82, 134], [96, 150]]), -0.12), st !== "lava" && st !== "gothic" && S("cloth", smooth([[42, 30], [80, 4], [96, 10], [76, 18], [54, 40], [48, 66]], 0.4))]);
    case "light":
      if (built) return modern || st === "room" || st === "village"
        ? make(50, 120, 1.7, [S("dark", oval(25, 116, 13, 4)), S("dark", box(23.4, 40, 3.2, 76)), S("light", poly([[8, 42], [16, 16], [34, 16], [42, 42]]), -0.12)], [S("glow", poly([[13, 42], [18, 24], [32, 24], [37, 42]]))])
        : make(60, 110, 1.5, [S("metal", poly([[16, 44], [44, 44], [38, 58], [22, 58]]), -0.2), S("metal", box(28, 56, 4, 40), -0.3), S("metal", poly([[14, 110], [28, 90], [32, 90], [46, 110], [41, 110], [30, 97], [19, 110]]), -0.3)], [S("glow", smooth([[18, 44], [16, 28], [26, 6], [32, 22], [42, 24], [43, 38], [40, 44]], 0.4))]);
      if (modern) return make(60, 150, st === "urban" ? 3.2 : 2.2, [S("dark", box(20, 140, 20, 10, 1), 0.1), S("dark", box(27, 26, 6, 118), 0.12), S("dark", poly([[14, 26], [46, 26], [40, 14], [20, 14]]), 0.12)], [S("glow", poly([[17, 26], [43, 26], [40, 34], [20, 34]]))]);
      if (st === "crystal" || st === "alien" || st === "sea" || st === "cave") return make(60, 60, 0.9, [S("cloth", poly([[8, 60], [4, 36], [16, 24], [24, 60]]), -0.2), S("cloth", poly([[36, 60], [44, 26], [56, 40], [52, 60]]), -0.2)], [S("glow", poly([[20, 60], [18, 26], [30, 4], [42, 28], [40, 60]]))]);
      return make(50, 110, 1.8, [S("wood", box(8, 10, 6, 100), -0.1), S("wood", box(8, 14, 30, 5)), S("metal", box(26, 24, 18, 4, 1)), S("metal", box(26, 46, 18, 4, 1)), S("dark", box(34, 18, 2, 8))], [S("glow", box(28, 28, 14, 18, 2))]);
    case "container":
      return modern
        ? make(110, 80, 1.15, [S(r.chance(0.5) ? "accent" : "cloth", smooth([[8, 14], [46, 14], [50, 46], [46, 80], [8, 80], [4, 46]], 0.2), -0.25), S("metal", box(5, 32, 44, 4)), S("metal", box(5, 58, 44, 4)), S("wood", box(54, 24, 54, 56, 1), -0.2), S("wood", box(59, 29, 44, 20)), S("wood", box(59, 52, 44, 23), -0.05)])
        : make(100, 70, 0.95, [S("wood", smooth([[8, 6], [42, 6], [46, 38], [42, 70], [8, 70], [4, 38]], 0.24), -0.08), S("metal", box(5, 20, 40, 4), -0.2), S("metal", box(5, 50, 40, 4), -0.2), S("wood", box(50, 22, 46, 48, 1), -0.24), S("wood", box(55, 27, 36, 17)), S("wood", box(55, 47, 36, 18), -0.05)]);
    case "hanging":
      if (modern || st === "gothic") return make(60, 110, r.between(1.4, 2.4), [S("metal", box(28, 0, 3, 84), -0.3), ...[0, 1, 2, 3, 4, 5].map((i) => S("metal", oval(29.5, 8 + i * 14, 4, 6), -0.1)), S("metal", smooth([[28, 84], [36, 88], [40, 98], [30, 108], [18, 102], [22, 100], [30, 102], [33, 97], [28, 92]], 0.4))]);
      if (st === "cave" || st === "crystal" || st === "cold" || st === "lava") return make(110, 90, r.between(1, 2), [S("cloth2", poly([[4, 0], [40, 0], [30, 36], [22, 74], [14, 32]])), S("cloth2", poly([[36, 0], [78, 0], [66, 40], [56, 90], [46, 42]]), 0.08), S("cloth2", poly([[74, 0], [106, 0], [96, 28], [90, 56], [82, 26]]), -0.1)]);
      return make(80, 110, r.between(1.6, 2.8), Array.from({ length: plain ? 3 : 6 }, (_, i) => {
        const x = 8 + i * (plain ? 30 : 13) + j(3), L = 45 + r.between(0, 60), q = j(7);
        const leaves = plain ? "" : Array.from({ length: 5 }, (_, n) => {
          const y = L * (0.24 + n * 0.17), s = n % 2 ? 1 : -1, cx = x + q * (y / L);
          return poly([[cx, y], [cx + s * 7, y - 1], [cx + s * 4, y + 5]]);
        }).join("");
        return S("cloth", smooth([[x - 1, 0], [x + 1.4, 0], [x + q + 1.4, L * 0.6], [x + q * 1.2, L], [x + q - 0.6, L * 0.6]], 0.5) + leaves, j(0.22));
      }));
    case "wall":
      if (st === "urban" || st === "village" || st === "room") return make(70, 80, 1.5, [S("wood", box(2, 2, 66, 76, 1), -0.2), S("dark", box(8, 8, 54, 64)), S("skin", box(10, 10, 24, 28), -0.2), S("skin", box(37, 10, 23, 28), -0.1), S("skin", box(10, 41, 24, 29), -0.3), S("skin", box(37, 41, 23, 29), -0.24), S("cloth2", box(0, 74, 70, 6), 0.1)]);
      if (st === "works" || st === "lab") return make(90, 70, 1.3, [S("metal", box(2, 2, 86, 66, 3), -0.3), S("dark", box(8, 8, 74, 54, 2)), ...[0, 1, 2, 3, 4, 5].map((i) => S("metal", box(12, 12 + i * 8, 66, 4), -0.2))]);
      return make(60, 100, 1.8, [S("metal", box(2, 2, 56, 5, 2), -0.1), S("accent", poly([[8, 6], [52, 6], [52, 90], [41, 80], [30, 94], [19, 80], [8, 90]]), -0.15), S("light", poly([[30, 24], [40, 42], [30, 60], [20, 42]]), -0.1)]);
    case "furniture":
      if (st === "lab" || st === "works") return make(120, 90, 1.4, [S("metal", box(6, 44, 108, 46, 2), -0.25), S("metal", poly([[2, 44], [18, 30], [104, 30], [118, 44]])), S("dark", box(32, 0, 52, 32, 2), 0.1), S("dark", box(14, 56, 40, 26, 1)), S("accent", box(66, 58, 36, 4))], [S("glow", box(36, 4, 44, 23, 1))]);
      return make(130, 70, 1.1, [S("wood", box(4, 22, 122, 9, 1), 0.08), S("wood", box(12, 31, 8, 39), -0.2), S("wood", box(110, 31, 8, 39), -0.2), S("wood", box(20, 31, 90, 7), -0.3), S("light", oval(48, 20, 9, 3)), S("accent", box(74, 8, 9, 14, 2)), S("wood", box(88, 16, 22, 6), -0.4)]);
    case "water":
      return make(70, 80, 1.1, [...[0, 1, 2, 3, 4, 5].map((i) => S("cloth", poly([[18 + i * 6, 80], [8 + i * 11 + j(3), 14 + j(12)], [22 + i * 6, 80]]), j(0.2))), S("wood", box(20, 10, 5, 18, 2)), S("wood", box(48, 4, 5, 18, 2))]);
    case "sign":
      if (st === "gothic" || st === "ruin" || st === "cave") return make(50, 60, 0.9, [S("cloth2", smooth([[4, 60], [5, 20], [14, 6], [36, 6], [45, 20], [46, 60]], 0.3)), S("cloth2", box(14, 24, 22, 3), -0.4), S("cloth2", box(14, 32, 22, 3), -0.4), S("cloth2", box(14, 40, 14, 3), -0.4)]);
      return modern
        ? make(60, 120, 2.1, [S("metal", box(27, 40, 6, 80), -0.3), S("accent", poly([[30, 2], [56, 24], [30, 46], [4, 24]])), S("dark", poly([[27, 12], [33, 12], [32, 28], [28, 28]])), S("dark", oval(30, 34, 2.8))])
        : make(70, 80, 1.2, [S("wood", box(31, 20, 7, 60), -0.2), S("wood", poly([[4, 10], [54, 6], [68, 18], [56, 30], [6, 28]])), S("wood", poly([[60, 36], [18, 34], [6, 44], [18, 54], [60, 52]]), -0.12)]);
  }
}
