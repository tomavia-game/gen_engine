import type { ArtFamily, Drawing } from "@gen/spec";
import type { Rand } from "../rand";
import { limb, oval, poly, smooth } from "../shapes";
import { sink } from "../tint";
import { colorIn } from "../words";
import { S, drawing, part } from "./kit";
import { glowFor } from "./weapon";

export type FlyerForm = "bat" | "bird" | "insect" | "ghost" | "eye" | "dragon";

export function flyerForm(text: string): FlyerForm | null {
  const t = text.toLowerCase();
  if (/\bbat\b|bats\b|vampire bat/.test(t)) return "bat";
  if (/dragon|wyvern|drake|gargoyle|harpy/.test(t)) return "dragon";
  if (/ghost|spirit|wisp|spectre|specter|phantom|wraith|soul/.test(t)) return "ghost";
  if (/\beye\b|eyeball|watcher|beholder|orb\b/.test(t)) return "eye";
  if (/wasp|\bbees?\b|hornet|\bfly\b|moth|mosquito|butterfly|locust|insect|dragonfly/.test(t)) return "insect";
  if (/bird|\bcrows?\b|\bravens?\b|eagle|\bhawk|\bowl|\bgulls?\b|vulture|parrot|pigeon|falcon|phoenix/.test(t)) return "bird";
  return null;
}

export function buildFlyer(text: string, form: FlyerForm, r: Rand, family: ArtFamily): Drawing {
  const t = text.toLowerCase();
  const plain = family === "minimal";
  const big = /giant|huge|great|massive/.test(t) ? 1.4 : 1;
  const base = colorIn(t);
  const G = glowFor(t);
  const lights = { dark: "#1a181c", light: "#dad2c0", accent: "#c4492b" };
  if (form === "ghost") {
    const c = base ?? "#a9bcc0";
    return drawing("flyer", 80, 100, 1.45 * big, { ...lights, cloth: c, cloth2: sink(c, 0.35), glow: /fire|ember/.test(t) ? "#ff9a4a" : "#c9f0ff" }, [
      part("extra", 40, 44, -2, [S("cloth", poly([[22, 40], [58, 40], [62, 70], [57, 86], [52, 76], [45, 98], [38, 80], [30, 92], [27, 76], [18, 80], [20, 62]]), -0.2)]),
      part("body", 40, 60, 0, [S("cloth", smooth([[40, 6], [55, 12], [61, 30], [62, 54], [52, 66], [28, 66], [18, 52], [20, 28], [27, 11]], 0.5)), S("cloth2", smooth([[46, 16], [57, 22], [58, 36], [50, 44], [40, 38], [38, 24]], 0.5), -0.5)]),
      part("arm_front", 34, 44, 3, [S("cloth", smooth([[30, 40], [38, 40], [44, 56], [54, 62], [50, 68], [38, 64], [29, 54]], 0.45), 0.1)]),
      part("glow", 48, 28, 4, [S("glow", oval(46, 28, 2.6, 2)), S("glow", oval(54, 28, 2.2, 1.8))]),
    ]);
  }
  if (form === "eye") {
    const c = base ?? "#6b4a55";
    return drawing("flyer", 90, 90, 1.1 * big, { ...lights, cloth: c, glow: G }, [
      part("tail", 40, 62, -2, [S("cloth", smooth([[30, 62], [27, 78], [20, 88], [34, 80], [38, 66]], 0.5), -0.25), S("cloth", smooth([[44, 66], [44, 80], [40, 90], [52, 80], [52, 66]], 0.5), -0.25)]),
      part("body", 45, 45, 0, [S("cloth", oval(45, 42, 28, 27)), S("light", smooth([[42, 26], [58, 24], [70, 38], [68, 52], [54, 58], [42, 50]], 0.5)), S("accent", oval(58, 41, 9.5, 11)), S("dark", oval(60.6, 41, 4, 8)), !plain && S("cloth", poly([[36, 20], [28, 8], [44, 16]]), -0.1), !plain && S("cloth", poly([[56, 16], [60, 4], [66, 20]]), -0.1)]),
      part("glow", 60, 41, 3, [S("glow", oval(63, 37, 1.6))]),
    ]);
  }
  if (form === "insect") {
    const c = base ?? "#8a6d34";
    return drawing("flyer", 100, 80, 0.95 * big, { ...lights, cloth: c, metal: "#b9c6c4", hair: "#29231f" }, [
      part("wing_back", 52, 34, -4, [S("metal", smooth([[52, 34], [38, 8], [20, 2], [24, 20], [44, 36]], 0.5), -0.1)]),
      part("tail", 42, 42, -1, [S("cloth", smooth([[46, 32], [28, 36], [14, 50], [6, 64], [22, 62], [40, 52]], 0.5)), S("hair", poly([[34, 35], [38, 34], [42, 51], [37, 54]])), S("hair", poly([[22, 42], [26, 40], [32, 57], [26, 60]]))]),
      part("leg_front", 58, 48, 0, [S("hair", poly([[54, 46], [58, 46], [66, 62], [60, 74], [62, 62]]))]),
      part("leg_back", 50, 48, 0, [S("hair", poly([[47, 46], [51, 46], [54, 62], [46, 74], [50, 62]]))]),
      part("body", 54, 42, 1, [S("hair", oval(54, 39, 13, 11))]),
      part("head", 66, 38, 2, [S("cloth", oval(73, 40, 9, 8.6)), S("accent", smooth([[72, 32], [80, 34], [81, 42], [74, 43]], 0.5)), S("dark", poly([[78, 46], [84, 52], [78, 50]])), S("hair", limb(74, 33, 0.8, 84, 20, 0.6))]),
      part("wing_front", 56, 32, 4, [S("metal", smooth([[56, 34], [50, 6], [34, -2], [34, 16], [48, 36]], 0.5), 0.2)]),
    ]);
  }
  if (form === "bat" || form === "dragon") {
    const c = base ?? (form === "bat" ? "#4a3c42" : "#5a4438");
    const drag = form === "dragon";
    const wing = (id: "wing_back" | "wing_front", x: number, d: number, sh: number) => part(id, x, 46, id === "wing_back" ? -4 : 5, [
      S("cloth", poly([[x, 42], [x + d * 24, 18], [x + d * 52, 22], [x + d * 58, 46], [x + d * 45, 41], [x + d * 38, 56], [x + d * 27, 46], [x + d * 17, 60], [x + d * 8, 50], [x, 54]]), sh),
      !plain && S("cloth", poly([[x, 42], [x + d * 24, 18], [x + d * 25, 20], [x + d * 27, 46], [x + d * 22.6, 23], [x + 1, 46]]), sh + 0.3),
      !plain && S("cloth", poly([[x + d * 24, 18], [x + d * 52, 22], [x + d * 40, 23.6], [x + d * 38, 56], [x + d * 35, 24]]), sh + 0.3),
    ]);
    return drawing("flyer", 150, 90, (drag ? 1.6 : 1.05) * big, { ...lights, cloth: c, hair: sink(c, 0.4), glow: G }, [
      wing("wing_back", 78, 1, -0.3),
      drag ? part("tail", 58, 54, -2, [S("cloth", smooth([[62, 46], [40, 54], [22, 72], [6, 74], [24, 80], [46, 66], [64, 60]], 0.5), -0.1)]) : null,
      part("body", 74, 52, 0, [S("cloth", smooth([[62, 38], [76, 34], [88, 42], [88, 58], [76, 72], [64, 64], [58, 50]], 0.5)), S("hair", smooth([[74, 42], [86, 46], [84, 58], [76, 66], [70, 56]], 0.5), 0.1), S("dark", poly([[70, 68], [72, 78], [75, 69], [79, 78], [80, 67]]))]),
      part("head", 82, 40, 3, [S("cloth", smooth(drag ? [[76, 34], [86, 22], [98, 20], [116, 30], [114, 36], [98, 38], [86, 46]] : [[76, 32], [84, 22], [96, 24], [101, 32], [94, 41], [82, 42]], 0.5), 0.1), S("cloth", poly(drag ? [[88, 24], [78, 10], [96, 20]] : [[80, 27], [76, 8], [89, 23]])), S("cloth", poly(drag ? [[94, 22], [90, 8], [101, 21]] : [[90, 24], [94, 7], [98, 27]]), -0.15), S("light", poly(drag ? [[102, 36], [104, 41], [106, 36], [109, 36], [110, 40], [112, 35]] : [[90, 37], [91.6, 43], [93, 37], [95, 37], [96, 42], [98, 36]])), S("accent", oval(drag ? 99 : 93, drag ? 27 : 31, 2, 1.6))]),
      wing("wing_front", 70, -1, 0.04),
    ]);
  }
  const c = base ?? r.pick(["#33333a", "#5b4a3a", "#6b6a66"]);
  return drawing("flyer", 130, 80, 1 * big, { ...lights, cloth: c, hair: sink(c, 0.4), metal: "#c09a4a" }, [
    part("wing_back", 68, 38, -4, [S("cloth", poly([[66, 34], [56, 12], [38, 0], [40, 10], [30, 6], [36, 18], [28, 17], [38, 30], [56, 44]]), -0.3)]),
    part("tail", 46, 46, -1, [S("hair", poly([[54, 40], [24, 50], [8, 62], [20, 60], [16, 68], [28, 62], [28, 70], [54, 54]]))]),
    part("leg_front", 62, 58, -1, [S("metal", poly([[60, 56], [63, 56], [63, 66], [70, 70], [62, 69], [57, 72], [60, 66]]))]),
    part("body", 64, 48, 0, [S("cloth", smooth([[42, 46], [58, 34], [80, 32], [92, 40], [86, 54], [68, 62], [50, 58]], 0.5)), !plain && S("cloth", smooth([[62, 54], [82, 50], [88, 44], [84, 56], [68, 62]], 0.5), 0.22)]),
    part("head", 86, 38, 3, [S("cloth", oval(95, 33, 9.6, 8.8), 0.06), S("metal", poly([[102, 28], [118, 36], [115, 41], [102, 37]])), S("light", oval(97.6, 31, 2)), S("dark", oval(98.2, 31, 1.1))]),
    part("wing_front", 70, 40, 5, [S("cloth", poly([[74, 36], [62, 10], [40, -4], [44, 8], [30, 2], [38, 16], [26, 14], [36, 27], [30, 29], [54, 48], [68, 50]]), 0.05), !plain && S("hair", poly([[62, 10], [40, -4], [44, 8], [30, 2], [38, 16], [26, 14], [36, 27], [50, 24]]), 0.1)]),
  ]);
}
