import type { ArtFamily, Drawing, DrawingShape } from "@gen/spec";
import type { Rand } from "../rand";
import { limb, oval, poly, smooth, type Pt } from "../shapes";
import { blend, sink } from "../tint";
import { colorIn } from "../words";
import { S, drawing, part } from "./kit";
import { glowFor } from "./weapon";

export type BeastForm = "wolf" | "cat" | "bear" | "boar" | "horse" | "deer" | "rat" | "lizard" | "spider" | "crab" | "beetle" | "brute" | "fish";

const FORMS: readonly (readonly [RegExp, BeastForm])[] = [
  [/fish|trout|salmon|shark|carp|perch|eel\b|pike\b|squid|whale|dolphin/, "fish"], [/spider|scorpion|arachn|\btick/, "spider"], [/beetle|scarab|\bants?\b|roach|weevil|centipede|millipede|\bbugs?\b|insect/, "beetle"], [/crab|lobster|crust/, "crab"], [/horse|pony|unicorn|steed|mule|camel|donkey|ostrich/, "horse"], [/deer|elk|stag|moose|antelope|goat|sheep|ram\b|llama/, "deer"],
  [/bear|gorilla|ape|yeti/, "bear"], [/boar|pig|hog|rhino|bull|\box\b|bison|cow|buffalo/, "boar"], [/rat\b|mouse|weasel|ferret|rabbit|hare|squirrel|raccoon/, "rat"], [/lizard|croc|gator|raptor|dino|gecko|salamander|newt|dragon|iguana|turtle|frog|toad/, "lizard"],
  [/cat\b|panther|lion|tiger|leopard|lynx|jaguar|puma|fox/, "cat"], [/wolf|hound|dog\b|jackal|hyena|coyote|mutt|warg/, "wolf"],
];

export function beastForm(text: string): BeastForm | null {
  const t = text.toLowerCase();
  for (const [re, f] of FORMS) if (re.test(t)) return f;
  return null;
}

interface Shape {
  tiles: number;
  back: number;
  belly: number;
  chest: number;
  rump: number;
  leg: number;
  neck: Pt;
  snout: number;
  skull: number;
  ear: "point" | "round" | "long" | "none";
  tail: "brush" | "thin" | "stub" | "heavy";
  mane: boolean;
  color: string;
}

const G = 88;
const BODIES: Record<Exclude<BeastForm, "spider" | "crab" | "beetle" | "fish">, Shape> = {
  wolf: { tiles: 1.15, back: 34, belly: 56, chest: 15, rump: 11, leg: 5, neck: [112, 26], snout: 17, skull: 9, ear: "point", tail: "brush", mane: true, color: "#5b5752" },
  cat: { tiles: 1.1, back: 37, belly: 56, chest: 11.5, rump: 11, leg: 5, neck: [112, 30], snout: 9, skull: 8.4, ear: "round", tail: "thin", mane: false, color: "#7a6046" },
  bear: { tiles: 1.55, back: 24, belly: 63, chest: 20, rump: 21, leg: 9, neck: [116, 33], snout: 13, skull: 12, ear: "round", tail: "stub", mane: false, color: "#4d3b2e" },
  boar: { tiles: 1.15, back: 28, belly: 64, chest: 19, rump: 15, leg: 5.4, neck: [115, 42], snout: 19, skull: 12, ear: "point", tail: "thin", mane: true, color: "#54433a" },
  horse: { tiles: 2, back: 30, belly: 55, chest: 15.5, rump: 15.5, leg: 5, neck: [117, 10], snout: 23, skull: 9.4, ear: "point", tail: "brush", mane: true, color: "#5d402c" },
  deer: { tiles: 1.6, back: 36, belly: 54, chest: 11, rump: 10.5, leg: 3.4, neck: [115, 15], snout: 13, skull: 6.8, ear: "long", tail: "stub", mane: false, color: "#84634a" },
  rat: { tiles: 0.7, back: 34, belly: 66, chest: 13, rump: 20, leg: 5, neck: [112, 46], snout: 20, skull: 11, ear: "round", tail: "thin", mane: false, color: "#5c534d" },
  lizard: { tiles: 1.05, back: 44, belly: 66, chest: 12, rump: 13, leg: 6, neck: [116, 42], snout: 24, skull: 9.5, ear: "none", tail: "heavy", mane: true, color: "#52604a" },
  brute: { tiles: 1.6, back: 20, belly: 62, chest: 25, rump: 14, leg: 9.5, neck: [116, 34], snout: 16, skull: 13, ear: "none", tail: "stub", mane: true, color: "#54484c" },
};

export function buildBeast(text: string, form: BeastForm, r: Rand, family: ArtFamily): Drawing {
  const t = text.toLowerCase();
  const plain = family === "minimal";
  const big = /giant|huge|great|massive|alpha|dire|towering/.test(t) ? 1.3 : /small|tiny|young|cub|pup/.test(t) ? 0.75 : 1;
  const glow = /glow|spectral|demon|ember|fire|cyber|void|undead|cursed|toxic/.test(t);
  if (form === "spider") return spider(t, r, big, plain, glow);
  if (form === "beetle") return beetle(t, r, big, plain, glow);
  if (form === "crab") return crab(t, r, big, plain);
  if (form === "fish") return fish(t, big, plain);
  const b = BODIES[form];
  const said = colorIn(t);
  const hide = said ? blend(said, b.color, 0.55) : b.color;
  const robot = /robot|mech|cyber|metal|steel/.test(t);
  const [nx, ny] = b.neck;
  const cy = (b.back + b.belly) / 2;
  const main = robot ? "metal" : "cloth";
  const torso = smooth([
    [26, b.back + 5], [40, cy - b.rump], [66, b.back + (form === "bear" || form === "brute" ? -4 : 3)], [92, cy - b.chest - 1], [106, b.back + 3], [107, cy + 6], [96, cy + b.chest], [70, b.belly - 1], [44, b.belly - (form === "wolf" || form === "cat" ? 5 : 0)], [28, cy + b.rump * 0.7], [23, cy],
  ], 0.6);
  const hx = nx + 4, sk = b.skull;
  const headShape = smooth([
    [hx - sk, ny - sk * 0.4], [hx - 1, ny - sk], [hx + sk * 0.6, ny - sk * 0.62], [hx + sk + b.snout * 0.55, ny - sk * 0.05], [hx + sk + b.snout * 0.92, ny + sk * 0.2], [hx + sk + b.snout * 0.86, ny + sk * 0.72], [hx + sk * 0.7, ny + sk * 0.86], [hx - sk * 0.4, ny + sk], [hx - sk, ny + sk * 0.4],
  ], 0.46);
  const longHead = smooth([[hx - 9, ny - 3], [hx - 5, ny - 10], [hx + 3, ny - 9], [hx + 14, ny + 4], [hx + 23, ny + 14], [hx + 23.6, ny + 20], [hx + 18, ny + 22.4], [hx + 11, ny + 18], [hx + 3, ny + 13], [hx - 5, ny + 9]], 0.4);
  const nk = Math.max(b.chest * 0.75, sk * 1.02);
  const neck = smooth([[94, cy - b.chest * 0.95], [hx - sk * 0.9, ny - sk * 0.7], [hx + 1, ny - sk * 0.4], [hx + sk * 0.4, ny + sk * 0.8], [106, cy + nk * 0.55], [96, cy + nk]], 0.45);
  const legPart = (id: "leg_back" | "leg_front", x: number, top: number) => {
    const w = b.leg, hind = id === "leg_back";
    const knee = top + (G - top) * 0.52;
    return part(id, x, top, 1, [
      S(main, smooth(hind
        ? [[x - w * 1.9, top - 6], [x + w * 1.6, top - 7], [x + w * 1.9, top + 6], [x + w * 0.7, knee - 1], [x + w * 0.2, knee + 5], [x + w * 0.75, G - 6], [x + w * 1.9, G - 3], [x + w * 1.9, G], [x - w * 0.9, G], [x - w * 0.75, G - 8], [x - w * 1.25, knee + 2], [x - w * 1.7, knee - 6]]
        : [[x - w * 1.35, top - 8], [x + w * 1.35, top - 8], [x + w * 1.1, knee - 3], [x + w * 0.8, knee + 3], [x + w * 0.7, G - 6], [x + w * 1.8, G - 3], [x + w * 1.8, G], [x - w * 0.8, G], [x - w * 0.75, knee + 4], [x - w, knee - 3]], 0.46)),
      (form === "horse" || form === "deer" || form === "boar") && S("dark", poly([[x - w * 0.85, G - 5], [x + w, G - 5], [x + w * 1.8, G], [x - w * 0.9, G]])),
      !plain && (form === "bear" || form === "wolf" || form === "cat" || form === "lizard" || form === "brute") && S("light", poly([[x + w * 1.2, G - 3], [x + w * 2.4, G], [x + w * 0.9, G]]), -0.1),
      robot && S("dark", oval(x, knee, w * 0.8)),
    ]);
  };
  const ears = b.ear === "point"
    ? [S(main, poly([[hx - 5, ny - sk * 0.7], [hx - 4.4, ny - sk - 8.6], [hx + 1.6, ny - sk * 0.85]]), 0.05), S(main, poly([[hx - 9, ny - sk * 0.35], [hx - 10.6, ny - sk - 6.6], [hx - 3.6, ny - sk * 0.7]]), -0.3)]
    : b.ear === "round" ? [S(main, oval(hx - 5, ny - sk * 0.95, 3.8, 4.1), -0.1)]
    : b.ear === "long" ? [S(main, smooth([[hx - 5, ny - sk * 0.4], [hx - 15, ny - sk - 4], [hx - 9, ny - sk * 1.4], [hx - 2, ny - sk * 0.8]], 0.4), -0.1)] : [];
  const antler = form === "deer" && !/sheep|llama/.test(t) ? [S("light", poly([[hx - 2, ny - 6], [hx - 8, ny - 17], [hx - 4, ny - 22], [hx - 6, ny - 16], [hx + 1, ny - 24], [hx - 2.4, ny - 14], [hx + 7, ny - 19], [hx, ny - 10], [hx + 0.6, ny - 6]]), -0.2)] : [];
  const manes = b.mane ? form === "horse"
    ? [S("hair", smooth([[hx + 3, ny - sk - 2], [hx - 9, ny - 8], [98, cy - 24], [84, cy - b.chest + 1], [92, cy + 1], [101, cy - 6], [108, cy - 13], [hx - 4, ny + 9], [hx + 5, ny - 4]], 0.4))]
    : [S("hair", poly([[70, b.back + 2], [77, b.back - 7], [81, b.back - 1], [88, b.back - 9], [92, b.back - 2], [100, b.back - 9], [103, b.back - 2], [hx - 6, ny - sk - 3], [hx - 5, ny], [98, cy - 4], [84, b.back + 7]]))] : [];
  const tail = b.tail === "brush"
    ? smooth(form === "horse" ? [[31, b.back + 1], [19, b.back - 1], [9, b.back + 12], [6, b.back + 34], [10, b.back + 50], [20, b.back + 36], [22, b.back + 20], [30, b.back + 12]] : [[30, b.back + 4], [18, b.back + 3], [4, b.back + 14], [-2, b.back + 26], [9, b.back + 23], [22, b.back + 14]], 0.5)
    : b.tail === "thin" ? smooth([[30, b.back + 6], [16, b.back + 8], [6, b.back + 1], [1, b.back - 9], [3, b.back - 10], [9, b.back - 1], [18, b.back + 4], [30, b.back + 2]], 0.5)
    : b.tail === "heavy" ? smooth([[34, cy - 11], [18, cy - 4], [2, cy + 9], [-14, cy + 11], [2, cy + 15], [20, cy + 11], [36, cy + 10]], 0.5) : smooth([[28, b.back + 4], [20, b.back + 6], [21, b.back + 12], [29, b.back + 11]], 0.5);
  const eye = [hx + sk * 0.35, ny - sk * 0.18] as const;
  const snoutX = hx + sk + b.snout * 0.9;
  return drawing("beast", 146, 90, b.tiles * big, { cloth: hide, hair: sink(hide, form === "horse" ? 0.7 : 0.45), dark: "#1d1a18", light: "#d8cfb6", metal: "#7d848a", accent: "#b8472b", ...(glow ? { glow: glowFor(t) } : {}) }, [
    part("tail", 30, b.back + 7, -3, [S(form === "horse" ? "hair" : main, tail, -0.06)]),
    legPart("leg_back", 38, cy + 3),
    legPart("leg_front", 97, cy + 4),
    part("body", 66, b.belly - 4, 2, [
      S(main, torso),
      !plain && S("light", smooth([[48, b.belly - 5], [70, b.belly - 2], [96, cy + b.chest - 2], [103, cy + 7], [94, cy + b.chest * 0.55], [68, b.belly - 8]], 0.45), -0.42),
      ...(robot ? [S("dark", poly([[58, b.back + 6], [60, b.back + 6], [60, b.belly - 4], [58, b.belly - 4]])), S("accent", oval(84, cy, 4))] : []),
      form === "lizard" && !plain && S("hair", poly([[36, cy - 12], [42, cy - 19], [48, cy - 13], [56, cy - 21], [62, cy - 12], [72, cy - 20], [78, cy - 12], [88, cy - 18], [94, cy - 11], [60, cy - 9]])),
      ...(/plated|armou?red/.test(t) ? [S("metal", smooth([[44, b.back + 1], [70, b.back - 2], [96, b.back], [98, cy], [70, cy + 2], [44, cy]], 0.3), 0, 0.7)] : []),
    ]),
    part("head", 104, cy - b.chest * 0.2, 3, [
      S(main, neck, -0.05), ...manes, ...antler, ...ears, S(main, form === "horse" ? longHead : headShape, 0.04),
      form !== "horse" && S("dark", poly([[hx + sk * 0.7, ny + sk * 0.42], [snoutX, ny + sk * 0.42], [snoutX - 1, ny + sk * 0.62], [hx + sk * 0.7, ny + sk * 0.6]])),
      !plain && S("dark", form === "horse" ? oval(hx + 20.4, ny + 15.6, 1.4, 1.1) : oval(snoutX - 0.6, ny + sk * 0.16, 1.9, 1.5)),
      (form === "boar" || form === "brute") && S("light", smooth([[snoutX - 6, ny + sk * 0.6], [snoutX - 1, ny + sk * 0.2], [snoutX + 1, ny - 5], [snoutX - 4, ny + sk * 0.1]], 0.4)),
      (form === "wolf" || form === "cat" || form === "brute") && !plain && S("light", poly([[snoutX - 9, ny + sk * 0.5], [snoutX - 7.8, ny + sk * 0.95], [snoutX - 6.6, ny + sk * 0.5], [snoutX - 4, ny + sk * 0.5], [snoutX - 3, ny + sk * 0.9], [snoutX - 2, ny + sk * 0.5]])),
      !glow && S("light", oval(eye[0], eye[1], 1.6, 1.3), 0.4), !glow && S("dark", oval(eye[0] + 0.5, eye[1], 0.8, 1.1)),
      robot && S("accent", oval(eye[0], eye[1], 2.4)),
    ]),
    glow ? part("glow", 104, cy - b.chest * 0.2, 4, [S("glow", oval(eye[0], eye[1], 2, 1.4))]) : null,
  ]);
}

function spider(t: string, r: Rand, big: number, plain: boolean, glow: boolean): Drawing {
  const hide = colorIn(t) ?? "#3d3536";
  const legSet = (id: "leg_back" | "leg_front", x: number, dir: number) => part(id, x, 50, id === "leg_front" ? 4 : 1, [
    S("cloth", poly([[x - 3, 46], [x + dir * 26, 6], [x + dir * 31, 7], [x + dir * 52, 78], [x + dir * 50.4, 79], [x + dir * 27, 19], [x + 3, 53]])),
    S("cloth", poly([[x - 2, 47], [x + dir * 13, 12], [x + dir * 17.6, 13], [x + dir * 26, 78], [x + dir * 24.4, 79], [x + dir * 13, 26], [x + 3, 53]]), 0.12),
  ]);
  return drawing("beast", 150, 80, 1 * big, { cloth: hide, hair: sink(hide, 0.4), dark: "#17151a", light: "#cfc4b0", accent: "#c4492b", ...(glow ? { glow: glowFor(t) } : {}) }, [
    legSet("leg_back", 74, -1), legSet("leg_front", 84, 1),
    part("body", 70, 52, 2, [S("cloth", smooth([[64, 42], [54, 27], [38, 24], [24, 36], [27, 53], [44, 60], [62, 54]], 0.55)), !plain && S("hair", smooth([[38, 28], [50, 31], [51, 41], [41, 45], [32, 38]], 0.5)), S("accent", poly([[36, 32], [42, 36], [48, 32], [45, 39], [48, 46], [42, 42], [35, 46], [39, 38]])), S("cloth", smooth([[58, 38], [74, 32], [90, 38], [92, 52], [76, 58], [60, 54]], 0.5), 0.08)]),
    part("head", 88, 46, 3, [S("cloth", oval(97, 47, 10, 9), 0.1), S("dark", smooth([[101, 52], [109, 56], [107, 66], [103, 58]], 0.4)), S("dark", smooth([[95, 54], [101, 59], [98, 67], [94, 59]], 0.4), 0.2), S(glow ? "glow" : "accent", oval(102, 43.6, 2.2)), S(glow ? "glow" : "accent", oval(97, 41, 1.5)), S(glow ? "glow" : "accent", oval(105, 47.6, 1.4)), r.chance(0.4) && S("light", oval(102.6, 43, 0.8))]),
  ]);
}

function beetle(t: string, r: Rand, big: number, plain: boolean, glow: boolean): Drawing {
  const hide = colorIn(t) ?? "#3f4a44", horned = r.chance(0.6);
  const leg = (x: number, d: number, by: number): DrawingShape => S("dark", poly([[x - 3, 52], [x + d * 11, 45], [x + d * 17, 77], [x + d * 22, 79], [x + d * 15, 79], [x + d * 8, 51], [x + 3, 57]]), by);
  return drawing("beast", 140, 80, 0.95 * big, { cloth: hide, hair: sink(hide, 0.35), dark: "#191719", light: "#cfc4b0", accent: "#c4492b", ...(glow ? { glow: glowFor(t) } : {}) }, [
    part("leg_back", 52, 52, -1, [leg(36, -1, 0.12), leg(58, -1, 0.2)]),
    part("leg_front", 92, 52, 3, [leg(80, 1, 0.12), leg(98, 1, 0.2)]),
    part("body", 66, 58, 1, [
      S("hair", smooth([[12, 54], [50, 62], [92, 60], [104, 52], [88, 66], [48, 69], [20, 63]], 0.4)),
      S("cloth", smooth([[8, 56], [12, 36], [32, 19], [58, 14], [82, 22], [94, 40], [92, 57], [50, 62]], 0.5)),
      S("cloth", smooth([[90, 56], [84, 30], [94, 25], [108, 34], [112, 52], [102, 59]], 0.45), 0.12),
      S("hair", smooth([[86, 24], [92, 38], [93, 58], [90, 58], [89, 40], [82, 24]], 0.4)),
      !plain && S("hair", smooth([[14, 45], [40, 30], [84, 27], [84, 29.5], [42, 33], [15, 48]], 0.4)),
      !plain && S("light", smooth([[28, 27], [48, 19], [66, 20], [48, 23], [32, 31]], 0.45), -0.12),
    ]),
    part("head", 108, 48, 2, [
      S("cloth", smooth([[106, 40], [118, 39], [126, 47], [122, 57], [108, 58]], 0.45), -0.12),
      horned ? S("dark", smooth([[112, 42], [118, 28], [130, 16], [139, 13], [130, 24], [123, 36], [122, 44]], 0.4)) : S("dark", smooth([[114, 42], [122, 30], [134, 24], [125, 32], [117, 43]], 0.4)),
      S("dark", smooth([[122, 52], [134, 50], [138, 56], [131, 55], [122, 58]], 0.4)),
      S(glow ? "glow" : "accent", oval(117.5, 46.5, 2.2)),
    ]),
  ]);
}

function crab(t: string, r: Rand, big: number, plain: boolean): Drawing {
  const hide = colorIn(t) ?? "#96503c";
  void r;
  const legs = (id: "leg_back" | "leg_front", x: number, d: number) => part(id, x, 50, 0, [S("cloth", poly([[x - 3, 48], [x + d * 22, 42], [x + d * 31, 78], [x + d * 18, 50], [x + 3, 56]]), -0.2), S("cloth", poly([[x - 3, 50], [x + d * 13, 48], [x + d * 17, 78], [x + d * 7, 56]]), -0.05)]);
  const claw = (id: "arm_back" | "arm_front", x: number, d: number, z: number) => part(id, x, 44, z, [S("cloth", limb(x, 44, 4, x + d * 14, 26, 5)), S("cloth", smooth([[x + d * 6, 26], [x + d * 12, 10], [x + d * 24, 2], [x + d * 20, 14], [x + d * 30, 12], [x + d * 26, 26], [x + d * 14, 32]], 0.42), 0.1)]);
  return drawing("machine", 140, 80, 0.95 * big, { cloth: hide, dark: "#1c1716", light: "#dccdb4", hair: sink(hide, 0.4) }, [
    legs("leg_back", 48, -1), legs("leg_front", 92, 1), claw("arm_back", 44, -1, 1), claw("arm_front", 96, 1, 4),
    part("body", 70, 58, 2, [S("cloth", smooth([[32, 48], [46, 32], [70, 27], [94, 32], [108, 48], [98, 62], [70, 67], [42, 62]], 0.5)), !plain && S("cloth", smooth([[44, 44], [70, 36], [96, 44], [70, 47]], 0.5), 0.2), S("dark", limb(80, 32, 1.4, 82, 20, 1.4)), S("dark", limb(92, 34, 1.4, 96, 22, 1.4)), S("light", oval(82, 19, 3)), S("light", oval(96, 21, 3)), S("dark", oval(83, 19, 1.4)), S("dark", oval(97, 21, 1.4)), S("dark", poly([[72, 56], [94, 53], [92, 59], [76, 62]]))]),
  ]);
}

function fish(t: string, big: number, plain: boolean): Drawing {
  const hide = blend(colorIn(t) ?? "#64757c", "#64757c", 0.4);
  const shark = /shark|whale|dolphin/.test(t);
  return drawing("flyer", 130, 60, (shark ? 1.6 : 0.7) * big, { cloth: hide, light: "#cfcabb", dark: "#1b1c1e", hair: sink(hide, 0.35), accent: "#c4492b" }, [
    part("tail", 34, 32, -1, [S("hair", poly([[38, 28], [20, 24], [2, 8], [8, 32], [2, 54], [20, 40], [38, 37]]))]),
    part("body", 70, 32, 0, [S("hair", poly([[58, 16], [66, 0], [82, 14]])), S("cloth", smooth([[28, 32], [52, 16], [86, 13], [112, 22], [126, 33], [110, 43], [84, 49], [50, 46]], 0.5)), S("light", smooth([[44, 42], [84, 41], [118, 37], [106, 45], [84, 49], [52, 47]], 0.4), -0.05), !plain && S("dark", smooth([[101, 23], [97, 32], [101, 41], [99, 32]], 0.4)), S("dark", oval(110, 27, 2.6)), S("light", oval(110.8, 26.4, 1)), S("hair", poly([[80, 40], [70, 56], [90, 45]]))]),
  ]);
}
