import type { ArtFamily, Drawing } from "@gen/spec";
import { boundsOf, mapPath, parsePath, toD, type Map2 } from "../path";
import type { Rand } from "../rand";
import { box, burst, limb, oval, poly, smooth } from "../shapes";
import { colorIn } from "../words";
import { S, drawing, part } from "./kit";
import { buildWeapon, glowFor, weaponForm } from "./weapon";

export interface ThingContext {
  modern: boolean;
  family: ArtFamily;
}

const COL = { dark: "#1c1b1d", light: "#dcd4c2", metal: "#858c90", wood: "#6d4d33", accent: "#c4492b", cloth: "#5f5a4d", cloth2: "#45423b" };

export function buildObject(type: string, text: string, r: Rand, o: ThingContext): Drawing {
  const t = `${type} ${text}`.toLowerCase();
  const plain = o.family === "minimal";
  const c = colorIn(text.toLowerCase());
  const col: Drawing["colors"] = { ...COL, glow: glowFor(t), ...(c ? { cloth: c } : {}) };
  const make = (w: number, h: number, tiles: number, parts: Parameters<typeof drawing>[5], colors = col) => drawing("thing", w, h, tiles, colors, parts);
  switch (type) {
    case "chest": {
      const f = o.modern ? "metal" : "wood";
      return make(100, 72, 0.95, [
        part("body", 50, 70, 0, [S("dark", box(10, 28, 80, 10)), S(f, box(8, 34, 84, 36, 2), -0.1), S(f, box(8, 34, 84, 5), -0.35), ...(o.modern ? [S("accent", box(16, 46, 20, 5, 1)), S("dark", box(60, 44, 24, 18, 2))] : [S("metal", box(16, 34, 6, 36)), S("metal", box(78, 34, 6, 36))])]),
        part("glow", 50, 32, 1, [S("glow", box(14, 27, 72, 6, 2))]),
        part("extra", 50, 36, 2, [S(f, smooth([[8, 36], [8, 22], [18, 12], [82, 12], [92, 22], [92, 36]], 0.2), 0.08), !o.modern && S("metal", box(16, 12, 6, 24)), !o.modern && S("metal", box(78, 12, 6, 24)), S("metal", box(44, 28, 12, 13, 2), 0.2), S("dark", box(48.6, 33, 3, 5, 1))]),
      ]);
    }
    case "door":
    case "laser_gate": {
      const f = o.modern ? "metal" : "wood";
      return make(80, 130, 2.2, [
        part("body", 40, 130, -1, [S("dark", box(8, 8, 64, 122)), S(o.modern ? "cloth2" : "cloth", poly([[2, 130], [2, 6], [78, 6], [78, 130], [70, 130], [70, 14], [10, 14], [10, 130]]), 0.1), S(o.modern ? "cloth2" : "cloth", box(0, 0, 80, 9), 0.2)]),
        part("extra", 40, 130, 1, [S(f, box(10, 14, 60, 116), -0.05), ...(o.modern
          ? [S(f, box(16, 22, 48, 34, 2), -0.3), S("dark", box(22, 28, 36, 20, 2)), S("accent", box(10, 84, 60, 7)), S("dark", poly([[16, 84], [24, 84], [18, 91], [10, 91]])), S("dark", poly([[34, 84], [42, 84], [36, 91], [28, 91]])), S("dark", poly([[52, 84], [60, 84], [54, 91], [46, 91]]))]
          : [S(f, box(28, 14, 2, 116), -0.45), S(f, box(48, 14, 2, 116), -0.45), S("metal", box(10, 30, 46, 6), -0.2), S("metal", box(10, 98, 46, 6), -0.2)]), S("metal", oval(60, 72, 3.6), 0.2)]),
      ]);
    }
    case "switch":
      return make(60, 60, 0.8, [part("body", 30, 58, 0, [S("dark", box(8, 44, 44, 15, 2), 0.1), S("metal", box(13, 36, 34, 10, 3), -0.1)]), part("extra", 30, 40, -1, [S("metal", limb(30, 40, 2.6, 16, 14, 2.2)), S("accent", oval(15, 11, 6))]), part("glow", 30, 51, 3, [S("glow", oval(30, 51, 3))])]);
    case "pressure_plate":
      return make(90, 24, 0.3, [part("body", 45, 24, 0, [S("dark", box(4, 14, 82, 10, 2)), S("metal", box(12, 5, 66, 11, 2), -0.1)]), part("glow", 45, 18, 1, [S("glow", box(16, 16, 58, 2, 1))])]);
    case "push_block":
      return make(80, 80, 1, [part("body", 40, 80, 0, o.modern
        ? [S("metal", box(2, 2, 76, 78, 3), -0.2), S("metal", box(10, 10, 60, 62, 2)), S("dark", poly([[10, 10], [16, 10], [70, 66], [70, 72], [64, 72], [10, 16]]), 0.2), S("accent", box(28, 2, 24, 5))]
        : [S("cloth", box(2, 2, 76, 78, 4)), S("cloth", box(11, 11, 58, 60, 3), -0.18), S("cloth", burst(40, 41, 9, 20, 4), 0.2)])]);
    case "breakable": {
      const v = /barrel|drum/.test(t) ? 1 : /pot|urn|vase|jar/.test(t) ? 2 : /crate|box/.test(t) ? 0 : o.modern ? r.pick([0, 1]) : r.pick([0, 1, 2]);
      if (v === 1) return make(60, 80, 1.05, [part("body", 30, 80, 0, [S(o.modern ? "accent" : "wood", smooth([[6, 6], [54, 6], [58, 40], [54, 80], [6, 80], [2, 40]], 0.24), -0.1), S("metal", box(4, 20, 52, 5), -0.1), S("metal", box(4, 56, 52, 5), -0.1), S("dark", oval(30, 7, 24, 4), 0.2)])]);
      if (v === 2) return make(60, 72, 0.9, [part("body", 30, 72, 0, [S("cloth", smooth([[18, 6], [42, 6], [38, 16], [56, 36], [46, 72], [14, 72], [4, 36], [22, 16]], 0.44)), S("accent", smooth([[6, 34], [54, 34], [54, 42], [6, 42]], 0.1), -0.1), S("dark", oval(30, 6, 12, 3))], )], { ...col, cloth: c ?? "#8a5f45" });
      return make(74, 74, 0.95, [part("body", 37, 74, 0, [S("wood", box(2, 2, 70, 72, 1), -0.25), S("wood", box(9, 9, 56, 13)), S("wood", box(9, 24, 56, 13), 0.06), S("wood", box(9, 39, 56, 13), -0.05), S("wood", box(9, 54, 56, 12)), S("wood", poly([[9, 60], [58, 9], [65, 9], [65, 15], [16, 66], [9, 66]]), 0.16)])]);
    }
    case "checkpoint":
    case "campfire":
    case "safehouse":
      if (type === "campfire" || !o.modern) return make(80, 80, 1, [part("body", 40, 78, 0, [S("wood", limb(12, 74, 5, 66, 64, 4), -0.2), S("wood", limb(68, 74, 5, 14, 64, 4)), S("cloth", poly([[4, 80], [8, 71], [18, 70], [20, 80]])), S("cloth", poly([[60, 80], [63, 70], [73, 72], [77, 80]]))]), part("glow", 40, 66, 2, [S("glow", smooth([[40, 68], [22, 62], [22, 46], [32, 36], [36, 16], [48, 34], [58, 46], [56, 62]], 0.5)), S("light", smooth([[40, 66], [31, 60], [34, 48], [40, 40], [47, 52], [47, 62]], 0.5), 0.5)])]);
      return make(60, 120, 1.9, [part("body", 30, 120, 0, [S("dark", box(12, 108, 36, 12, 2), 0.1), S("metal", box(26, 30, 8, 80), -0.2), S("metal", box(12, 4, 36, 28, 4), -0.1), S("accent", box(16, 98, 28, 5))]), part("glow", 30, 18, 1, [S("glow", box(17, 9, 26, 18, 2))])]);
    case "sign":
      return make(80, 80, 1.1, [part("body", 40, 80, 0, [S(o.modern ? "metal" : "wood", box(36, 36, 7, 44), -0.3), S(o.modern ? "cloth2" : "wood", poly(o.modern ? [[6, 8], [74, 8], [74, 46], [6, 46]] : [[4, 14], [66, 8], [78, 25], [67, 44], [6, 42]])), S("light", box(16, 18, 40, 3), -0.1), S("light", box(16, 26, 46, 3), -0.1), S("light", box(16, 34, 28, 3), -0.1)])]);
    case "portal":
      return make(90, 130, 2.3, [
        part("body", 45, 130, 0, [S("dark", box(6, 120, 78, 10, 2), 0.1), S(o.modern ? "metal" : "cloth", smooth([[4, 124], [4, 40], [18, 12], [45, 2], [72, 12], [86, 40], [86, 124], [74, 124], [74, 44], [62, 24], [45, 16], [28, 24], [16, 44], [16, 124]], 0.36)), S("dark", smooth([[16, 122], [16, 44], [28, 24], [45, 16], [62, 24], [74, 44], [74, 122]], 0.3))]),
        part("glow", 45, 70, 1, [S("glow", smooth([[22, 118], [21, 50], [45, 24], [69, 50], [68, 118]], 0.4)), S("light", smooth([[45, 40], [57, 66], [48, 104], [38, 90], [44, 70], [36, 58]], 0.5), 0.4)]),
      ], { ...col, glow: glowFor(t) === "#ffd98a" ? "#8fd6e8" : glowFor(t) });
    case "altar":
      return make(90, 80, 1.15, [part("body", 45, 80, 0, [S("cloth", box(4, 70, 82, 10, 1), -0.1), S("cloth", poly([[18, 70], [22, 30], [68, 30], [72, 70]])), S("cloth", box(8, 18, 74, 13, 2), 0.14), S("accent", poly([[34, 31], [56, 31], [54, 58], [45, 64], [36, 58]]))]), part("glow", 45, 12, 1, [S("glow", oval(45, 11, 7, 6))])]);
    case "torch":
      return o.modern
        ? make(40, 120, 2, [part("body", 20, 120, 0, [S("dark", box(8, 112, 24, 8, 1)), S("metal", box(17, 22, 6, 92), -0.3), S("metal", poly([[8, 22], [32, 22], [27, 12], [13, 12]]))]), part("glow", 20, 26, 1, [S("glow", poly([[10, 22], [30, 22], [28, 30], [12, 30]]))])])
        : make(40, 90, 1.4, [part("body", 20, 90, 0, [S("wood", poly([[16, 34], [24, 34], [22, 90], [18, 90]])), S("metal", poly([[8, 26], [32, 26], [27, 42], [13, 42]]), -0.2)]), part("glow", 20, 28, 1, [S("glow", smooth([[20, 30], [8, 24], [12, 12], [20, 0], [28, 13], [32, 24]], 0.5))])], { ...col, glow: "#ff9f45" });
    case "spikes":
      return make(100, 46, 0.55, [part("body", 50, 46, 0, [S("dark", box(0, 38, 100, 8)), ...[0, 1, 2, 3, 4].flatMap((i) => [S("metal", poly([[i * 20 + 1, 40], [i * 20 + 10, 2 + (i % 2) * 6], [i * 20 + 19, 40]])), S("metal", poly([[i * 20 + 10, 2 + (i % 2) * 6], [i * 20 + 19, 40], [i * 20 + 11, 40]]), -0.4)])])]);
    case "saw":
      return make(90, 90, 1.3, [part("wheel_front", 45, 45, 0, [S("metal", burst(45, 45, 35, 44, 14)), S("metal", oval(45, 45, 29), -0.25), S("dark", oval(45, 45, 10)), S("accent", oval(45, 45, 5)), S("dark", oval(45, 26, 4)), S("dark", oval(61, 54, 4)), S("dark", oval(29, 54, 4))])]);
    case "flame_jet":
      return make(60, 60, 0.7, [part("body", 30, 58, 0, [S("dark", box(6, 46, 48, 14, 2), 0.1), S("metal", poly([[16, 46], [20, 26], [40, 26], [44, 46]]), -0.2), S("dark", oval(30, 27, 9, 3)), S("accent", box(10, 50, 40, 3))]), part("glow", 30, 24, 1, [S("glow", smooth([[30, 25], [22, 20], [30, 4], [38, 20]], 0.5))])], { ...col, glow: "#ff9f45" });
    case "crusher":
      return make(100, 100, 1.8, [part("body", 50, 100, 0, [S("dark", box(38, 0, 24, 32), 0.1), S("metal", box(4, 26, 92, 60, 3), -0.15), S("metal", box(12, 34, 76, 12, 2), 0.1), S("accent", box(4, 70, 92, 7)), ...[0, 1, 2, 3, 4].map((i) => S("metal", poly([[6 + i * 18, 86], [24 + i * 18, 86], [15 + i * 18, 100]]), 0.1))])]);
    case "moving_platform":
    case "falling_platform": {
      const fall = type === "falling_platform";
      return make(150, 34, 0.5, [part("body", 75, 34, 0, [S(o.modern ? "metal" : "wood", box(0, 0, 150, 18, 2)), S(o.modern ? "metal" : "wood", box(0, 0, 150, 4, 1), 0.25), S("dark", box(10, 18, 130, 6), 0.1), fall ? S("dark", poly([[60, 0], [66, 10], [62, 18], [70, 18], [73, 9], [67, 0]])) : S("metal", oval(75, 24, 7), -0.1), S(o.modern ? "metal" : "wood", box(49, 0, 1.6, 18), -0.45), S(o.modern ? "metal" : "wood", box(100, 0, 1.6, 18), -0.45), !fall && S("accent", box(6, 7, 16, 4)), !fall && S("accent", box(128, 7, 16, 4))])]);
    }
    case "bounce_pad":
      return make(90, 46, 0.55, [part("body", 45, 46, 0, [S("dark", box(8, 38, 74, 8, 2), 0.1), S("metal", poly([[20, 38], [30, 30], [20, 22], [28, 14], [62, 14], [70, 22], [60, 30], [70, 38]]), -0.3)]), part("extra", 45, 20, 1, [S("accent", box(4, 4, 82, 11, 5)), S("accent", box(10, 5, 70, 2.6, 1), 0.35)])]);
    case "ladder":
      return make(60, 80, 1, [part("body", 30, 80, 0, [S(o.modern ? "metal" : "wood", box(8, 0, 7, 80)), S(o.modern ? "metal" : "wood", box(45, 0, 7, 80)), ...[0, 1, 2, 3].map((i) => S(o.modern ? "metal" : "wood", box(12, 6 + i * 20, 36, 5), 0.12))])]);
    case "pylon":
      return make(60, 130, 2.1, [part("body", 30, 130, 0, [S("dark", box(4, 118, 52, 12, 2), 0.1), S(o.modern ? "metal" : "cloth", poly([[14, 118], [21, 26], [39, 26], [46, 118]]), -0.1), S(o.modern ? "metal" : "cloth", poly([[14, 26], [22, 12], [38, 12], [46, 26]]), 0.16), S("dark", box(25, 44, 10, 60, 3))]), part("glow", 30, 12, 1, [S("glow", poly([[30, -8], [39, 4], [30, 16], [21, 4]])), S("glow", box(28, 50, 4, 48, 2))])], { ...col, glow: glowFor(t) === "#ffd98a" ? "#8fd6e8" : glowFor(t) });
    case "bed":
      return make(130, 60, 1, [part("body", 65, 60, 0, [S("wood", box(2, 8, 8, 52, 1)), S("wood", box(120, 24, 8, 36, 1)), S("wood", box(8, 40, 114, 10), -0.2), S("light", box(10, 28, 112, 14, 4), -0.1), S("accent", smooth([[42, 26], [120, 27], [122, 44], [40, 44]], 0.2), -0.2), S("light", box(12, 20, 28, 12, 5), 0.1)])]);
    case "storage":
      return buildObject("chest", text, r, o);
    case "garage":
    case "race_gate":
      return make(150, 110, 2.6, [part("body", 75, 110, 0, [S("metal", box(4, 10, 10, 100), -0.3), S("metal", box(136, 10, 10, 100), -0.3), S("dark", box(0, 2, 150, 24, 2), 0.1), ...[0, 1, 2, 3, 4, 5].flatMap((i) => [S("light", box(8 + i * 23, 6, 11, 8)), S("light", box(19 + i * 23, 14, 11, 8))]), type === "garage" && S("metal", box(14, 26, 122, 84), -0.1)])]);
    case "pickup":
    default:
      return buildItem("collectible", text, r, o);
  }
}

export function buildItem(kind: string, text: string, r: Rand, o: ThingContext): Drawing {
  const t = text.toLowerCase();
  const c = colorIn(t);
  const col: Drawing["colors"] = { ...COL, cloth: c ?? "#6a5a48", accent: c ?? "#c4492b", glow: glowFor(t) };
  const make = (parts: Parameters<typeof drawing>[5], colors = col, tiles = 0.75, w = 60, h = 60) => drawing("thing", w, h, tiles, colors, parts);
  const one = (...shapes: Parameters<typeof part>[4]) => make([part("body", 30, 58, 0, shapes)]);
  const metal = /gold|brass/.test(t) ? "#b08a3e" : /silver|steel|iron/.test(t) ? "#949a9e" : "#a08a55";
  const has = (re: RegExp) => re.test(t);
  if (kind === "weapon" || kind === "tool" && has(/axe|pick|shovel|knife|hammer|wrench|crowbar|torch|lantern|sword|gun|rod/)) {
    return showcase(buildWeapon(t, undefined, r, weaponForm(t)));
  }
  if (kind === "block") return block();
  if (kind === "key" && has(/card|badge|pass\b|fob|id\b/)) return one(S("light", box(6, 16, 48, 32, 4), -0.1), S("accent", box(6, 20, 48, 8)), S("dark", box(11, 33, 14, 11, 1), 0.1), S("dark", box(30, 34, 18, 2.6)), S("dark", box(30, 40, 13, 2.6)));
  if (kind === "key") return make([part("body", 30, 58, 0, [S("metal", oval(18, 19, 13)), S("dark", oval(18, 19, 6)), S("metal", poly([[25, 25], [29, 21], [54, 46], [50, 50]])), S("metal", poly([[44, 44], [38, 50], [42, 54], [48, 48]])), S("metal", poly([[51, 48], [45, 55], [49, 58], [55, 51]]))])], { ...col, metal });
  const edible = has(/bread|bun\b|loaf|apple|meat|fish|trout|berr|stew|can\b|ration|steak|venison|milk|wheat|egg|soup|cheese|fruit|carrot|corn|pie\b|cake/);
  if ((kind !== "heal" && kind !== "consumable" && kind !== "food") || !edible) {
    const h = healing();
    if (h) return h;
  }
  function healing(): Drawing | null {
  if (kind === "heal" || has(/medkit|first aid|bandage/)) {
    if (has(/potion|elixir|flask|vial|tonic|brew/)) return potion("#b0413a");
    if (kind === "heal" && !o.modern && !has(/kit|bandage|pack/)) return potion("#b0413a");
    return one(S("dark", poly([[22, 16], [22, 9], [38, 9], [38, 16], [34, 16], [34, 13], [26, 13], [26, 16]]), 0.1), S("light", box(5, 15, 50, 39, 5)), S("accent", box(25, 22, 10, 26)), S("accent", box(17, 30, 26, 10)));
  }
    return null;
  }
  if (kind === "food" || edible) {
    if (has(/milk|juice|soup|stew/)) return potion(has(/milk/) ? "#d8d2c2" : "#8a5a34");
    if (has(/bread|bun\b|loaf|pie\b|cake|cheese/)) return make([part("body", 30, 56, 0, [S("cloth", smooth([[6, 46], [6, 30], [18, 18], [42, 18], [54, 30], [54, 46], [30, 50]], 0.44)), S("light", limb(18, 24, 1.6, 23, 34, 1.2), -0.1), S("light", limb(29, 22, 1.6, 33, 34, 1.2), -0.1), S("light", limb(40, 23, 1.6, 43, 33, 1.2), -0.1)])], { ...col, cloth: "#a06a35" });
    if (has(/wheat|corn|grain/)) return make([part("body", 30, 56, 0, [...[0, 1, 2, 3, 4].flatMap((i) => [S("cloth", poly([[28 + i, 54], [10 + i * 10, 14], [32 + i, 54]])), S("cloth", smooth([[8 + i * 10, 18], [10 + i * 10, 2], [14 + i * 10, 18], [11 + i * 10, 26]], 0.5), 0.15)]), S("accent", box(23, 38, 16, 5, 1))])], { ...col, cloth: "#b08f45" });
    if (has(/berr/)) return make([part("body", 30, 56, 0, [S("cloth", smooth([[30, 16], [12, 6], [6, 18], [24, 24]], 0.5)), S("cloth", smooth([[30, 16], [48, 4], [56, 16], [36, 24]], 0.5), -0.1), S("accent", oval(20, 32, 10)), S("accent", oval(41, 31, 10), 0.08), S("accent", oval(31, 45, 10.6), -0.08)])], { ...col, accent: c ?? "#8a2f45", cloth: "#56703f" });
    if (has(/meat|steak|\bleg\b|\bham\b|venison/)) return make([part("body", 30, 56, 0, [S("light", limb(8, 50, 4, 26, 34, 3)), S("light", oval(7, 47, 4)), S("light", oval(11, 53, 4)), S("cloth", smooth([[22, 34], [28, 14], [46, 6], [56, 18], [50, 38], [34, 44]], 0.5)), S("cloth", smooth([[32, 24], [44, 12], [50, 18], [40, 30]], 0.5), 0.2)])], { ...col, cloth: c ?? "#8a4a38" });
    if (has(/fish|trout|salmon/)) return make([part("body", 30, 56, 0, [S("cloth", poly([[14, 30], [2, 18], [4, 44]])), S("cloth", smooth([[10, 31], [28, 18], [48, 20], [58, 32], [46, 42], [26, 43]], 0.5), 0.05), S("dark", oval(49, 29, 2))])], { ...col, cloth: c ?? "#6d8088" });
    if (has(/can\b|ration|tin|bean/)) return one(S("metal", box(12, 8, 36, 48, 3)), S("accent", box(12, 18, 36, 28)), S("light", box(17, 26, 26, 5)), S("metal", oval(30, 9, 18, 4), 0.25));
    return make([part("body", 30, 56, 0, [S("accent", smooth([[30, 16], [44, 10], [56, 24], [48, 50], [30, 56], [12, 50], [4, 24], [16, 10]], 0.5)), S("wood", limb(30, 16, 1.4, 34, 4, 1.4)), S("cloth", smooth([[34, 9], [48, 2], [46, 12]], 0.4))])], { ...col, accent: c ?? "#a43a32", cloth: "#56703f" });
  }
  if (kind === "currency" || has(/coin|money|cash|credit|gold piece/)) {
    if (has(/cash|money|bill|note|dollar|cred/) || (o.modern && !has(/coin/))) return make([part("body", 30, 50, 0, [S("cloth", poly([[4, 26], [48, 16], [56, 36], [12, 47]]), -0.25), S("cloth", poly([[3, 20], [47, 11], [55, 30], [11, 41]])), S("light", poly([[21, 17], [31, 15], [39, 34], [29, 36]]), -0.1), S("cloth", oval(46, 26, 3), 0.3)])], { ...col, cloth: "#5f7a58" }, 0.6);
    return make([part("body", 30, 54, 0, [S("metal", oval(30, 30, 24, 25), -0.15), S("metal", oval(30, 30, 18, 19), 0.15), S("metal", box(26, 18, 8, 24, 2), -0.3)])], { ...col, metal: "#b8903e" }, 0.55);
  }
  if (kind === "ammo") return make([part("body", 30, 56, 0, [S("cloth2", box(6, 28, 48, 28, 2)), ...[0, 1, 2, 3].flatMap((i) => [S("metal", box(10 + i * 11, 14, 7, 18)), S("accent", smooth([[10 + i * 11, 14], [13.5 + i * 11, 4], [17 + i * 11, 14]], 0.4))]), S("light", box(12, 38, 36, 7), -0.1)])], { ...col, metal: "#b08a3e", accent: "#8a4a34" }, 0.65);
  if (kind === "armor" || has(/vest|armor|armour|helmet|shield/)) return one(S("cloth", smooth([[12, 8], [22, 6], [24, 16], [36, 16], [38, 6], [48, 8], [54, 26], [50, 54], [10, 54], [6, 26]], 0.2)), S("cloth", box(13, 30, 14, 12, 1), 0.2), S("cloth", box(32, 30, 14, 12, 1), 0.2), S("dark", box(9, 46, 42, 3)));
  if (kind === "note" || has(/note|letter|page|map|document|file|photo|report|scroll|blueprint|journal|diary|book|ledger|tape/)) {
    if (has(/book|journal|diary|ledger|tome/)) return one(S("cloth", box(8, 6, 44, 50, 3)), S("light", box(12, 50, 40, 5)), S("cloth", box(8, 6, 7, 50, 2), -0.35), S("metal", box(22, 16, 22, 4)), S("metal", box(22, 24, 16, 3)));
    if (has(/tape|cassette|disk|drive|chip|data/)) return one(S("dark", box(4, 12, 52, 36, 4), 0.14), S("accent", box(10, 17, 40, 15, 1)), S("light", oval(21, 25, 4.4)), S("light", oval(39, 25, 4.4)), S("metal", poly([[17, 48], [21, 38], [39, 38], [43, 48]])));
    return one(S("light", poly([[10, 6], [46, 4], [52, 12], [52, 56], [12, 57]])), S("light", poly([[46, 4], [52, 12], [45, 12]]), -0.35), ...[0, 1, 2, 3, 4].map((i) => S("dark", box(17, 17 + i * 7, i === 4 ? 16 : 28, 2.2), 0.3)), has(/blueprint|map/) && S("accent", oval(38, 42, 5)));
  }
  if (kind === "ability" || kind === "upgrade") return make([part("body", 30, 56, 0, [S("dark", poly([[30, 2], [54, 16], [54, 44], [30, 58], [6, 44], [6, 16]]), 0.1), S("metal", poly([[30, 7], [50, 18.6], [50, 41.4], [30, 53], [10, 41.4], [10, 18.6]]), -0.35)]), part("glow", 30, 30, 1, [S("glow", kind === "ability" ? poly([[33, 12], [17, 34], [28, 34], [25, 48], [43, 26], [32, 26]]) : poly([[30, 14], [44, 29], [35, 29], [35, 45], [25, 45], [25, 29], [16, 29]]))])], { ...col, glow: glowFor(t) }, 0.85);
  if (kind === "seed") return one(S("cloth", smooth([[14, 16], [46, 16], [52, 54], [8, 54]], 0.24)), S("wood", box(16, 12, 28, 5, 1)), S("light", oval(30, 36, 8, 10)), S("accent", smooth([[30, 44], [25, 34], [30, 26], [35, 34]], 0.5)));
  if (kind === "vehicle") return make([part("body", 30, 56, 0, [S("metal", oval(18, 16, 11)), S("dark", oval(18, 16, 6.4)), S("dark", box(22, 22, 14, 30, 4), 0.1), S("metal", box(26, 4, 6, 22, 1), 0.1), S("accent", oval(29, 40, 3))])]);
  if (has(/gem|crystal|diamond|ruby|emerald|shard|jewel|relic|orb|stone of|star/)) return make([part("body", 30, 56, 0, [S("accent", poly([[30, 4], [52, 22], [30, 58], [8, 22]])), S("accent", poly([[30, 4], [40, 22], [30, 58], [20, 22]]), 0.3), S("accent", poly([[40, 22], [52, 22], [30, 58]]), -0.3)]), part("glow", 30, 20, 1, [S("glow", oval(26, 17, 2.4))])], { ...col, accent: c ?? r.pick(["#5a7fa0", "#8a4f70", "#5f9078"]) });
  if (has(/battery|cell|fuse|core|power/)) return make([part("body", 30, 56, 0, [S("dark", box(14, 12, 32, 45, 4), 0.1), S("metal", box(22, 5, 16, 8, 2)), S("accent", box(14, 22, 32, 8))]), part("glow", 30, 42, 1, [S("glow", box(20, 35, 20, 14, 2))])]);
  if (has(/wood|log|plank/)) return one(S("wood", limb(12, 44, 9, 48, 34, 9)), S("wood", oval(50, 33, 7, 9), 0.3), S("wood", oval(50, 33, 3.4, 5)), S("wood", limb(10, 26, 7, 40, 16, 7), 0.1), S("wood", oval(42, 15.6, 5.4, 7), 0.35));
  if (has(/ore|stone|rock|coal|scrap|metal|iron|copper/)) return make([part("body", 30, 56, 0, [S("cloth", poly([[4, 52], [10, 28], [26, 12], [46, 18], [56, 40], [52, 54]])), S("cloth", poly([[10, 28], [26, 12], [32, 28], [20, 40]]), 0.22), S("metal", poly([[36, 26], [44, 28], [42, 36], [34, 34]]), 0.2), S("metal", poly([[20, 44], [28, 42], [28, 49], [21, 50]]), 0.2)])], { ...col, cloth: c ?? "#5f5d5a", metal });
  if (has(/potion|elixir|flask|vial|tonic|brew|bottle|serum/) || kind === "consumable") return potion(c ?? "#7a5a9a");
  if (has(/part|gear|cog|engine|spring|valve/)) return one(S("metal", burst(30, 30, 20, 27, 9)), S("metal", oval(30, 30, 18), -0.12), S("dark", oval(30, 30, 8)));
  if (has(/ring|amulet|pendant|necklace|locket|medal/)) return one(S("metal", smooth([[8, 8], [14, 6], [30, 32], [46, 6], [52, 8], [32, 40], [28, 40]], 0.3)), S("metal", oval(30, 43, 13)), S("accent", oval(30, 43, 7)));
  if (has(/bag|sack|pack|parcel|package|cargo|supply/)) return one(S("cloth", box(5, 14, 50, 42, 3)), S("cloth", box(5, 14, 50, 11, 3), 0.2), S("accent", box(26, 14, 8, 42)), S("light", box(10, 34, 13, 10), -0.1));
  if (kind === "material") return block();
  return make([part("body", 30, 56, 0, [S("dark", smooth([[30, 5], [52, 16], [52, 44], [30, 56], [8, 44], [8, 16]], 0.2), 0.12), S("metal", smooth([[30, 11], [47, 20], [47, 41], [30, 50], [13, 41], [13, 20]], 0.2), -0.05), S("accent", poly([[30, 17], [40, 31], [30, 44], [20, 31]]))]), part("glow", 30, 30, 1, [S("glow", oval(30, 30, 2.8))])], { ...col, metal });

  function block(): Drawing {
    return one(S("cloth", poly([[30, 6], [54, 17], [54, 43], [30, 56], [6, 43], [6, 17]])), S("cloth", poly([[30, 6], [54, 17], [30, 29], [6, 17]]), 0.28), S("cloth", poly([[30, 29], [54, 17], [54, 43], [30, 56]]), -0.28));
  }

  function potion(hex: string): Drawing {
    return make([part("body", 30, 56, 0, [S("light", smooth([[24, 8], [36, 8], [35, 21], [50, 38], [44, 57], [16, 57], [10, 38], [25, 21]], 0.4), -0.15), S("accent", smooth([[14, 35], [46, 35], [47, 42], [42, 54], [18, 54], [13, 42]], 0.34)), S("wood", box(23, 2, 14, 8, 2)), S("light", smooth([[17, 38], [21, 36], [20, 48], [17, 46]], 0.4), 0.4)])], { ...col, accent: hex });
  }
}

export function showcase(w: Drawing): Drawing {
  const c = Math.cos(-0.7), s = Math.sin(-0.7);
  const tilt: Map2 = (x, y) => [x * c - y * s, x * s + y * c];
  const paths = w.parts.map((p) => p.shapes.map((q) => mapPath(parsePath(q.d), tilt)));
  const b = boundsOf(...paths.flat());
  const k = 56 / Math.max(b.x1 - b.x0, b.y1 - b.y0);
  const fit: Map2 = (x, y) => [30 + (x - (b.x0 + b.x1) / 2) * k, 30 + (y - (b.y0 + b.y1) / 2) * k];
  return { ...w, w: 60, h: 60, tiles: 0.85, parts: w.parts.map((p, i) => part("body", 30, 58, 0, p.shapes.map((q, n) => ({ ...q, d: toD(mapPath(paths[i]![n]!, fit)) })))) };
}

export type ShotForm = "bullet" | "arrow" | "orb" | "bomb" | "blade" | "wave" | "flame" | "rock" | "beam" | "shell";

export function shotForm(text: string): ShotForm {
  const t = text.toLowerCase();
  if (/bomb|grenade|lob|molotov|dynamite|exploder/.test(t)) return "bomb";
  if (/boomerang|thrown|shuriken|knife|axe|saw/.test(t)) return "blade";
  if (/arrow|bolt\b|bow|harpoon|spear|dart/.test(t)) return "arrow";
  if (/flame|fire/.test(t)) return "flame";
  if (/rock|stone|boulder/.test(t)) return "rock";
  if (/laser|beam|plasma|blaster/.test(t)) return "beam";
  if (/rocket|missile|launcher|cannon/.test(t)) return "shell";
  if (/pistol|rifle|gun|shot|smg|revolver|sniper|turret|bullet|carbine/.test(t)) return "bullet";
  if (/slash|wave/.test(t)) return "wave";
  return "orb";
}

export function buildShot(text: string, foe: boolean, o: ThingContext): Drawing {
  const t = text.toLowerCase();
  const form = shotForm(t);
  const g = glowFor(t);
  const col: Drawing["colors"] = { ...COL, glow: foe && g === "#ffd98a" ? "#ff6a4a" : g };
  const make = (w: number, h: number, tiles: number, parts: Parameters<typeof drawing>[5]) => drawing("thing", w, h, tiles, col, parts);
  void o;
  switch (form) {
    case "bullet":
      return make(60, 14, 0.14, [part("glow", 30, 7, 0, [S("glow", smooth([[2, 7], [30, 3.4], [54, 2.6], [59, 7], [54, 11.4], [30, 10.6]], 0.4)), S("light", smooth([[34, 7], [50, 4.6], [57, 7], [50, 9.4]], 0.4), 0.6)])]);
    case "beam":
      return make(60, 14, 0.2, [part("glow", 30, 7, 0, [S("glow", box(2, 3, 56, 8, 4)), S("light", box(6, 5.4, 48, 3.2, 1.6), 0.8)])]);
    case "arrow":
      return make(80, 16, 0.26, [part("body", 40, 8, 0, [S("wood", box(6, 6.8, 60, 2.4)), S("metal", poly([[64, 2], [80, 8], [64, 14]])), S("accent", poly([[2, 1], [14, 3], [18, 8], [14, 13], [2, 15], [8, 8]]))])]);
    case "bomb":
      return make(40, 44, 0.55, [part("body", 20, 24, 0, [S("dark", oval(20, 26, 16), 0.14), S("metal", box(14, 6, 12, 7, 1)), S("accent", box(5, 23, 30, 5))]), part("glow", 24, 6, 1, [S("glow", oval(25, 4, 3.4))])]);
    case "blade":
      return make(50, 50, 0.6, [part("body", 25, 25, 0, [S("metal", burst(25, 25, 8, 24, 3)), S("dark", oval(25, 25, 5)), S("accent", oval(25, 25, 2.4))])]);
    case "rock":
      return make(40, 40, 0.5, [part("body", 20, 20, 0, [S("cloth", poly([[4, 14], [16, 3], [32, 6], [38, 22], [30, 36], [12, 37], [3, 26]])), S("cloth", poly([[4, 14], [16, 3], [24, 14], [12, 24]]), 0.24)])]);
    case "flame":
      return make(56, 34, 0.5, [part("glow", 30, 17, 0, [S("glow", smooth([[2, 17], [20, 8], [30, 2], [46, 6], [54, 17], [46, 28], [30, 32], [20, 26]], 0.5)), S("light", smooth([[24, 17], [38, 9], [48, 17], [38, 25]], 0.5), 0.5)])]);
    case "shell":
      return make(60, 24, 0.35, [part("body", 30, 12, 0, [S("cloth", smooth([[10, 5], [42, 5], [58, 12], [42, 19], [10, 19]], 0.24)), S("accent", box(34, 5, 6, 14)), S("dark", poly([[2, 0], [14, 6], [14, 18], [2, 24]]))]), part("glow", 4, 12, 1, [S("glow", oval(4, 12, 4))])]);
    case "wave":
      return make(40, 80, 1.2, [part("glow", 20, 40, 0, [S("glow", smooth([[4, 2], [30, 18], [38, 40], [30, 62], [4, 78], [20, 58], [24, 40], [20, 22]], 0.5))])]);
    default:
      return make(40, 40, 0.42, [part("glow", 20, 20, 0, [S("glow", oval(20, 20, 13)), S("light", oval(21, 18, 6), 0.6)])]);
  }
}
