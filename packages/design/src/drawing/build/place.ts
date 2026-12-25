import type { Drawing, DrawingShape } from "@gen/spec";
import type { Rand } from "../rand";
import { box, limb, oval, poly, smooth } from "../shapes";
import { S, drawing, part } from "./kit";
import { buildProp, propStyle } from "./prop";
import type { ThingContext } from "./thing";

export type PlaceForm = "tower" | "shop" | "house" | "ruin" | "cave" | "dock" | "camp" | "statue" | "crane" | "gate" | "tree" | "machine" | "well" | "wreck" | "church";

const FRONTS = new Set(["shop", "armory", "garage", "clinic", "station", "property", "job", "hangout"]);

export function placeForm(text: string, poi?: string): PlaceForm {
  const t = text.toLowerCase();
  if (poi && FRONTS.has(poi)) return "shop";
  if (/crane/.test(t) && !/paper|origami|fold|bird|feather/.test(t)) return "crane";
  if (/church|chapel|cathedral|bell/.test(t)) return "church";
  if (/tower|lighthouse|spire|antenna|mast|lookout|silo|chimney/.test(t)) return "tower";
  if (/statue|monument|obelisk|idol|fountain|shrine|totem/.test(t)) return "statue";
  if (/dock|pier|jetty|wharf|ship|boat|barge/.test(t)) return "dock";
  if (/wreck|crash|truck|train|\bbus\b|\bcar\b|\bplane/.test(t)) return "wreck";
  if (/\bcave|mine\b|tunnel|\bden\b|burrow/.test(t)) return "cave";
  if (/camp|tent|campsite|outpost/.test(t)) return "camp";
  if (/gate|arch|bridge|portal|checkpoint/.test(t)) return "gate";
  if (/ruin|temple|tomb|pillar|grave|crypt/.test(t)) return "ruin";
  if (/\btree|\boak\b|grove/.test(t)) return "tree";
  if (/well\b/.test(t)) return "well";
  if (/generator|engine|reactor|machine|boiler|pump|console|vault|furnace|core/.test(t)) return "machine";
  if (/shop|bar\b|diner|store|market|cafe|club|clinic|garage|office|bank|station|armory|hotel|warehouse/.test(t)) return "shop";
  switch (poi) {
    case "tower": return "tower";
    case "cave": case "lair": return "cave";
    case "ruin": case "landmark": return "ruin";
    case "dock": case "fishing": return "dock";
    case "camp": return "camp";
    case "race_start": return "gate";
    case "shop": case "armory": case "garage": case "clinic": case "station": case "hangout": case "property": case "job": return "shop";
    case "workshop": return "machine";
    default: return "house";
  }
}

export function buildPlace(text: string, poi: string | undefined, biome: string, r: Rand, o: ThingContext): Drawing {
  const form = placeForm(text, poi);
  const st = propStyle(biome);
  const plain = o.family === "minimal";
  const col: Drawing["colors"] = { cloth: "#6d6557", cloth2: o.modern ? "#5c5f62" : "#7b715f", wood: "#5f4631", metal: "#7a8185", dark: "#19191b", light: "#cfc7b4", accent: "#b8472b", skin: "#7c929b", hair: "#4f5b3c", glow: "#ffcf7f" };
  const make = (w: number, h: number, tiles: number, shapes: (DrawingShape | false)[], glow?: DrawingShape[]) => drawing("place", w, h, tiles, col, [part("body", w / 2, h, 0, shapes), glow ? part("glow", w / 2, h / 2, 2, glow) : null]);
  switch (form) {
    case "tower":
      return o.modern
        ? make(90, 200, 6.4, [S("metal", poly([[8, 200], [38, 30], [52, 30], [82, 200], [74, 200], [47, 44], [43, 44], [16, 200]]), -0.2), ...[0, 1, 2, 3, 4].map((i) => S("metal", box(40 - i * 6.4 - 2, 56 + i * 30, 14 + i * 12.8, 3), -0.1)), ...[0, 1, 2, 3].map((i) => S("metal", limb(41 - i * 6.4, 58 + i * 30, 1.2, 55 + i * 7.6, 86 + i * 30, 1.2), -0.35)), S("metal", box(26, 22, 38, 10, 1)), S("metal", box(43, 0, 4, 24)), S("dark", box(32, 12, 26, 12, 1))], [S("glow", oval(45, 3, 3)), S("glow", box(35, 15, 20, 5, 1))])
        : make(100, 200, 6, [S("cloth2", poly([[20, 200], [26, 60], [74, 60], [80, 200]])), S("cloth2", poly([[14, 60], [14, 40], [24, 40], [24, 48], [36, 48], [36, 40], [46, 40], [46, 48], [56, 48], [56, 40], [66, 40], [66, 48], [76, 48], [76, 40], [86, 40], [86, 60]]), 0.12), S("accent", poly([[48, 40], [48, 2], [78, 12], [51, 22], [51, 40]])), S("dark", smooth([[40, 200], [40, 172], [50, 162], [60, 172], [60, 200]], 0.3)), !plain && S("cloth2", box(26, 100, 48, 2), -0.3), !plain && S("cloth2", box(24, 140, 52, 2), -0.3), S("dark", box(46, 76, 8, 16, 3))], [S("glow", box(47.6, 78, 5, 12, 2))]);
    case "crane":
      return make(200, 190, 6.6, [S("accent", box(52, 26, 14, 164), -0.1), S("dark", box(55, 34, 8, 150)), ...[0, 1, 2, 3, 4, 5].map((i) => S("accent", limb(54, 40 + i * 25, 1.4, 64, 62 + i * 25, 1.4))), S("accent", poly([[2, 22], [190, 16], [198, 24], [66, 32], [2, 34]])), S("accent", limb(58, 2, 1.6, 170, 18, 1), -0.2), S("accent", limb(59, 2, 1.6, 6, 22, 1), -0.2), S("accent", box(55, 0, 8, 28)), S("cloth2", box(4, 32, 26, 22, 1), -0.2), S("dark", box(66, 32, 20, 20, 2), 0.1), S("dark", box(150, 22, 1.6, 70)), S("metal", box(130, 92, 42, 24, 1), -0.2), S("dark", box(34, 182, 50, 8))], [S("glow", box(70, 36, 13, 9, 1))]);
    case "church":
      return make(160, 200, 6, [S("cloth2", box(44, 96, 108, 104), -0.05), S("cloth", poly([[38, 100], [62, 66], [140, 66], [158, 100]]), -0.2), S("cloth2", box(14, 70, 42, 130), 0.06), S("cloth", poly([[8, 72], [35, 10], [62, 72]]), -0.24), S("metal", box(33.6, 0, 3, 14)), S("metal", box(29, 4, 12, 3)), S("dark", smooth([[26, 200], [26, 172], [35, 160], [44, 172], [44, 200]], 0.3)), S("dark", smooth([[28, 106], [28, 92], [35, 84], [42, 92], [42, 106]], 0.3))], [S("glow", smooth([[74, 164], [74, 130], [82, 118], [90, 130], [90, 164]], 0.3)), S("glow", smooth([[112, 164], [112, 130], [120, 118], [128, 130], [128, 164]], 0.3))]);
    case "statue":
      return make(80, 170, 3.8, [S("cloth2", box(6, 152, 68, 18, 1), -0.1), S("cloth2", box(16, 118, 48, 35, 1), 0.05), S("cloth2", smooth([[26, 118], [30, 72], [24, 46], [32, 32], [48, 32], [57, 46], [50, 74], [55, 118]], 0.36), -0.05), S("cloth2", oval(40, 21, 8.6, 10)), S("cloth2", limb(53, 44, 4, 66, 18, 3)), S("cloth2", limb(66, 40, 1.2, 66, 0, 1)), S("accent", box(28, 128, 24, 10, 1))]);
    case "dock":
      return make(200, 100, 3, [S("wood", box(0, 40, 200, 11, 1)), S("wood", box(0, 40, 200, 3), 0.25), ...[0, 1, 2, 3].map((i) => S("wood", box(12 + i * 52, 26, 9, 74, 2), -0.24)), S("wood", box(0, 60, 200, 5), -0.35), S("light", oval(65, 34, 6), -0.1), S("dark", oval(65, 34, 3)), S("wood", box(100, 14, 28, 26, 1), 0.1), S("wood", box(130, 22, 20, 18, 1))], [S("glow", oval(170, 18, 3.4))]);
    case "camp":
      return make(200, 110, 2.8, [S("cloth", poly([[12, 110], [62, 22], [120, 110]])), S("dark", poly([[48, 110], [63, 50], [82, 110]])), S("cloth", poly([[62, 22], [120, 110], [100, 110]]), -0.3), S("wood", limb(58, 14, 1.6, 66, 30, 1.6)), S("cloth", poly([[126, 110], [150, 60], [178, 110]]), -0.12), S("wood", box(182, 84, 18, 26, 1))], [S("glow", smooth([[124, 108], [114, 100], [122, 86], [132, 100]], 0.5))]);
    case "cave":
      return make(180, 130, 3.8, [S("cloth2", poly([[4, 130], [12, 78], [38, 34], [78, 10], [122, 16], [156, 46], [174, 92], [178, 130]])), S("cloth2", poly([[12, 78], [38, 34], [78, 10], [70, 40], [44, 72], [36, 110]]), 0.2), S("dark", smooth([[50, 130], [54, 84], [78, 56], [108, 58], [130, 88], [134, 130]], 0.4), -0.3), !plain && S("cloth2", poly([[78, 57], [82, 74], [88, 57]])), !plain && S("cloth2", poly([[100, 57], [103, 70], [110, 60]])), S("wood", box(48, 74, 6, 56)), S("wood", box(130, 74, 6, 56)), S("wood", box(42, 68, 100, 8, 1), 0.1)], [S("glow", oval(138, 86, 3.6))]);
    case "gate":
      return make(180, 130, 3.8, [S(o.modern ? "metal" : "cloth2", box(8, 24, 22, 106, 1), -0.1), S(o.modern ? "metal" : "cloth2", box(150, 24, 22, 106, 1), -0.1), S(o.modern ? "accent" : "cloth2", box(2, 8, 176, 20, 1), 0.08), o.modern ? S("light", box(48, 13, 84, 10)) : S("cloth2", poly([[60, 8], [90, -4 + 4], [120, 8]]), 0.1), !plain && S("dark", box(8, 60, 22, 2)), !plain && S("dark", box(150, 60, 22, 2))]);
    case "wreck":
      return make(200, 90, 2.4, [S("metal", smooth([[4, 76], [8, 44], [30, 36], [48, 12], [110, 10], [136, 38], [186, 48], [196, 72], [190, 82], [10, 84]], 0.2), -0.35), S("dark", poly([[42, 38], [55, 18], [80, 17], [80, 38]])), S("dark", poly([[86, 38], [86, 17], [106, 17], [124, 38]])), S("wood", smooth([[120, 44], [160, 50], [170, 70], [130, 66]], 0.4), -0.1), S("dark", oval(44, 78, 13)), S("dark", oval(156, 80, 13)), S("wood", poly([[20, 48], [70, 46], [66, 58], [24, 62]]), -0.25), S("cloth2", poly([[0, 90], [14, 78], [30, 90]])), S("cloth2", poly([[172, 90], [184, 76], [199, 90]]))]);
    case "tree":
      return { ...buildProp(biome, "tall", r, o.family), tiles: 6 };
    case "well":
      return make(90, 100, 2.1, [S("wood", box(16, 26, 6, 44)), S("wood", box(68, 26, 6, 44)), S("accent", poly([[4, 30], [45, 2], [86, 30]]), -0.3), S("wood", box(16, 40, 58, 4)), S("dark", box(44, 44, 1.6, 20)), S("cloth2", box(8, 64, 74, 36, 3)), !plain && S("cloth2", box(8, 75, 74, 2), -0.35), !plain && S("cloth2", box(8, 87, 74, 2), -0.35), S("cloth2", box(4, 60, 82, 8, 2), 0.18)]);
    case "machine":
      return { ...buildProp(o.modern ? "factory" : "ruins", "structure", r, o.family), tiles: 4 };
    case "ruin":
      return { ...buildProp(st === "ruin" ? biome : "ruins", "structure", r, o.family), tiles: 4 };
    case "shop":
      return o.modern
        ? shopFront()
        : make(170, 140, 4.6, [S("light", box(14, 58, 142, 82), -0.25), S("wood", box(14, 58, 6, 82)), S("wood", box(150, 58, 6, 82)), S("wood", box(14, 94, 142, 5)), S("accent", poly([[2, 64], [30, 14], [140, 14], [168, 64]]), -0.25), S("dark", box(26, 70, 62, 24)), S("wood", box(22, 92, 70, 8, 1), 0.1), S("dark", box(106, 88, 30, 52)), S("wood", box(109, 91, 24, 49), -0.2), S("wood", box(120, 40, 2, 16)), S("light", oval(121, 62, 10, 7))], [S("glow", box(34, 74, 46, 14))]);
    default:
      return { ...buildProp(o.modern ? "city" : "village", "structure", r, o.family), tiles: 4.4 };
  }

  function shopFront(): Drawing {
    col.cloth2 = r.pick(["#5c5f62", "#6b5548", "#4f5a5a", "#74695a", "#59505c", "#7a7770"]);
    const up = r.chance(0.55) ? 62 : 0;
    const H = 150 + up, awning = r.chance(0.6), stripes = r.chance(0.5), left = r.chance(0.5);
    const wx = left ? 16 : 80, dx = left ? 138 : 22;
    const floor: (DrawingShape | false)[] = [];
    if (up) for (let i = 0; i < 4; i++) floor.push(S("dark", box(20 + i * 44, 18, 28, 38, 1)), S("skin", box(23 + i * 44, 21, 22, 32), i % 2 ? -0.35 : -0.2));
    const y = up;
    return make(200, H, H / 30, [
      S("cloth2", box(6, 6, 188, H - 6, 1), -0.06), S("cloth2", box(2, 0, 196, 9, 1), 0.12), ...floor, !!up && S("cloth2", box(4, y + 4, 192, 6, 1), 0.14),
      S("dark", box(wx, y + 62, 104, 66, 1)), S("skin", box(wx + 4, y + 66, 46, 58), -0.35), S("skin", box(wx + 54, y + 66, 46, 58), -0.3),
      S(awning ? "dark" : "accent", box(wx, y + 16, 104, 20, 1), awning ? 0.1 : -0.1), S("light", box(wx + 14, y + 22, 58, 6, 1), -0.05),
      awning && S("accent", poly([[wx - 6, y + 42], [wx + 110, y + 42], [wx + 116, y + 60], [wx - 12, y + 60]])),
      ...(awning && stripes ? [0, 1, 2].map((i) => S("light", poly([[wx + 10 + i * 36, y + 42], [wx + 26 + i * 36, y + 42], [wx + 27 + i * 37, y + 60], [wx + 8 + i * 37, y + 60]]))) : []),
      S("dark", box(dx, y + 66, 40, 84), 0.1), S("skin", box(dx + 6, y + 72, 28, 36), -0.3), S("metal", oval(dx + (left ? 34 : 6), y + 116, 2.4)),
    ], [S("glow", box(wx + 8, y + 70, 88, 14, 1)), S("glow", oval(dx + 20, y + 52, 3.6)), ...(up ? [S("glow", box(23 + r.int(0, 3) * 44, 21, 22, 32))] : [])]);
  }
}
