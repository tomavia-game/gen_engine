import type { Drawing, DrawingShape } from "@gen/spec";
import type { Rand } from "../rand";
import { box, limb, oval, poly, smooth } from "../shapes";
import { S, drawing, part } from "./kit";

const FITTINGS = ["hearth", "picture", "shelf", "table", "case", "fountain", "basin", "door", "machine", "rope"] as const;
export type Fitting = (typeof FITTINGS)[number];

const WORDS: { readonly [K in Fitting]: RegExp } = {
  hearth: /\b(fireplace|hearth|stove|oven|furnace|kiln|forge)\b/,
  picture: /\b(portraits?|paintings?|easel|picture|mural|tapestry|gallery|mirror)\b/,
  shelf: /\b(shelf|shelves|bookcase|bookshelf|wine racks?|closet|cabinet|wardrobe|locker|archive|perch)\b/,
  table: /\b(desk|table|counter|bench|stall|bar|workbench|altar|lectern)\b/,
  case: /\b(display case|glass case|vitrine|exhibit|specimen|plinth|pedestal|trophy)\b/,
  fountain: /\b(fountain|swans?)\b/,
  basin: /\b(inkwell|cauldron|basin|font|vat|bath|pool|pit|drain)\b/,
  door: /\b(door|vault|safe|hatch|portal|elevator|lift)\b/,
  machine: /\b(machine|console|server|engine|generator|reactor|terminal|pump|boiler|press)\b/,
  rope: /\b(rope|chain|cable|winch|pulley)\b/,
};

const OUTDOORS: ReadonlySet<Fitting> = new Set(["fountain", "table", "rope", "door"]);
const PLATED = /\b(steel|vault|safe|hatch|service|iron)\b/i;

export function fittingOf(name: string, tags: string, indoors: boolean): Fitting | null {
  for (const text of indoors ? [name, tags] : [name]) {
    const t = text.toLowerCase();
    let best: Fitting | null = null, at = Infinity;
    for (const f of FITTINGS) {
      const i = t.search(WORDS[f]);
      if (!indoors && (!OUTDOORS.has(f) || (f === "door" && !PLATED.test(`${name} ${tags}`)))) continue;
      if (i >= 0 && i < at) [best, at] = [f, i];
    }
    if (best) return best;
  }
  return indoors ? "case" : null;
}

type Shapes = (DrawingShape | false)[];

export function buildFitting(f: Fitting, r: Rand, modern: boolean): Drawing {
  const colors: Drawing["colors"] = { cloth: "#7a4038", cloth2: modern ? "#666a6e" : "#77705f", wood: "#5e4430", metal: "#7f878b", dark: "#18181a", light: "#d2cab7", accent: "#b8472b", skin: "#7f9aa2", glow: "#ffcf84", hair: "#33402c" };
  const make = (w: number, h: number, tiles: number, shapes: Shapes, glow?: DrawingShape[]) => drawing("place", w, h, tiles, colors, [part("body", w / 2, h, 0, shapes), glow ? part("glow", w / 2, h / 2, 2, glow) : null]);
  const frame = modern ? "metal" : "wood";
  switch (f) {
    case "hearth":
      return make(130, 130, 2.7, [S("cloth2", box(14, 40, 102, 90)), S("cloth2", box(34, 0, 62, 42), -0.12), S("cloth2", box(6, 36, 118, 10, 1), 0.16), S("dark", poly([[34, 130], [34, 82], [46, 68], [84, 68], [96, 82], [96, 130]])), S("wood", limb(44, 124, 7, 86, 118, 7)), S("wood", limb(44, 118, 6, 84, 126, 6), 0.1), S("metal", box(14, 22, 5, 14)), S("light", box(108, 22, 5, 14))], [S("glow", smooth([[48, 120], [52, 100], [58, 108], [64, 82], [72, 104], [78, 96], [82, 120]], 0.4))]);
    case "picture":
      return make(150, 120, 2.4, [S(frame, box(6, 14, 38, 50, 1), 0.2), S("dark", box(10, 18, 30, 42)), S("cloth", smooth([[14, 60], [16, 44], [25, 36], [34, 44], [36, 60]], 0.3)), S("light", oval(25, 32, 6, 8), -0.1), S(frame, box(54, 2, 46, 64, 1), 0.2), S("skin", box(59, 7, 36, 54), -0.2), S("hair", poly([[59, 61], [59, 46], [72, 32], [82, 44], [95, 36], [95, 61]])), S("light", oval(84, 20, 5)), S(frame, box(110, 16, 34, 46, 1), 0.2), S("accent", box(114, 20, 26, 38), -0.2), S("dark", poly([[114, 58], [127, 28], [140, 58]])), S("metal", box(28, 88, 4, 32)), S("metal", box(118, 88, 4, 32)), S("metal", oval(30, 87, 4)), S("metal", oval(120, 87, 4)), S("cloth", smooth([[30, 90], [75, 108], [120, 90], [120, 95], [75, 114], [30, 95]], 0.4))]);
    case "shelf": {
      const rows = [16, 50, 84].flatMap((y) => {
        const out: DrawingShape[] = [];
        for (let x = 14; x < 106; ) {
          const w = r.between(6, 13), h = r.between(14, 25);
          out.push(S(r.pick(["cloth", "cloth2", "skin", "light", "wood"] as const), box(x, y + 27 - h, Math.min(w, 106 - x), h), r.between(-0.25, 0.1)));
          x += w + (r.chance(0.2) ? 8 : 1.5);
        }
        return out.slice(0, 7);
      });
      return make(120, 124, 2.7, [S(frame, box(4, 4, 112, 120, 1), -0.2), S("dark", box(10, 12, 100, 106)), ...rows, ...[43, 77].map((y) => S(frame, box(8, y, 104, 5), 0.08))].slice(0, 24));
    }
    case "table":
      return make(150, 84, 1.7, [S(frame, box(8, 36, 134, 10, 1), 0.12), S(frame, box(14, 46, 122, 38), -0.12), S(frame, box(22, 52, 48, 26), 0.04), S(frame, box(80, 52, 48, 26), 0.04), S("metal", box(43, 63, 7, 3)), S("metal", box(100, 63, 7, 3)), S("light", poly([[50, 36], [54, 30], [80, 30], [78, 36]])), S("cloth", box(88, 24, 20, 12), 0.05), S("cloth2", box(90, 19, 17, 5), 0.1), S("metal", box(26, 20, 3, 16)), S("hair", poly([[16, 20], [21, 8], [35, 8], [40, 20]]), 0.15)], [S("glow", box(20, 20, 16, 3))]);
    case "case":
      return make(90, 124, 2.4, [S("cloth2", box(12, 78, 66, 46, 1), -0.1), S("cloth2", box(8, 72, 74, 8, 1), 0.16), S("skin", box(16, 14, 58, 58), -0.32), S("accent", poly([[34, 72], [36, 54], [30, 40], [45, 26], [60, 40], [54, 54], [56, 72]])), S("light", poly([[45, 26], [60, 40], [54, 54], [45, 50]]), 0), S("metal", box(14, 10, 62, 5, 1)), S("metal", box(14, 14, 3, 58)), S("metal", box(73, 14, 3, 58)), S("light", poly([[22, 60], [40, 16], [46, 16], [28, 60]]), 0.1), S("metal", box(30, 92, 30, 12), 0.1)], [S("glow", box(24, 15, 42, 2.4))]);
    case "fountain":
      return make(160, 110, 2.7, [S("cloth2", smooth([[6, 86], [80, 74], [154, 86], [146, 110], [14, 110]], 0.2), -0.1), S("skin", oval(80, 84, 66, 9), 0.02), S("cloth2", poly([[68, 86], [74, 44], [86, 44], [92, 86]]), 0.05), S("cloth2", oval(80, 44, 30, 7), 0.14), S("light", smooth([[74, 42], [70, 26], [78, 16], [72, 6], [82, 4], [86, 16], [82, 26], [94, 30], [90, 42]], 0.4)), S("skin", smooth([[54, 46], [48, 60], [46, 82], [50, 82], [53, 62], [58, 48]], 0.4), 0.25), S("skin", smooth([[106, 46], [112, 60], [114, 82], [110, 82], [107, 62], [102, 48]], 0.4), 0.25), S("light", box(36, 86, 24, 1.8, 1)), S("light", box(98, 87, 26, 1.8, 1)), S("cloth2", smooth([[4, 92], [80, 84], [156, 92], [150, 98], [80, 91], [10, 98]], 0.2), 0.2)]);
    case "basin":
      return make(120, 90, 2, [S("dark", smooth([[16, 34], [104, 34], [112, 62], [92, 90], [28, 90], [8, 62]], 0.3), 0.1), S("dark", oval(60, 34, 44, 9), 0.24), S("skin", oval(60, 34, 37, 6), -0.3), S("light", smooth([[22, 48], [18, 62], [30, 82], [34, 82], [25, 62], [28, 48]], 0.4), -0.2), S("light", smooth([[62, 32], [76, 14], [100, 0], [96, 14], [80, 24], [66, 34]], 0.4)), S("light", oval(50, 32, 3)), S("light", oval(43, 35, 2))]);
    case "door":
      return make(100, 124, 2.8, [S("cloth2", box(4, 4, 92, 120, 1), -0.1), S("cloth2", box(0, 0, 100, 9, 1), 0.14), S("metal", box(14, 14, 72, 110)), S("metal", box(14, 14, 6, 110), 0.25), ...[24, 66, 104].map((y) => S("metal", box(20, y, 66, 4), -0.3)), S("dark", oval(50, 52, 15)), S("metal", oval(50, 52, 11), 0.2), S("metal", limb(36, 52, 2.4, 64, 52, 2.4), -0.3), S("metal", limb(50, 38, 2.4, 50, 66, 2.4), -0.3), S("dark", box(88, 56, 8, 14))], [S("glow", box(90, 59, 4, 3))]);
    case "machine":
      return make(130, 120, 2.7, [S("metal", box(10, 24, 82, 96, 2), -0.12), S("metal", box(10, 24, 82, 8, 1), 0.14), S("dark", box(20, 40, 44, 28, 2)), S("metal", box(94, 46, 28, 74, 2), -0.3), S("metal", smooth([[78, 24], [80, 6], [108, 6], [110, 46], [102, 46], [101, 14], [87, 14], [86, 24]], 0.2), 0.1), S("accent", box(72, 42, 12, 12, 1)), S("light", oval(76, 66, 5)), ...[80, 90, 100].map((y) => S("dark", box(20, y, 60, 4)))], [S("glow", box(24, 45, 20, 3)), S("glow", box(24, 52, 30, 3)), S("glow", box(24, 59, 14, 3))]);
    case "rope":
      return make(90, 110, 2.2, [S(frame, box(8, 10, 9, 100), -0.05), S(frame, box(4, 14, 70, 8), 0.1), S(frame, limb(14, 50, 5, 42, 20, 5), -0.1), S("metal", oval(64, 30, 9)), S("dark", oval(64, 30, 4)), S("light", box(70, 30, 4, 66), -0.2), S("light", smooth([[40, 100], [58, 92], [80, 94], [86, 104], [70, 110], [46, 110]], 0.4), -0.25), S("dark", oval(64, 101, 9, 3))]);
  }
}
