import type { ArtFamily, Drawing, DrawingShape } from "@gen/spec";
import type { Rand } from "../rand";
import { box, limb, oval, poly, smooth, type Pt } from "../shapes";
import { atLuma, blend, lumaOf } from "../tint";
import type { FigureTraits } from "../words";
import { S, drawing, part } from "./kit";

const FOOT = 118, HIP = 69, SH = 39, CHIN = 30.5, TOP = 14.5;

export interface FigureOptions {
  family: ArtFamily;
  tiles?: number;
}

export function buildFigure(t: FigureTraits, r: Rand, o: FigureOptions): Drawing {
  const plain = o.family === "minimal";
  const b = t.build;
  const wide = 1 + b * 0.34;
  const cx = 47;
  const near = cx - 6.4 * wide, far = cx + 6.2 * wide;
  const colors: Drawing["colors"] = {
    skin: t.skin, hair: t.hairCol, cloth: t.cloth, cloth2: t.cloth2, metal: t.metal, wood: "#6d4c33",
    dark: "#221f1d", light: t.outfit === "suit" || t.outfit === "coat" ? "#cfc7b6" : blend(atLuma(t.cloth, 0.62), "#d8cfbc", 0.5),
  };
  if (t.glow) colors.glow = t.glow;
  const sleeve = t.outfit === "bare" || t.outfit === "vest" || t.outfit === "overalls" ? (t.outfit === "bare" ? "skin" : "light") : t.outfit === "armor" ? "metal" : "cloth";
  const parts = [
    arm(t, far, SH + 1.5, -5, "arm_back", sleeve, plain, wide),
    leg(t, cx + 3.6 * wide, -3, "leg_back", plain, wide),
    leg(t, cx - 3.2 * wide, 1, "leg_front", plain, wide),
    skirt(t, cx, wide, r, plain),
    torso(t, cx, wide, r, plain),
    head(t, cx + 2.6, r, plain),
    arm(t, near, SH + 1.5, 6, "arm_front", sleeve, plain, wide),
    t.glow && !plain ? part("glow", cx, SH, 4, [t.robot || t.hat === "visor" ? S("glow", box(cx + 3.4, 21, 5, 1.8, 0.8)) : S("glow", oval(cx + 7.4, 22.4, 1.2, 0.9))]) : null,
  ];
  const d = drawing("figure", 100, 120, (o.tiles ?? 2.15) * t.height * (1 + Math.max(0, b - 0.5) * 0.16), colors, parts);
  return d;
}

function leg(t: FigureTraits, x: number, z: number, id: "leg_back" | "leg_front", plain: boolean, wide: number) {
  const k = 0.55 + wide * 0.45;
  const top = HIP - 1, knee = 93.5, ank = 109;
  const armor = t.outfit === "armor";
  const cloth = t.outfit === "robe" || t.outfit === "dress" ? "cloth2" : t.outfit === "suit" || t.outfit === "suitup" || t.outfit === "overalls" ? "cloth" : "cloth2";
  if (t.bone) {
    return part(id, x, top, z, [
      S("light", limb(x, top, 2.6, x, knee, 1.7, 0.7)), S("light", limb(x, knee, 2.2, x - 0.5, ank, 1.3, 0.7)), S("light", oval(x + 0.3, knee, 2.6, 2.4), 0.1),
      S("light", smooth([[x - 2.6, ank - 1], [x + 1.6, ank - 1.5], [x + 8.6, FOOT - 2.4], [x + 8.4, FOOT], [x - 2.8, FOOT]], 0.4), -0.1),
    ]);
  }
  if (plain) {
    return part(id, x, top, z, [
      S(cloth, poly([[x - 5.4 * k, top - 3], [x + 5.4 * k, top - 3], [x + 3.4 * k, ank + 3], [x - 3.1 * k, ank + 3]])),
      S("dark", poly([[x - 3.2 * k, ank], [x + 3.6 * k, ank], [x + 9.5, FOOT], [x - 3.4 * k, FOOT]])),
    ]);
  }
  const trouser: Pt[] = [
    [x - 5.6 * k, top - 3.5], [x + 5.6 * k, top - 3.5], [x + 5.9 * k, top + 7], [x + 4.7 * k, knee - 3], [x + 4.3 * k, knee + 3], [x + 3.7 * k, ank + 1.5],
    [x - 3.1 * k, ank + 1.5], [x - 4.6 * k, knee + 7], [x - 3.7 * k, knee], [x - 5.2 * k, top + 9],
  ];
  const high = t.outfit === "tactical" || t.outfit === "armor" || t.outfit === "jacket" || t.outfit === "uniform" || t.outfit === "cloak" || t.outfit === "coat";
  const by = high ? 101 : 107;
  const boot: Pt[] = [[x - 3.9 * k, by], [x + 4.1 * k, by], [x + 4.2 * k, FOOT - 6.4], [x + 8.6, FOOT - 4.4], [x + 10.4, FOOT - 1.4], [x + 10.2, FOOT], [x - 4.6 * k, FOOT], [x - 4.9 * k, FOOT - 5]];
  return part(id, x, top, z, [
    S(armor ? "metal" : cloth, smooth(trouser, 0.5)),
    !armor && S(cloth, poly([[x - 3.3 * k, knee - 2.5], [x + 4 * k, knee - 0.6], [x + 3.7 * k, knee + 1], [x - 2 * k, knee + 0.4]]), -0.32),
    armor && S("dark", poly([[x - 4 * k, knee - 1.2], [x + 4.4 * k, knee - 1.2], [x + 4.2 * k, knee + 1.4], [x - 4 * k, knee + 1.4]])),
    (armor || t.outfit === "tactical") && S(armor ? "metal" : "dark", smooth([[x - 1.4 * k, knee - 4.4], [x + 5.2 * k, knee - 4], [x + 5.8 * k, knee + 1], [x + 4.4 * k, knee + 4.6], [x - 0.8 * k, knee + 3.6]], 0.4), 0.12),
    S("dark", smooth(boot, 0.32), armor ? 0.25 : 0.1),
    S("dark", poly([[x - 4.7 * k, FOOT - 1.7], [x + 10.4, FOOT - 1.7], [x + 10.2, FOOT], [x - 4.7 * k, FOOT]]), -0.6),
    high && S("dark", poly([[x - 4 * k, by], [x + 4.2 * k, by], [x + 4.2 * k, by + 1.8], [x - 4 * k, by + 1.8]]), 0.32),
    t.outfit === "tactical" && id === "leg_front" && S("dark", box(x - 5.4 * k, top + 9, 6.4, 8, 1), 0.18),
  ]);
}

function arm(t: FigureTraits, x: number, y: number, z: number, id: "arm_back" | "arm_front", sleeve: "cloth" | "skin" | "light" | "metal", plain: boolean, wide: number) {
  const k = 0.5 + wide * 0.5;
  const el = y + 17.5, wr = y + 33;
  const bare = sleeve === "skin" || t.outfit === "vest" && t.build > 0.5;
  if (t.bone) {
    return part(id, x, y, z, [
      S(t.outfit === "rags" ? "cloth" : sleeve, limb(x, y, 4 * k, x, y + 10, 3 * k)), S("light", limb(x, y + 6, 1.9, x, el, 1.4, 0.7)), S("light", limb(x, el, 1.8, x, wr, 1.2, 0.7)), S("light", oval(x + 0.6, wr + 3.2, 2.4, 3)),
    ]);
  }
  if (plain) {
    return part(id, x, y, z, [S(sleeve, limb(x, y, 4.5 * k, x, wr, 2.9 * k)), S(t.outfit === "suitup" || t.robot ? "dark" : "skin", oval(x + 0.3, wr + 2.6, 2.9 * k, 3.2))]);
  }
  const glove = t.outfit === "tactical" || t.outfit === "armor" || t.outfit === "suitup" || t.robot || t.outfit === "jacket" && t.build > 0.2;
  const hand = S(glove ? "dark" : "skin", smooth([[x - 2.6 * k, wr - 0.6], [x + 2.5 * k, wr - 0.6], [x + 3.4 * k, wr + 2.6], [x + 2.9 * k, wr + 6.4], [x - 0.8, wr + 6.8], [x - 2.8 * k, wr + 3.2]], 0.42), glove ? 0.16 : 0);
  const up = bare ? "skin" : sleeve;
  const short = t.outfit === "shirt" || t.outfit === "overalls" || t.outfit === "vest";
  const list: (DrawingShape | false)[] = [
    hand,
    short && S("skin", smooth([[x - 3.1 * k, el - 5], [x + 3.2 * k, el - 5], [x + 3.4 * k, el + 3], [x + 2.4 * k, wr], [x - 2.3 * k, wr], [x - 3.4 * k, el + 4]], 0.5)),
    S(up, smooth([[x - 4.3 * k, y - 2.6], [x, y - 4.6], [x + 4.3 * k, y - 2.4], [x + 4 * k, y + 8], [x + 3.4 * k, el], [x + (short ? 3.6 : 3.3) * k, short ? el - 1 : wr], [x - (short ? 3.6 : 2.8) * k, short ? el - 1 : wr], [x - 3.6 * k, el + 1], [x - 4.1 * k, y + 8]], 0.48)),
  ];
  if (!short && !bare) {
    list.push(S(up, poly([[x - 3.2 * k, el - 2.4], [x + 3 * k, el - 0.4], [x + 2.7 * k, el + 1], [x - 1.6 * k, el + 0.6]]), -0.34));
    list.push(S(t.outfit === "suit" || t.outfit === "coat" ? "light" : up, poly([[x - 2.9 * k, wr - 2.4], [x + 3.3 * k, wr - 2.4], [x + 3.2 * k, wr], [x - 2.8 * k, wr]]), t.outfit === "suit" || t.outfit === "coat" ? 0 : -0.3));
  }
  if (t.outfit === "armor") {
    list.push(S("metal", smooth([[x - 6.2 * k, y + 2], [x - 4.6 * k, y - 5], [x + 2, y - 6.4], [x + 6 * k, y - 2.4], [x + 5.6 * k, y + 4.6], [x, y + 6]], 0.45), 0.14, 0.7));
    list.push(S("metal", smooth([[x - 4 * k, el + 3], [x + 4 * k, el + 3], [x + 3.4 * k, wr + 0.6], [x - 3.2 * k, wr + 0.6]], 0.3), 0.08));
  }
  if (t.outfit === "tactical") list.push(S("dark", smooth([[x - 4.8 * k, y - 2], [x, y - 5.4], [x + 4.9 * k, y - 2], [x + 4.4 * k, y + 4.6], [x - 4.3 * k, y + 4.6]], 0.4), 0.2));
  if (t.outfit === "uniform" && id === "arm_front") list.push(S("accent", poly([[x - 3.6 * k, y + 5], [x + 3.4 * k, y + 5], [x + 3.3 * k, y + 8], [x - 3.5 * k, y + 8]])));
  return part(id, x, y, z, list);
}

function torso(t: FigureTraits, cx: number, w: number, r: Rand, plain: boolean) {
  const L = (y: number, d: number): Pt => [cx - d * w, y];
  const R = (y: number, d: number): Pt => [cx + d * w, y];
  const belly = Math.max(0, t.build - 0.4) * 5;
  const main = t.outfit === "bare" ? "skin" : t.outfit === "vest" || t.outfit === "overalls" ? "light" : t.outfit === "armor" ? "metal" : "cloth";
  const shape = smooth([
    L(SH + 1, 11.2), L(SH - 3.6, 7), [cx + 1.5, SH - 6.4], R(SH - 3.4, 9), R(SH + 2.4, 11.8), [cx + 11.6 * w + belly * 0.4, SH + 10], [cx + 9.2 * w + belly, SH + 22], R(HIP + 2.5, 8.8), R(HIP + 5, 5), L(HIP + 5, 5), L(HIP + 2.5, 8.8), L(SH + 22, 8.6), L(SH + 10, 10.6),
  ], 0.5);
  if (t.bone) {
    const ribs = [0, 1, 2, 3].map((i) => S("dark", limb(cx - 6 + i * 0.4, SH + 3 + i * 5, 1.1, cx + 7.6 - i * 0.5, SH + 4.6 + i * 5, 0.9, 0.9)));
    return part("body", cx, HIP, 0, [S("light", shape), ...ribs, S("light", limb(cx - 1, SH - 4, 1.8, cx - 1, HIP, 1.8)), S(t.outfit === "armor" ? "metal" : "cloth", smooth([L(SH + 14, 9.4), R(SH + 18, 9), R(HIP + 4, 8.4), L(HIP + 5, 8.6)], 0.4)), S("dark", box(cx - 8.6 * w, HIP - 3, 17.4 * w, 2.8, 0.6))]);
  }
  const v = (d: number, y: number): string => poly([[cx + 1 - d * 0.4, SH - 5.4], [cx + 7.4, SH - 5], [cx + 5.6, y]]);
  const belt = S("dark", poly([L(HIP - 3.4, 8.9), [cx + 9 * w + belly * 0.7, HIP - 3.4], [cx + 8.9 * w + belly * 0.5, HIP - 0.2], L(HIP - 0.2, 8.9)]), 0.1);
  const buckle = S("metal", box(cx + 4.2 * w, HIP - 3.6, 3.6, 3.6, 0.6), 0.2);
  if (plain) {
    const s = poly([L(SH - 2, 10.6), [cx - 3, SH - 6], [cx + 6, SH - 6], R(SH - 2, 11), R(HIP + 4, 8.4), L(HIP + 4, 8.4)]);
    return part("body", cx, HIP, 0, [
      S(main, s),
      (t.outfit === "suit" || t.outfit === "coat") && S("light", v(8, SH + 13)),
      t.outfit === "suit" && S("accent", poly([[cx + 5, SH - 3], [cx + 7, SH - 3], [cx + 6.4, SH + 12], [cx + 5.2, SH + 12]])),
      t.outfit === "overalls" && S("cloth", poly([L(SH + 10, 7.6), R(SH + 10, 9.6), R(HIP + 5, 8.6), L(HIP + 5, 8.6)])),
      t.scarf && S("accent", box(cx - 5, SH - 9, 14, 5.4, 2.6)),
    ]);
  }
  const list: (DrawingShape | false)[] = [S(main, shape)];
  switch (t.outfit) {
    case "suit":
    case "coat":
      list.push(
        S("light", v(8, SH + 15)),
        t.outfit === "suit" || r.chance(0.5) ? S("accent", poly([[cx + 4.9, SH - 3.6], [cx + 7.2, SH - 3.6], [cx + 7.4, SH + 10], [cx + 6, SH + 13.4], [cx + 5, SH + 10]])) : S("cloth2", v(5, SH + 12), 0.1),
        S("cloth", poly([[cx - 2.4, SH - 6.4], [cx + 1.8, SH - 5], [cx + 6.4, SH + 14], [cx + 4.6, SH + 17], [cx - 1.4, SH + 6], [cx + 0.6, SH + 4.4], [cx - 2.8, SH + 1]]), 0.16, 0.5),
        S("cloth", poly([[cx + 7.6, SH - 5], [cx + 9.8, SH - 3], [cx + 10.4, SH + 3], [cx + 6.6, SH + 15]]), 0.08, 0.5),
        S("cloth", poly([[cx + 5.6, SH + 15.6], [cx + 6.6, SH + 15.6], [cx + 7.4, HIP + 4], [cx + 6, HIP + 4]]), -0.5),
      );
      if (t.outfit === "coat") list.push(S("cloth", poly([L(HIP - 5.4, 9), [cx + 9.2 * w + belly * 0.7, HIP - 5], [cx + 9 * w + belly * 0.5, HIP - 1.6], L(HIP - 2, 9)]), -0.3), S("metal", box(cx + 3.6 * w, HIP - 5.6, 3.4, 4.2, 0.6), 0.1), S("cloth", poly([[cx - 5.6, SH - 8.8], [cx - 1, SH - 10.4], [cx + 1.8, SH - 4.4], [cx - 3.8, SH - 1.6]]), 0.22, 0.5));
      else list.push(S("light", poly([[cx - 6 * w, SH + 7], [cx - 2.6 * w, SH + 5.6], [cx - 2.8 * w, SH + 7.4], [cx - 5.8 * w, SH + 8.4]])));
      break;
    case "jacket":
    case "hoodie":
      list.push(
        S("light", poly([[cx + 1.6, SH - 5.6], [cx + 8, SH - 4.6], [cx + 7.4, SH + 9], [cx + 6, HIP - 4], [cx + 4.4, HIP - 4]]), -0.1),
        S("cloth", poly([L(HIP - 5, 9), [cx + 9.6 * w + belly, HIP - 5], [cx + 9 * w + belly, HIP], L(HIP, 9)]), -0.3),
        S("cloth", poly([[cx + 1.8, SH - 5], [cx + 3.4, SH - 4], [cx + 5, HIP - 5], [cx + 3.8, HIP - 5]]), 0.25),
      );
      if (t.outfit === "hoodie") list.push(S("cloth", smooth([[cx - 9, SH - 1], [cx - 7.4, SH - 9], [cx + 0.6, SH - 9.4], [cx + 6, SH - 4.6], [cx + 1, SH + 0.6], [cx - 5, SH + 3.4]], 0.5), 0.1, 0.5), S("cloth", smooth([[cx - 3 * w, SH + 18], [cx + 6 * w, SH + 17], [cx + 8 * w, HIP - 6], [cx - 5 * w, HIP - 6]], 0.25), -0.16));
      else list.push(S("cloth", smooth([[cx - 4.6, SH - 8.4], [cx + 1, SH - 8.6], [cx + 3, SH - 3.6], [cx - 3.6, SH - 1.8]], 0.4), 0.2, 0.5), S("dark", box(cx - 4 * w, SH + 15, 5.4, 1.2), 0));
      break;
    case "vest":
    case "tactical": {
      const f = t.outfit === "tactical" ? "dark" : "cloth";
      list.push(S(f, smooth([L(SH - 2, 8.6), [cx - 1, SH - 4], [cx + 2, SH + 4], [cx + 7, SH + 4], R(SH - 2, 9.4), R(SH + 10, 10.6), [cx + 9.2 * w + belly, HIP - 4], L(HIP - 4, 9), L(SH + 10, 10)], 0.34), 0.16, 0.6));
      if (t.outfit === "tactical") for (let i = 0; i < 3; i++) list.push(S("dark", box(cx - 5.6 * w + i * 5.2 * w, HIP - 14, 4.4 * w, 7.4, 0.8), 0.32, 0.5));
      else list.push(S("cloth", poly([[cx + 5, SH + 6], [cx + 6, SH + 6], [cx + 6.6, HIP - 4], [cx + 5.4, HIP - 4]]), -0.5), S("metal", oval(cx + 7.4, SH + 13, 0.9)), S("metal", oval(cx + 7.4, SH + 20, 0.9)));
      if (t.outfit === "tactical") list.push(S("light", box(cx - 2, SH + 7, 7.6, 2.4, 0.4), -0.2));
      break;
    }
    case "uniform":
      list.push(S("cloth", poly([[cx + 1, SH - 6], [cx + 7.6, SH - 5.6], [cx + 8.4, SH - 1], [cx + 4.8, SH + 1.6], [cx + 0.2, SH - 1]]), 0.2, 0.5), S("cloth", poly([[cx + 4.8, SH + 1.6], [cx + 6, SH + 1.6], [cx + 6.8, HIP - 4], [cx + 5.6, HIP - 4]]), -0.45), S("metal", smooth([[cx - 4 * w, SH + 7], [cx - 1.6 * w, SH + 6], [cx - 0.4 * w, SH + 8], [cx - 2.2 * w, SH + 11.6]], 0.2), 0.35), S("cloth", box(cx + 1.6 * w, SH + 8, 5, 5.6, 0.6), -0.16));
      break;
    case "armor":
      list.push(S("metal", smooth([L(SH + 1, 9.4), [cx + 1, SH - 4], R(SH + 1, 10.4), [cx + 11.4 * w, SH + 10], [cx + 6.4 * w, SH + 18], L(SH + 17, 8)], 0.45), 0.16, 0.7), S("dark", poly([[cx + 5, SH - 3], [cx + 6.2, SH - 3], [cx + 7.4, SH + 17], [cx + 6.2, SH + 17]]), 0.1), S("metal", poly([L(HIP - 8, 8.6), R(HIP - 8, 9), R(HIP + 7, 10.4), [cx, HIP + 10], L(HIP + 7, 10)]), -0.12, 0.7), S("accent", poly([[cx + 1, HIP - 1], [cx + 7, HIP - 1], [cx + 6.4, HIP + 12], [cx + 3.6, HIP + 9.6], [cx + 1.4, HIP + 12]])));
      break;
    case "overalls":
      list.push(S("cloth", smooth([L(SH + 12, 8.4), [cx - 2, SH + 8], [cx + 8, SH + 8], R(SH + 13, 10), [cx + 9.4 * w + belly, HIP], R(HIP + 5, 7), L(HIP + 5, 7), L(HIP, 9)], 0.34), 0, 0.5), S("cloth", poly([[cx - 4, SH - 5], [cx - 1, SH - 5.6], [cx + 0.6, SH + 9], [cx - 2.2, SH + 9]])), S("cloth", poly([[cx + 6.6, SH - 5], [cx + 8.8, SH - 4], [cx + 8, SH + 9], [cx + 6, SH + 9]])), S("cloth", box(cx + 0.4, SH + 11.6, 6, 5.4, 0.8), -0.2), S("metal", oval(cx - 0.4, SH + 9.6, 1.1)), S("metal", oval(cx + 7, SH + 9.6, 1.1)));
      break;
    case "labcoat":
      list.push(S("cloth2", poly([[cx + 2, SH - 5.4], [cx + 8, SH - 4.6], [cx + 6.4, HIP]]), 0.1), S("cloth", poly([[cx + 1, SH - 5.8], [cx + 3, SH - 4.4], [cx + 6.8, SH + 14], [cx + 5, SH + 15], [cx, SH + 5]]), 0.12, 0.5), S("accent", box(cx - 5 * w, SH + 9, 1.3, 4)), S("cloth", box(cx - 6 * w, SH + 11, 6, 5.6, 0.6), -0.14));
      break;
    case "suitup":
      list.push(S("light", smooth([L(SH + 4, 6), R(SH + 3, 8), R(SH + 16, 7.4), L(SH + 17, 6)], 0.3), 0, 0.6), S("accent", box(cx + 0.6, SH + 7, 4.4, 2, 0.6)), S("dark", box(cx + 0.6, SH + 11, 6, 1.4, 0.5)));
      break;
    case "rags":
      list.push(S("skin", poly([[cx + 1, SH - 5], [cx + 7.4, SH - 4.6], [cx + 6, SH + 8], [cx + 3.6, SH + 4]])), S("cloth", poly([[cx - 8 * w, SH + 14], [cx - 2, SH + 17], [cx + 2, SH + 14], [cx + 9 * w, SH + 19], [cx + 1, SH + 19.6]]), -0.4), S("skin", poly([[cx - 6 * w, SH + 22], [cx - 2 * w, SH + 21], [cx - 3 * w, SH + 26]]), -0.12));
      break;
    case "bare":
      list.push(S("skin", smooth([[cx - 1, SH + 5], [cx + 9 * w, SH + 5], [cx + 9.4 * w, SH + 11], [cx + 3, SH + 12.6]], 0.45), 0.1), S("dark", limb(cx - 7.6 * w, SH, 1.4, cx + 7 * w, HIP - 6, 1.4)));
      break;
    default:
      list.push(S(main, poly([[cx + 1, SH - 5.8], [cx + 7.8, SH - 5], [cx + 7, SH - 1.6], [cx + 2, SH - 2]]), 0.2), S(main, poly([[cx + 3 * w, SH + 10], [cx + 9.6 * w, SH + 14], [cx + 9 * w, SH + 15.4], [cx + 2 * w, SH + 12]]), -0.28), S(main, poly([[cx - 6 * w, HIP - 9], [cx + 3 * w, HIP - 7], [cx + 2 * w, HIP - 5.8], [cx - 6 * w, HIP - 7.6]]), -0.28));
  }
  if (!["robe", "cloak", "armor", "coat", "dress", "suit", "labcoat"].includes(t.outfit)) list.push(belt, buckle);
  if (t.outfit === "robe" || t.outfit === "cloak") list.push(S(t.outfit === "robe" ? "accent" : "dark", poly([L(HIP - 6, 9), R(HIP - 5, 9.4), R(HIP - 1.8, 9.2), L(HIP - 2.4, 9)])));
  if (t.bag) list.push(S("wood", limb(cx + 6 * w, SH - 4, 1.2, cx - 8 * w, HIP - 1, 1.2)), S("wood", box(cx - 14 * w, HIP - 5, 11, 11.4, 1.8), -0.08, 0.6), S("wood", box(cx - 14 * w, HIP - 5, 11, 4.6, 1.6), 0.14));
  if (t.pack) list.unshift(S("wood", smooth([[cx - 10 * w, SH - 1], [cx - 18 * w, SH + 1], [cx - 19.4 * w, SH + 16], [cx - 17 * w, HIP - 4], [cx - 9 * w, HIP - 4]], 0.4), -0.05, 0.6), S("cloth2", limb(cx - 18 * w, SH - 3.4, 3, cx - 9 * w, SH - 3.8, 3)));
  if (t.scarf) list.push(S("accent", smooth([[cx - 5.6, SH - 5], [cx - 3, SH - 9.6], [cx + 5, SH - 9.4], [cx + 9, SH - 5.6], [cx + 6, SH - 1.4], [cx - 2, SH - 1]], 0.45), 0, 0.5));
  return part("body", cx, HIP, 2, list);
}

function skirt(t: FigureTraits, cx: number, w: number, r: Rand, plain: boolean) {
  const y0 = HIP - 6;
  const ragged = (x0: number, x1: number, y: number, n: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => [x1 + ((x0 - x1) * i) / n, y + (i % 2 ? -4 : 0) + r.between(-1.6, 1.6)]);
  switch (t.outfit) {
    case "coat":
    case "labcoat": {
      const y1 = t.outfit === "coat" ? 99 : 94;
      return part("extra", cx, y0, 2, [
        S("cloth", smooth([[cx - 9.2 * w, y0], [cx + 6.6, y0], [cx + 7.4, y0 + 10], [cx + 6.6, y1 - 6], [cx + 5, y1], [cx - 13 * w, y1 + 2], [cx - 14.2 * w, y1 - 8], [cx - 11 * w, y0 + 12]], 0.3), -0.06),
        !plain && S("cloth", poly([[cx - 5 * w, y0 + 12], [cx - 4 * w, y0 + 12], [cx - 6 * w, y1 + 1], [cx - 9 * w, y1 + 1]]), -0.45),
        !plain && S("cloth", poly([[cx + 1, y0 + 6], [cx + 5.4, y0 + 7], [cx + 5.2, y0 + 9], [cx + 0.8, y0 + 8]]), -0.4),
      ]);
    }
    case "robe":
    case "dress":
      return part("extra", cx, y0, 2, [
        S("cloth", smooth([[cx - 9 * w, y0], [cx + 9.4 * w, y0], [cx + 12 * w, 92], [cx + 14 * w, FOOT - 3], [cx, FOOT - 1.4], [cx - 15 * w, FOOT - 2.4], [cx - 12 * w, 92]], 0.36)),
        !plain && S("cloth", poly([[cx + 2, y0 + 6], [cx + 3, y0 + 6], [cx + 5, FOOT - 3], [cx + 1, FOOT - 3]]), -0.4),
        !plain && S("cloth", poly([[cx - 5, y0 + 10], [cx - 4, y0 + 10], [cx - 6, FOOT - 3], [cx - 9, FOOT - 3]]), -0.4),
        t.outfit === "robe" && S("accent", poly([[cx - 14.6 * w, FOOT - 7], [cx + 13.6 * w, FOOT - 7.6], [cx + 14 * w, FOOT - 4], [cx - 15 * w, FOOT - 3.4]])),
      ]);
    case "cloak": {
      const y1 = t.ghost ? 112 : 104;
      return part("extra", cx - 4, SH - 4, t.ghost ? 2 : -4, [
        S("cloth", poly([[cx - 4, SH - 6], [cx + 8, SH - 3], [cx + 9 * w, HIP], ...ragged(cx - 20 * w, cx + (t.ghost ? 11 : 2) * w, y1, 7), [cx - 15 * w, HIP], [cx - 10 * w, SH + 2]]), -0.12),
        !plain && S("cloth", poly([[cx - 8, SH + 6], [cx - 7, SH + 6], [cx - 10 * w, y1 - 6], [cx - 14 * w, y1 - 5]]), -0.4),
      ]);
    }
    default:
      if (t.scarf) return part("extra", cx - 4, SH - 6, -4, [S("accent", smooth([[cx - 2, SH - 8], [cx - 5, SH - 3], [cx - 9, SH + 10], [cx - 8, SH + 24], [cx - 13, SH + 25], [cx - 14, SH + 10], [cx - 9, SH - 5]], 0.4), -0.08)]);
      if (t.outfit === "armor" && r.chance(0.6)) return part("extra", cx - 5, SH - 3, -4, [S("accent", poly([[cx - 4, SH - 5], [cx + 4, SH], ...ragged(cx - 17 * w, cx - 1, 98, 5), [cx - 13 * w, SH + 14]]), -0.12)]);
      return null;
  }
}

function head(t: FigureTraits, x: number, r: Rand, plain: boolean) {
  const list: (DrawingShape | false)[] = [];
  const dark = lumaOf(t.skin) < 0.35;
  const face: Pt[] = [[x - 5.4, 17.4], [x - 1, TOP + 0.4], [x + 4.4, 15.6], [x + 6.4, 19.6], [x + 6.3, 21.6], [x + 7.7, 24.2], [x + 6.4, 25.2], [x + 6.1, 28], [x + 4.4, CHIN + 0.4], [x + 0.6, CHIN - 0.4], [x - 3.2, 27.4], [x - 5.6, 23.4]];
  list.push(S(t.bone ? "light" : "skin", poly([[x - 4.2, 25], [x + 2.8, 27], [x + 2.4, SH - 2], [x - 5.4, SH - 2]]), -0.2));
  if (t.hat === "space") {
    list.push(S("light", oval(x + 0.4, 22, 11, 11.4), 0.1), S("dark", smooth([[x - 2, 15.6], [x + 6, 14.6], [x + 10.4, 21], [x + 7.6, 28], [x - 1, 28.4], [x - 3.6, 22]], 0.5), 0.12), S("light", poly([[x + 5, 16.6], [x + 7.4, 17.6], [x + 6.4, 23], [x + 4.6, 22]]), 0.3), S("accent", box(x - 6, 31, 13, 2.6, 1.2)));
    return part("head", x - 2, SH - 5, 3, list);
  }
  if (t.robot) {
    list.push(S("metal", smooth([[x - 6, 15.6], [x + 4.6, 14], [x + 7.6, 20], [x + 6.4, 29], [x - 2, 30.6], [x - 6.4, 25]], 0.26), 0.1, 0.7), S("dark", smooth([[x - 0.6, 19], [x + 7.6, 18.4], [x + 7.8, 23.6], [x + 0, 24]], 0.25)), S("dark", box(x - 5, 20, 3, 5, 1), 0.2), !t.glow && S("accent", box(x + 2, 20.4, 4.6, 1.5, 0.6)), S("metal", limb(x - 3.4, 15, 0.7, x - 5.6, 7, 0.5)));
    return part("head", x - 2, SH - 5, 3, list);
  }
  if (t.hat === "pumpkin") {
    list.push(S("accent", smooth([[x - 9, 21], [x - 6, 13], [x + 1, 11.6], [x + 8, 13.6], [x + 10.6, 21], [x + 7, 29], [x, 31], [x - 7, 28.6]], 0.5), 0.05), S("dark", poly([[x + 0.6, 21], [x + 3.4, 16.8], [x + 5, 21]])), S("dark", poly([[x + 6, 21], [x + 7.6, 17], [x + 9.2, 20.6]])), S("dark", poly([[x - 0.6, 24.4], [x + 3, 25.6], [x + 6, 25.4], [x + 9.2, 23.6], [x + 6.6, 28], [x + 2, 28]])), S("wood", limb(x + 1, 12, 1.4, x - 1, 7.4, 1)));
    return part("head", x - 2, SH - 5, 3, list);
  }
  const skull = t.bone || t.hat === "skull";
  if (t.hat !== "knight") list.push(S(skull ? "light" : "skin", smooth(plain ? [[x - 5.2, 17], [x, 14.8], [x + 5.6, 17], [x + 6.2, 23], [x + 4.6, 29.4], [x - 1, 30], [x - 5, 25]] : face, plain ? 0.5 : 0.36)));
  if (skull) list.push(S("dark", oval(x + 3.4, 21.4, 1.9, 2.1)), S("dark", poly([[x + 6.2, 23.4], [x + 7.2, 25.2], [x + 5.8, 25.2]])), S("dark", poly([[x + 0.6, 27.4], [x + 6, 27], [x + 6, 27.9], [x + 0.6, 28.4]])));
  else if (!plain && t.hat !== "knight" && t.hat !== "gasmask") {
    list.push(S("skin", poly([[x + 2, 20], [x + 6.3, 19.8], [x + 6.2, 21.9], [x + 2.6, 22.2]]), -0.46), S("dark", poly([[x + 3.4, 21], [x + 5.9, 20.9], [x + 5.7, 22], [x + 3.7, 22.1]]), -0.3));
    list.push(S("skin", poly([[x + 3.2, 27], [x + 6.2, 26.7], [x + 6, 27.6], [x + 3.4, 27.7]]), -0.42), S("skin", oval(x - 2.6, 22.8, 1.5, 2.2), -0.12));
    if (t.old) list.push(S("skin", poly([[x + 1.4, 24], [x + 4, 26], [x + 3.4, 26.4], [x + 1, 24.8]]), -0.3));
  } else if (plain && t.hat !== "gasmask" && t.hat !== "knight") list.push(S("dark", box(x + 3, 21, 2.2, 1.2, 0.4)));
  if (t.dead) list.push(S("light", oval(x + 4.6, 21.4, 1.1, 0.9), 0.3), S("dark", poly([[x + 2.6, 27], [x + 6, 26.4], [x + 5.6, 28.6], [x + 3, 28.6]])));
  if (t.beard && !skull) {
    const long = t.beard === 2 ? 6 : 1.4;
    list.push(S("hair", smooth([[x - 3.6, 24], [x - 1, 26.4], [x + 3, 25.8], [x + 6.4, 26], [x + 6.2, CHIN], [x + 3.6, CHIN + long], [x - 0.6, CHIN + long * 0.6]], 0.36), t.beard === 1 ? -0.1 : 0));
  }
  if (!skull && t.hat !== "knight" && t.hat !== "helmet" && t.hat !== "hood") hair(list, t, x, plain);
  if (t.glasses) list.push(S("dark", box(x + 0.6, 20.2, 6.4, 2.6, 0.8), -0.4));
  if (t.mask) list.push(S(dark ? "cloth2" : "dark", smooth([[x - 3.4, 23.4], [x + 6.8, 23.6], [x + 7, 27], [x + 4, CHIN + 1.4], [x - 1.4, CHIN + 0.4]], 0.3)));
  hat(list, t, x, plain, r);
  return part("head", x - 2, SH - 5, 3, list);
}

function hair(list: (DrawingShape | false)[], t: FigureTraits, x: number, plain: boolean): void {
  const cap: Pt[] = [[x - 6.4, 21.6], [x - 6.6, 16.6], [x - 3, 12.8], [x + 2.6, 12.4], [x + 6.2, 15.4], [x + 6, 18], [x + 2.6, 17.2], [x - 0.6, 18.6], [x - 2, 22], [x - 4.2, 24.6]];
  if (t.hair === "bald") return;
  if (t.hair === "swept") list.push(S("hair", smooth([...cap.slice(0, 3), [x + 3, 10.6], [x + 8, 13], [x + 6, 17], ...cap.slice(6)], 0.42)));
  else if (t.hair === "curly") list.push(S("hair", smooth([[x - 8, 22], [x - 8.4, 15], [x - 3.6, 10], [x + 3, 9.8], [x + 7.4, 13.6], [x + 6.2, 17.8], [x + 2, 17.4], [x - 1.4, 20], [x - 3, 25]], 0.55)));
  else {
    if (t.hair === "long") list.unshift(S("hair", smooth([[x - 6, 15], [x + 1, 14], [x - 1, 26], [x - 3, 37], [x - 10.6, 38], [x - 9.6, 26]], 0.42), -0.12));
    if (t.hair === "tail") list.unshift(S("hair", smooth([[x - 5, 15.6], [x - 11, 17], [x - 13.4, 25], [x - 12, 34], [x - 9.6, 27], [x - 6, 21]], 0.45), -0.08));
    if (t.hair === "bun") list.unshift(S("hair", oval(x - 7.4, 15.4, 3.9, 3.9), -0.08));
    if (t.hair === "bob") list.push(S("hair", smooth([[x - 7.2, 27.6], [x - 7.4, 16.6], [x - 3, 12.4], [x + 3, 12], [x + 6.6, 15.6], [x + 6.2, 18.6], [x + 2.4, 17.2], [x - 0.4, 19.6], [x - 0.6, 28]], 0.4)));
    else list.push(S("hair", smooth(cap, 0.42)));
  }
  if (!plain) list.push(S("hair", smooth([[x - 3, 14], [x + 2, 13.4], [x + 5, 15], [x + 1, 15], [x - 3, 16.6]], 0.4), 0.18));
}

function hat(list: (DrawingShape | false)[], t: FigureTraits, x: number, plain: boolean, r: Rand): void {
  switch (t.hat) {
    case "fedora":
    case "wide":
    case "straw": {
      const brim = t.hat === "fedora" ? 11 : 15, tall = t.hat === "wide" ? 10 : 9;
      const f = t.hat === "straw" ? "light" : "cloth";
      list.push(
        S(f, smooth([[x - 6, 17], [x - 5.8, 16 - tall], [x - 2, 14 - tall], [x + 1, 15 - tall], [x + 4.4, 13.8 - tall], [x + 6.4, 16.6 - tall], [x + 6.6, 17]], 0.34), -0.08),
        S("dark", poly([[x - 6.2, 13.4], [x + 6.6, 13], [x + 6.8, 16.4], [x - 6.2, 17]])),
        S(f, smooth([[x - brim, 18.6], [x - 6, 15.6], [x + 6, 15.4], [x + brim + 1, 17.4], [x + 7, 18.6], [x - 4, 19.2]], 0.36), 0.08, 0.5),
      );
      break;
    }
    case "cap":
      list.push(S("accent", smooth([[x - 6.8, 19], [x - 6.6, 14], [x - 1, 11.2], [x + 4.6, 12.6], [x + 6.4, 17.4]], 0.4)), S("accent", smooth([[x + 2.6, 16.6], [x + 7, 16.2], [x + 13, 18.4], [x + 12.6, 19.6], [x + 3, 19]], 0.3), -0.3));
      break;
    case "beanie":
      list.push(S("cloth2", smooth([[x - 7, 19.4], [x - 6.6, 12.8], [x - 1, 9.8], [x + 5, 11.6], [x + 7, 18]], 0.42), 0.12), S("cloth2", smooth([[x - 7.2, 20.2], [x - 7, 16.8], [x + 6.8, 15.4], [x + 7.2, 18.6]], 0.2), 0.3, 0.4));
      break;
    case "helmet":
    case "hardhat":
      list.push(S(t.hat === "hardhat" ? "accent" : t.outfit === "tactical" ? "dark" : "cloth2", smooth([[x - 8, 22.6], [x - 8.2, 15], [x - 3, 9.6], [x + 4, 9.8], [x + 8.4, 15], [x + 8, 18.6], [x + 1, 18.4], [x - 1.6, 24.4]], 0.4), 0.18), S(t.hat === "hardhat" ? "accent" : "dark", poly([[x - 1, 17], [x + 9.6, 16.4], [x + (t.hat === "hardhat" ? 12 : 9.8), 18.8], [x - 1, 19.4]]), -0.2));
      if (t.outfit === "tactical" && !t.bone) list.push(S("metal", smooth([[x + 0.4, 18.6], [x + 9, 18], [x + 9.8, 25], [x + 6.4, 29], [x + 1.6, 27]], 0.3), -0.4), S("light", poly([[x + 5.4, 19.4], [x + 7.6, 19.2], [x + 8, 24], [x + 6.4, 25]]), -0.1));
      break;
    case "peaked":
      list.push(S("cloth", smooth([[x - 7.4, 15.6], [x - 9, 11.6], [x - 1, 8.4], [x + 8, 9.6], [x + 9, 12.8], [x + 6.8, 16]], 0.38), 0.04), S("dark", poly([[x - 7, 15], [x + 7, 14.4], [x + 7, 17.6], [x - 6.8, 18.6]])), S("dark", smooth([[x + 2, 16.8], [x + 7.6, 16.4], [x + 11, 19], [x + 5, 19.4]], 0.3), 0.15), S("metal", oval(x + 4, 13, 1.6), 0.3));
      break;
    case "hood":
      list.push(S("cloth", smooth([[x + 4, 12.4], [x - 3, 10.4], [x - 9, 16], [x - 9.6, 27], [x - 6, 35], [x + 2.6, 35.6], [x + 0.6, 28.6], [x - 0.6, 22], [x + 2.4, 17], [x + 6.8, 15.6]], 0.42), 0.04, 0.5), S("dark", smooth([[x + 6.4, 15.8], [x + 2.4, 17], [x - 0.6, 22], [x + 0.6, 28.6], [x + 2.4, 29.4], [x + 2.2, 23], [x + 4.6, 18.4]], 0.4), -0.4));
      if (t.ghost || /reaper/.test(t.hold)) list.push(S("dark", smooth([[x + 5.6, 16.4], [x + 1.6, 18], [x - 0.4, 22], [x + 0.8, 28.6], [x + 5, 30], [x + 7.6, 24]], 0.4), -0.5), S("light", oval(x + 4.6, 22, 1.2, 0.8), 0.4));
      break;
    case "crown":
      list.push(S("metal", poly([[x - 6.6, 17.6], [x - 7.4, 8.4], [x - 3.6, 12.6], [x - 0.6, 6.6], [x + 2.6, 12.2], [x + 7, 7.6], [x + 6.6, 16.6]]), 0.2, 0.5), S("accent", oval(x + 0.2, 14.4, 1.4)));
      break;
    case "horns":
      list.push(S("light", smooth([[x - 3, 15.6], [x - 9.6, 12], [x - 11, 3.6], [x - 7.4, 8.6], [x - 1.4, 12]], 0.4), -0.05, 0.5), S("light", smooth([[x + 1, 14.6], [x + 6, 9.4], [x + 5.4, 1.8], [x + 9.2, 8], [x + 5.8, 15.4]], 0.4), 0.05, 0.5));
      break;
    case "knight":
      list.push(S("metal", smooth([[x - 7, 25], [x - 7.4, 15.4], [x - 1, 10], [x + 5, 11.4], [x + 8.8, 18], [x + 9, 24], [x + 5, 31.6], [x - 3, 31]], 0.34), 0.12, 0.7), S("dark", poly([[x + 1.4, 19.8], [x + 9, 19], [x + 9.2, 21.6], [x + 1.4, 22.2]]), -0.4), S("metal", poly([[x + 4.6, 12], [x + 5.8, 12.4], [x + 6.4, 30], [x + 4.8, 31]]), 0.34), !plain && S("dark", oval(x + 7.2, 26, 0.6)), !plain && S("dark", oval(x + 3, 26, 0.6)), r.chance(0.7) && S("accent", smooth([[x - 1, 11], [x - 3, 4], [x - 10, 3.4], [x - 15, 10], [x - 13, 19], [x - 9.6, 12], [x - 5, 12]], 0.46)));
      break;
    case "gasmask":
      list.push(S("dark", smooth([[x - 3, 17.4], [x + 6.8, 16.6], [x + 8, 22], [x + 7, 28], [x + 2, 30.6], [x - 2, 26]], 0.34), 0.16, 0.5), S("light", oval(x + 4.4, 20.8, 2.2, 2.4), -0.1, 0.8), S("metal", limb(x + 7, 27, 2.8, x + 10.6, 29.6, 3), -0.15), S("dark", poly([[x - 6, 19.4], [x - 1.6, 20], [x - 1.6, 21.8], [x - 6, 21.4]])));
      break;
    case "bandana":
      list.push(S("accent", smooth([[x - 6.8, 18.8], [x - 6, 13.4], [x, 11.4], [x + 5.8, 13.6], [x + 6.8, 17.6]], 0.36)), S("accent", poly([[x - 6.2, 17], [x - 12, 18.4], [x - 12.6, 22], [x - 6, 19.6]]), -0.25));
      break;
    case "goggles":
      list.push(S("dark", poly([[x - 6.6, 15.4], [x + 6, 14.6], [x + 6, 16.8], [x - 6.4, 17.8]])), S("metal", oval(x + 3.8, 15.6, 2.5, 2.2), 0.1), S("light", oval(x + 4.2, 15.4, 1.4, 1.2), 0.3));
      break;
    case "visor":
      list.push(S("dark", smooth([[x - 3, 19.4], [x + 7.6, 18.4], [x + 8, 22.6], [x - 2, 23.4]], 0.25)), !t.glow && S("accent", box(x + 1, 20.2, 6.2, 1.2, 0.5)));
      break;
    default:
  }
}
