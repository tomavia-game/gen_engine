import type { ArtFamily, Drawing } from "@gen/spec";
import type { Rand } from "../rand";
import { box, oval, poly, smooth } from "../shapes";
import { sink } from "../tint";
import { colorIn } from "../words";
import { S, drawing, part } from "./kit";
import { glowFor } from "./weapon";

export type BlobForm = "slime" | "worm" | "mushroom" | "flame" | "plant" | "cube" | "crystal" | "swarm";

export function blobForm(text: string): BlobForm | null {
  const t = text.toLowerCase();
  if (/worm|snake|serpent|slug|leech|eel|tentacle|larva|maggot/.test(t)) return "worm";
  if (/mushroom|fung|shroom|spore/.test(t)) return "mushroom";
  if (/fire elemental|flame spirit|living fire|\bflame\b|fireball|will.?o/.test(t)) return "flame";
  if (/plant|vine|thorn|flower|flytrap|root|weed/.test(t)) return "plant";
  if (/crystal|shard|gem\b/.test(t)) return "crystal";
  if (/cube|block|square|geometric|shape|triangle/.test(t)) return "cube";
  if (/slime|ooze|blob|jelly|goo\b|sludge|tar\b|amoeba/.test(t)) return "slime";
  if (/swarm|flock|scarab|locusts/.test(t)) return "swarm";
  return null;
}

export function buildBlob(text: string, form: BlobForm, r: Rand, family: ArtFamily): Drawing {
  const t = text.toLowerCase();
  const plain = family === "minimal";
  const big = /giant|huge|great|massive|king|queen/.test(t) ? 1.5 : /small|tiny|mini/.test(t) ? 0.7 : 1;
  const c0 = colorIn(t);
  const G = glowFor(t);
  const base = { dark: "#17161a", light: "#e2dac8", accent: "#c4492b" };
  switch (form) {
    case "worm": {
      const c = c0 ?? "#6d5148";
      return drawing("blob", 120, 80, 1.05 * big, { ...base, cloth: c, hair: sink(c, 0.35) }, [
        part("body", 50, 78, 0, [S("cloth", smooth([[4, 78], [10, 66], [30, 64], [42, 70], [52, 58], [54, 36], [66, 16], [86, 10], [102, 18], [106, 32], [94, 40], [82, 36], [78, 50], [74, 72], [58, 79]], 0.5)), ...(!plain ? [S("hair", poly([[56, 42], [79, 46], [78, 50], [54.6, 48]])), S("hair", poly([[52, 58], [76.4, 60], [75.4, 65], [48, 64]])), S("hair", poly([[28, 64], [33, 65], [34, 78], [29, 78]])), S("hair", poly([[14, 65.6], [19, 65], [20, 78], [14, 78]]))] : [])]),
        part("head", 80, 40, 3, [S("dark", smooth([[90, 18], [104, 20], [105, 33], [92, 35]], 0.5)), S("light", poly([[92, 19], [95, 25], [98, 19]])), S("light", poly([[99, 20], [100, 26], [104, 22]])), S("light", poly([[93, 35], [96, 29], [99, 34]])), S("accent", oval(82, 17, 2.4))]),
      ]);
    }
    case "mushroom": {
      const c = c0 ?? "#8a4236";
      return drawing("blob", 80, 80, 1.1 * big, { ...base, cloth: c, skin: "#b9a88c" }, [
        part("body", 40, 78, 0, [S("skin", smooth([[26, 40], [54, 40], [58, 66], [62, 78], [18, 78], [23, 64]], 0.4)), S("cloth", smooth([[2, 44], [10, 20], [38, 4], [66, 16], [78, 42], [58, 49], [40, 46], [20, 50]], 0.46)), !plain && S("light", oval(26, 24, 6, 4.6)), !plain && S("light", oval(52, 18, 5, 4)), !plain && S("light", oval(62, 34, 4, 3)), S("dark", oval(38, 58, 2.4, 3.6)), S("dark", oval(51, 58, 2.4, 3.6)), S("dark", poly([[38, 67], [52, 66], [46, 71]]))]),
      ]);
    }
    case "flame":
      return drawing("blob", 80, 100, 1.4 * big, { ...base, cloth: c0 ?? "#c2502a", glow: G }, [
        part("body", 40, 98, 0, [S("cloth", smooth([[40, 98], [16, 90], [8, 66], [20, 44], [18, 26], [30, 36], [38, 4], [52, 28], [60, 18], [62, 42], [73, 62], [64, 90]], 0.5))]),
        part("glow", 40, 90, 2, [S("glow", smooth([[40, 94], [24, 84], [22, 66], [32, 54], [38, 36], [48, 54], [58, 64], [56, 84]], 0.5))]),
        part("head", 44, 70, 4, [S("dark", poly([[32, 64], [40, 69], [33, 72]])), S("dark", poly([[56, 63], [48, 69], [55, 72]]))]),
      ]);
    case "plant": {
      const c = c0 ?? "#4d6340";
      return drawing("blob", 100, 100, 1.5 * big, { ...base, cloth: c, accent: "#a83a34" }, [
        part("body", 46, 98, 0, [S("cloth", smooth([[40, 98], [36, 70], [30, 50], [44, 34], [50, 40], [42, 52], [48, 70], [54, 98]], 0.5)), S("cloth", smooth([[42, 96], [18, 84], [2, 88], [14, 76], [34, 82]], 0.5), -0.2), S("cloth", smooth([[48, 96], [72, 82], [94, 88], [80, 74], [56, 80]], 0.5), -0.1)]),
        part("head", 46, 40, 3, [S("accent", smooth([[34, 34], [40, 12], [66, 2], [94, 14], [70, 26], [54, 34]], 0.46)), S("accent", smooth([[36, 34], [54, 36], [76, 34], [92, 40], [70, 54], [46, 50]], 0.46), -0.2), S("light", poly([[54, 33], [57, 40], [60, 32], [66, 30], [69, 37], [72, 28], [79, 24], [81, 31], [84, 21]])), S("dark", oval(54, 18, 3)), !plain && S("light", oval(66, 11, 2.6))]),
      ]);
    }
    case "crystal":
    case "cube": {
      const c = c0 ?? (form === "crystal" ? "#5d6f94" : "#4d6a86");
      return drawing("blob", 70, 80, 1.15 * big, { ...base, cloth: c, glow: G }, [
        part("body", 35, 78, 0, form === "crystal"
          ? [S("cloth", poly([[8, 78], [2, 56], [12, 38], [20, 50], [34, 4], [48, 30], [56, 24], [68, 58], [60, 78]])), S("cloth", poly([[34, 4], [48, 30], [44, 78], [30, 78]]), 0.24), S("cloth", poly([[56, 24], [68, 58], [60, 78], [52, 78]]), -0.24)]
          : [S("cloth", box(6, 18, 58, 60, plain ? 4 : 6)), S("cloth", poly([[6, 24], [64, 24], [56, 32], [14, 32]]), 0.2)]),
        part("glow", 40, 50, 3, [S("glow", oval(34, 52, 3.4, 4.4)), S("glow", oval(49, 52, 3.4, 4.4))]),
      ]);
    }
    case "swarm": {
      const c = c0 ?? "#3b3836";
      const bug = (x: number, y: number, k: number) => [S("light", oval(x - 4 * k, y - 5 * k, 5 * k, 2.6 * k), -0.2), S("cloth", oval(x, y, 6 * k, 3.8 * k)), S("accent", oval(x + 4 * k, y - 1, 1.3 * k))];
      return drawing("flyer", 80, 60, 0.75 * big, { ...base, cloth: c }, [part("body", 40, 30, 0, [...bug(24, 20, 1), ...bug(52, 16, 0.9), ...bug(38, 34, 1.15), ...bug(62, 40, 0.95), ...bug(20, 46, 0.85)])]);
    }
    case "slime": {
      const c = c0 ?? r.pick(["#4f6d4a", "#5a4a63", "#4a6470"]);
      const drip = r.chance(0.5);
      return drawing("blob", 90, 70, 0.95 * big, { ...base, cloth: c, hair: sink(c, 0.4), glow: G }, [
        part("body", 45, 68, 0, [S("cloth", smooth([[4, 68], [6, 48], [18, 26], [38, 10], [60, 14], [78, 34], [86, 56], [86, 68]], 0.5)), S("hair", smooth([[44, 34], [70, 32], [76, 46], [62, 54], [46, 48]], 0.5)), !plain && S("cloth", smooth([[18, 34], [32, 19], [44, 16], [34, 28], [24, 42]], 0.5), 0.34), drip && S("cloth", smooth([[2, 68], [-2, 62], [8, 58], [14, 68]], 0.4), -0.1), !plain && S("light", oval(26, 54, 3), -0.1), !plain && S("light", oval(34, 60, 2), -0.1)]),
        part("head", 60, 40, 3, [S("light", oval(55, 41, 3.4, 4)), S("light", oval(68, 40, 3.2, 3.8)), S("dark", oval(56, 41, 1.6, 2.6)), S("dark", oval(69, 40, 1.6, 2.6))]),
      ]);
    }
  }
}
