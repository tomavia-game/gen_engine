import type { ArtFamily, Drawing, DrawingShape } from "@gen/spec";
import type { Rand } from "../rand";
import { box, burst, limb, oval, poly, smooth, type Pt } from "../shapes";
import { sink } from "../tint";
import { colorIn } from "../words";
import { S, drawing, part } from "./kit";
import { glowFor } from "./weapon";

export type MachineForm = "turret" | "drone" | "walker" | "saucer" | "nest" | "mine" | "golem";

export function machineForm(text: string): MachineForm | null {
  const t = text.toLowerCase();
  if (/drone|quadcopter|helicopter|hover ?bot/.test(t)) return "drone";
  if (/saucer|ufo/.test(t)) return "saucer";
  if (/turret|sentry gun|cannon|gun emplacement|camera|searchlight|ballista|totem/.test(t)) return "turret";
  if (/mine\b|bomb with|crawler bomb/.test(t)) return "mine";
  if (/nest|hive|generator|spawner|portal/.test(t)) return "nest";
  if (/golem|elemental|treant|statue|stone giant/.test(t)) return "golem";
  if (/mech|tank|walker bot|loader|forklift|excavator|robot dog|quadruped/.test(t)) return "walker";
  return null;
}

export function buildMachine(text: string, form: MachineForm, r: Rand, family: ArtFamily): Drawing {
  const t = text.toLowerCase();
  const plain = family === "minimal";
  const c = colorIn(t) ?? r.pick(["#59636a", "#6a6252", "#5c4f49"]);
  const big = /giant|huge|heavy|massive/.test(t) ? 1.35 : 1;
  const colors: Drawing["colors"] = { cloth: c, metal: "#80878b", dark: "#1b1c1f", light: "#d5cfc0", accent: "#c4492b", wood: "#6d4c33", glow: glowFor(t.includes("fire") ? t : t + " laser") };
  if (!/laser|cyber|plasma|electric|neon/.test(t)) colors.glow = /fire|flame|magma|lava/.test(t) ? "#ff9a3d" : "#ff5b42";
  switch (form) {
    case "turret":
      return drawing("machine", 110, 90, 1.35 * big, colors, [
        part("body", 46, 88, 0, [S("metal", poly([[20, 88], [30, 62], [62, 62], [74, 88]]), -0.25), S("dark", poly([[14, 84], [80, 84], [84, 89], [10, 89]]), 0.15), S("metal", box(38, 44, 16, 22, 2), -0.1), !plain && S("accent", poly([[27, 72], [32, 72], [28, 82], [23, 82]])), !plain && S("accent", poly([[60, 72], [65, 72], [70, 82], [64, 82]])), S("dark", oval(46, 76, 5)), S("metal", oval(46, 76, 2.4), 0.2)]),
        part("held", 46, 38, 4, [S("metal", box(60, 28, 40, 6, 1), -0.1), S("metal", box(60, 38, 40, 6, 1), -0.35), S("dark", box(94, 26, 9, 10, 1), 0.1), S("dark", box(94, 36, 9, 10, 1), 0.05), S("cloth", smooth([[22, 28], [40, 18], [64, 22], [68, 36], [62, 52], [34, 54], [20, 44]], 0.32), 0.05, 0.6), !plain && S("cloth", smooth([[26, 29], [42, 21], [60, 25], [58, 30], [30, 34]], 0.3), 0.2), S("dark", box(26, 38, 12, 3, 1)), !plain && S("dark", box(26, 43, 12, 3, 1))]),
        part("glow", 56, 33, 5, [S("glow", oval(57, 34, 3.4))]),
      ]);
    case "drone":
      return drawing("flyer", 120, 70, 0.95 * big, colors, [
        part("wing_back", 34, 24, -2, [S("light", oval(26, 17, 24, 2.4), -0.1), S("dark", box(24.6, 16, 3, 10, 1))]),
        part("wing_front", 86, 24, 2, [S("light", oval(94, 17, 24, 2.4), 0.05), S("dark", box(92.6, 16, 3, 10, 1))]),
        part("body", 60, 34, 0, [S("dark", poly([[24, 24], [96, 24], [84, 31], [36, 31]]), 0.18), S("cloth", smooth([[34, 30], [48, 22], [76, 22], [88, 32], [82, 46], [66, 52], [46, 50], [36, 42]], 0.36)), !plain && S("cloth", smooth([[42, 29], [52, 25], [74, 25], [80, 31], [48, 34]], 0.3), 0.22), S("dark", smooth([[66, 32], [84, 31], [84, 41], [70, 46], [62, 40]], 0.4)), S("metal", limb(44, 50, 1.2, 38, 64, 1.2)), S("metal", limb(70, 51, 1.2, 76, 64, 1.2)), S("metal", limb(32, 64, 1.1, 46, 64, 1.1)), S("metal", limb(68, 64, 1.1, 84, 64, 1.1))]),
        part("held", 62, 50, 1, [S("dark", box(56, 48, 28, 5, 1.4), 0.12)]),
        part("glow", 76, 38, 4, [S("glow", oval(76, 37, 3.6))]),
      ], "none");
    case "saucer":
      return drawing("flyer", 130, 70, 1.1 * big, colors, [
        part("body", 65, 40, 0, [S("light", smooth([[42, 32], [50, 14], [66, 9], [82, 14], [90, 32]], 0.5), 0.1), S("metal", smooth([[4, 40], [38, 27], [92, 27], [126, 40], [94, 52], [36, 52]], 0.44)), S("dark", poly([[36, 51], [94, 51], [84, 59], [46, 59]]), 0.1), S("cloth", smooth([[14, 39], [40, 31], [90, 31], [116, 39], [66, 43]], 0.4), 0.1)]),
        part("glow", 65, 45, 3, [S("glow", oval(38, 45, 2.6)), S("glow", oval(65, 47, 2.6)), S("glow", oval(92, 45, 2.6))]),
      ]);
    case "mine":
      return drawing("blob", 60, 60, 0.7 * big, colors, [
        part("body", 30, 58, 0, [S("dark", burst(30, 34, 20, 27, 10), 0.14), S("cloth", oval(30, 34, 20)), !plain && S("cloth", smooth([[16, 28], [26, 17], [38, 18], [28, 24]], 0.5), 0.25), S("dark", box(12, 32, 36, 4, 1))]),
        part("glow", 30, 34, 3, [S("glow", oval(30, 34, 4.6))]),
      ]);
    case "nest": {
      const flesh = /hive|nest|egg|organic|flesh/.test(t);
      return drawing("machine", 110, 100, 1.7 * big, { ...colors, cloth: flesh ? colorIn(t) ?? "#6b4740" : c }, [
        part("body", 55, 98, 0, flesh
          ? [S("cloth", smooth([[8, 98], [10, 66], [26, 34], [48, 12], [66, 16], [84, 40], [100, 70], [104, 98]], 0.5)), !plain && S("cloth", smooth([[22, 74], [34, 60], [44, 74], [38, 92], [24, 92]], 0.5), 0.2), !plain && S("cloth", smooth([[70, 44], [84, 52], [86, 70], [74, 66]], 0.5), -0.35), S("dark", smooth([[46, 40], [60, 36], [68, 52], [62, 74], [48, 76], [40, 58]], 0.5))]
          : [S("metal", poly([[8, 98], [16, 78], [94, 78], [102, 98]]), -0.25), S("cloth", smooth([[22, 80], [22, 30], [34, 18], [76, 18], [88, 30], [88, 80]], 0.2)), S("dark", box(36, 32, 38, 36, 4)), !plain && S("metal", box(28, 22, 54, 3, 1), 0.2), S("metal", limb(24, 60, 3, 12, 88, 3)), S("metal", limb(86, 60, 3, 98, 88, 3))]),
        part("glow", 55, 55, 3, [S("glow", oval(55, 53, flesh ? 7 : 12, flesh ? 12 : 12))]),
      ]);
    }
    case "golem": {
      const rock = colorIn(t) ?? "#6a675f";
      const lump = (x: number, y: number, rx: number, ry: number, n = 7): string => {
        const pts: Pt[] = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + r.between(0, 0.4), k = r.between(0.86, 1.08);
          pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
        }
        return poly(pts);
      };
      const leg = (id: "leg_back" | "leg_front", x: number, z: number) => part(id, x, 84, z, [S("cloth", lump(x, 90, 11, 14)), S("cloth", poly([[x - 9, 98], [x + 10, 98], [x + 15, 118], [x - 11, 118]]), -0.08)]);
      const arm = (id: "arm_back" | "arm_front", x: number, z: number) => part(id, x, 40, z, [S("cloth", lump(x, 44, 13, 14)), S("cloth", lump(x, 64, 10, 14), -0.05), S("cloth", lump(x + 1, 86, 14, 14), 0.06)]);
      return drawing("figure", 130, 120, 2.6 * big, { ...colors, cloth: rock, glow: glowFor(t) }, [
        arm("arm_back", 92, -5), leg("leg_back", 74, -3), leg("leg_front", 52, 1),
        part("body", 62, 86, 2, [S("cloth", smooth([[34, 40], [48, 24], [78, 22], [96, 36], [94, 62], [82, 88], [46, 90], [34, 66]], 0.24)), !plain && S("cloth", poly([[44, 34], [62, 28], [66, 42], [52, 52]]), 0.18), !plain && S("dark", poly([[74, 40], [70, 54], [78, 62], [72, 78], [74, 62], [66, 54]]))]),
        part("head", 78, 30, 3, [S("cloth", lump(84, 24, 13, 12), 0.08), S("dark", poly([[82, 22], [97, 21], [96, 27], [83, 28]]))]),
        arm("arm_front", 38, 6),
        part("glow", 80, 30, 4, [S("glow", oval(90, 24.4, 2.2)), S("glow", poly([[60, 48], [66, 42], [71, 50], [64, 60]]))]),
      ]);
    }
    case "walker":
      return drawing("machine", 140, 120, 2 * big, colors, [
        part("leg_back", 60, 68, -3, [S("metal", limb(60, 68, 8, 50, 92, 6), -0.2), S("metal", limb(50, 90, 6, 60, 110, 5), -0.1), S("dark", poly([[46, 110], [76, 110], [80, 118], [42, 118]]), 0.14)]),
        part("leg_front", 76, 70, 1, [S("metal", limb(76, 70, 9, 68, 94, 7)), S("metal", limb(68, 92, 7, 78, 110, 5.6), 0.06), S("dark", oval(68, 93, 5)), S("dark", poly([[62, 110], [94, 110], [98, 118], [58, 118]]), 0.2)]),
        part("body", 70, 72, 2, [S("cloth", smooth([[34, 34], [54, 18], [96, 20], [112, 38], [104, 62], [80, 74], [48, 70], [34, 56]], 0.28)), !plain && S("cloth", smooth([[42, 34], [58, 22], [92, 24], [98, 32], [60, 38]], 0.3), 0.2), S("dark", smooth([[84, 30], [108, 34], [106, 50], [88, 50]], 0.3)), S("accent", poly([[44, 52], [70, 54], [70, 60], [46, 58]])), !plain && S("metal", box(48, 10, 5, 12, 1), -0.2)]),
        part("held", 74, 56, 4, [S("metal", box(68, 50, 26, 13, 3), -0.1), S("metal", box(92, 52, 40, 4, 1), -0.3), S("metal", box(92, 58, 40, 4, 1), -0.4), S("dark", box(128, 50, 7, 14, 1))]),
        part("glow", 96, 40, 5, [S("glow", box(92, 38, 13, 4, 2))]),
      ]);
  }
}

export type VehicleForm = "car" | "fast_car" | "heavy" | "bike" | "mount" | "cart" | "boat" | "hover" | "plane";

const wheel = (x: number, y: number, r: number): DrawingShape[] => [S("dark", oval(x, y, r)), S("metal", oval(x, y, r * 0.56), -0.1), S("dark", box(x - r * 0.5, y - r * 0.1, r, r * 0.2)), S("dark", box(x - r * 0.1, y - r * 0.5, r * 0.2, r))];

export function buildVehicle(text: string, form: VehicleForm, r: Rand, wreck = false): Drawing {
  const t = text.toLowerCase();
  const police = /police|patrol|cruiser|squad/.test(t);
  const taxi = /taxi|cab\b/.test(t);
  let c = colorIn(t) ?? (taxi ? "#c39a35" : police ? "#2a2f38" : r.pick(["#6b2f2a", "#3a4f5e", "#5a5f55", "#7a7266", "#2f3336", "#8a6a3a"]));
  if (wreck) c = sink("#4a3f38", 0.2);
  const colors: Drawing["colors"] = { cloth: c, cloth2: sink(c, 0.4), metal: "#868d92", dark: "#17181b", light: "#cfd6d8", accent: wreck ? "#5a3a2a" : "#c4492b", wood: "#6b4a30", glow: "#ffe2a0", skin: "#6a7f8a" };
  const lamps = !wreck && part("glow", 100, 50, 5, [S("glow", form === "bike" ? oval(112, 34, 2.4) : form === "heavy" ? box(192, 54, 4, 6, 1) : box(186, 42, 6, 4, 1.4))]);
  switch (form) {
    case "bike":
      return drawing("machine", 130, 80, 1.15, colors, [
        part("wheel_back", 26, 60, -1, wheel(26, 60, 18)), part("wheel_front", 104, 60, -1, wheel(104, 60, 18)),
        part("body", 65, 70, 1, [S("metal", limb(26, 60, 2.4, 62, 58, 3)), S("metal", limb(104, 60, 2.2, 92, 24, 2.2)), S("metal", smooth([[48, 46], [74, 44], [80, 60], [66, 70], [48, 66]], 0.3), -0.15), S("cloth", smooth([[58, 44], [62, 30], [84, 26], [94, 32], [88, 44]], 0.44)), S("dark", smooth([[18, 36], [40, 34], [60, 36], [58, 44], [30, 45]], 0.42), 0.1), S("metal", limb(40, 66, 3, 8, 62, 3), 0.1), S("dark", limb(90, 24, 1.6, 80, 16, 1.6)), S("metal", smooth([[98, 28], [110, 27], [113, 36], [102, 38]], 0.4), 0.1)]),
        lamps,
      ]);
    case "heavy":
      return drawing("machine", 200, 110, 2.7, colors, [
        part("wheel_back", 44, 92, 2, wheel(44, 92, 16)), part("wheel_front", 160, 92, 2, wheel(160, 92, 16)),
        part("body", 100, 100, 1, [S("dark", box(8, 82, 186, 10, 2), 0.1), S(/ambulance|medic/.test(t) ? "light" : "cloth", box(6, 10, 128, 74, 3)), S("cloth2", box(6, 58, 128, 10)), S("cloth", smooth([[138, 84], [138, 26], [168, 24], [184, 48], [197, 54], [197, 84]], 0.14), 0.08), S("skin", poly([[148, 32], [167, 31], [178, 50], [148, 51]])), S("dark", box(139, 26, 1.8, 58)), S("cloth", box(12, 16, 116, 3), 0.25), S("cloth", box(48, 18, 1.6, 40), -0.3), S("cloth", box(90, 18, 1.6, 40), -0.3), S("metal", box(190, 76, 9, 8, 1)), S("accent", box(6, 74, 4, 7)), wreck && S("dark", smooth([[60, 10], [84, 8], [90, 30], [70, 40]], 0.3))]),
        lamps,
      ]);
    case "cart":
      return drawing("machine", 150, 90, 1.5, colors, [
        part("wheel_back", 44, 66, 3, [S("wood", oval(44, 66, 22), -0.2), S("dark", oval(44, 66, 17.6)), S("wood", box(42.6, 48, 3, 36)), S("wood", box(26, 64.6, 36, 3)), S("wood", oval(44, 66, 4.6), 0.1)]),
        part("wheel_front", 96, 66, 3, [S("wood", oval(96, 66, 22), -0.2), S("dark", oval(96, 66, 17.6)), S("wood", box(94.6, 48, 3, 36)), S("wood", box(78, 64.6, 36, 3)), S("wood", oval(96, 66, 4.6), 0.1)]),
        part("body", 70, 60, 1, [S("light", smooth([[24, 34], [40, 14], [72, 12], [104, 20], [112, 36]], 0.4), -0.2), S("wood", poly([[12, 34], [122, 34], [116, 58], [18, 58]])), S("wood", poly([[13, 41], [121, 41], [120.6, 43], [13.4, 43]]), -0.4), S("wood", poly([[15, 49], [119, 49], [118.6, 51], [15.4, 51]]), -0.4), S("wood", limb(118, 52, 2.4, 148, 60, 2))]),
      ]);
    case "boat":
      return drawing("machine", 190, 90, 1.8, colors, [
        part("body", 95, 70, 1, [S("light", poly([[50, 48], [58, 22], [104, 20], [118, 48]])), S("skin", poly([[62, 40], [66, 27], [98, 26], [106, 40]])), S("metal", limb(80, 21, 1.4, 80, 4, 1)), S("accent", poly([[81, 4], [96, 9], [81, 14]])), S("cloth", smooth([[4, 46], [150, 47], [188, 38], [172, 70], [150, 82], [26, 82], [10, 70]], 0.14)), S("light", poly([[5, 48], [184, 44], [182, 50], [6, 54]])), S("cloth2", poly([[14, 74], [168, 74], [150, 82], [26, 82]]))]),
        !wreck && part("glow", 120, 40, 4, [S("glow", oval(112, 44, 2.6))]),
      ]);
    case "hover":
      return drawing("machine", 160, 70, 1.05, { ...colors, glow: "#7fe6ff" }, [
        part("body", 80, 50, 1, [S("dark", smooth([[18, 44], [60, 50], [120, 48], [146, 40], [118, 58], [40, 60]], 0.4), 0.14), S("cloth", smooth([[6, 34], [34, 24], [64, 28], [90, 18], [118, 22], [156, 38], [120, 46], [34, 46]], 0.4)), S("dark", smooth([[40, 24], [64, 18], [84, 26], [64, 32]], 0.4)), S("light", smooth([[92, 20], [106, 10], [116, 21]], 0.3), -0.1), S("accent", poly([[8, 36], [44, 38], [44, 41], [12, 40]]))]),
        !wreck && part("glow", 80, 54, 0, [S("glow", box(34, 56, 26, 4, 2)), S("glow", box(98, 54, 22, 4, 2))]),
      ]);
    case "plane":
    case "fast_car":
    case "car":
    default: {
      const fast = form === "fast_car" || /sport|race|muscle|coupe/.test(t);
      const h = fast ? 60 : 68;
      const dy = fast ? 0 : 0;
      const roof: Pt[] = fast ? [[50, 34], [74, 15], [112, 14], [142, 34]] : [[42, 34], [58, 9], [118, 8], [146, 34]];
      return drawing("machine", 196, h, fast ? 1.25 : 1.5, colors, [
        part("wheel_back", 42, 50 + dy, 3, wheel(42, h - 16, 15)), part("wheel_front", 152, 50, 3, wheel(152, h - 16, 15)),
        part("body", 98, h - 8, 1, [
          S("cloth", smooth(roof, 0.16)), S("skin", poly(fast ? [[62, 33], [78, 19], [94, 18], [94, 33]] : [[54, 32], [65, 14], [88, 13], [88, 32]])), S("skin", poly(fast ? [[98, 33], [98, 18], [110, 18], [131, 33]] : [[93, 32], [93, 13], [114, 13], [134, 32]])),
          S("cloth", smooth(fast ? [[4, 40], [16, 31], [60, 32], [140, 32], [180, 38], [193, 46], [190, h - 10], [8, h - 10]] : [[4, 38], [12, 31], [60, 31], [146, 32], [184, 37], [193, 44], [191, h - 10], [6, h - 10]], 0.18)),
          S("cloth", poly([[8, 40], [188, 43], [189, 45.4], [7, 42.6]]), 0.24), S("cloth2", poly([[6, h - 17], [192, h - 17], [190, h - 9], [8, h - 9]])),
          S("cloth", box(91, 34, 1.4, h - 48), -0.45), S("dark", box(96, 38, 7, 1.8, 0.8)), S("accent", box(3, 38, 5, 6, 1)), S("metal", box(186, h - 20, 9, 5, 1)),
          police && S("light", poly([[60, 35], [124, 35], [124, h - 18], [60, h - 18]])), (police || taxi) && S("accent", box(82, 4, 22, 5, 1.4)),
          wreck && S("dark", smooth([[130, 30], [166, 30], [176, 48], [140, 52]], 0.3)),
        ]),
        lamps,
      ]);
    }
  }
}

export function buildVehicleTop(text: string, form: VehicleForm, r: Rand, wreck = false): Drawing {
  const side = buildVehicle(text, form, r, wreck);
  const colors = side.colors;
  const t = text.toLowerCase();
  if (form === "bike" || form === "hover") {
    const w = form === "hover" ? 1.5 : 1;
    return drawing("thing", 40, 100, 2.1, colors, [part("body", 20, 50, 0, [
      S("dark", box(20 - 3.4 * w, 4, 6.8 * w, 26, 3)), S("dark", box(20 - 3.6 * w, 70, 7.2 * w, 27, 3)), S("cloth", smooth([[20, 18], [20 + 7 * w, 32], [20 + 5 * w, 58], [20 + 6 * w, 78], [20, 88], [20 - 6 * w, 78], [20 - 5 * w, 58], [20 - 7 * w, 32]], 0.5)), S("dark", smooth([[20, 52], [26, 60], [24, 78], [16, 78], [14, 60]], 0.4), 0.14), S("metal", limb(6, 32, 1.6, 34, 32, 1.6)), S("cloth", box(17.6, 22, 4.8, 24, 2), 0.25),
    ])]);
  }
  if (form === "boat") {
    return drawing("thing", 70, 170, 4, colors, [part("body", 35, 85, 0, [
      S("cloth", smooth([[35, 4], [56, 36], [62, 80], [58, 160], [35, 166], [12, 160], [8, 80], [14, 36]], 0.5)), S("wood", smooth([[35, 18], [50, 42], [54, 84], [51, 154], [19, 154], [16, 84], [20, 42]], 0.4)), S("wood", box(17, 66, 36, 2), -0.4), S("wood", box(17, 130, 36, 2), -0.4), S("light", box(20, 74, 30, 46, 5)), S("skin", box(23, 78, 24, 12, 3)), S("light", box(23, 94, 24, 22, 3), -0.15),
    ])]);
  }
  if (form === "cart") {
    return drawing("thing", 70, 110, 2.6, colors, [part("body", 35, 60, 0, [S("dark", box(4, 34, 7, 24, 2)), S("dark", box(59, 34, 7, 24, 2)), S("dark", box(4, 76, 7, 24, 2)), S("dark", box(59, 76, 7, 24, 2)), S("wood", box(10, 28, 50, 78, 2)), S("wood", box(14, 32, 42, 70), -0.3), S("light", smooth([[16, 36], [54, 36], [54, 98], [16, 98]], 0.2), -0.2), S("wood", limb(24, 28, 2, 26, 2, 1.8)), S("wood", limb(46, 28, 2, 44, 2, 1.8))])]);
  }
  const heavy = form === "heavy", fast = form === "fast_car";
  const L = heavy ? 180 : 140, W = heavy ? 74 : 66;
  const x0 = 4, x1 = W - 4, cx = W / 2;
  const police = /police|patrol|cruiser|squad/.test(t), taxi = /taxi|cab\b/.test(t);
  const roof = heavy ? [58, L - 6] : fast ? [66, 108] : [54, 112];
  return drawing("thing", W, L, heavy ? 5.2 : 3.9, colors, [
    part("body", cx, L / 2, 0, [
      S("dark", box(x0 - 3, 20, 8, 24, 3)), S("dark", box(x1 - 5, 20, 8, 24, 3)), S("dark", box(x0 - 3, L - 42, 8, 24, 3)), S("dark", box(x1 - 5, L - 42, 8, 24, 3)),
      S("cloth", smooth(heavy ? [[cx, 4], [x1 - 6, 6], [x1, 20], [x1, 52], [x0, 52], [x0, 20], [x0 + 6, 6]] : [[cx, 3], [x1 - 8, 7], [x1, 24], [x1 - (fast ? 3 : 1), 70], [x1, L - 18], [x1 - 8, L - 5], [cx, L - 2], [x0 + 8, L - 5], [x0, L - 18], [x0 + (fast ? 3 : 1), 70], [x0, 24], [x0 + 8, 7]], 0.36)),
      heavy ? S("cloth", box(x0 - 1, 54, x1 - x0 + 2, L - 58, 2), 0.05) : S("dark", smooth([[x0 + 7, roof[0]! - 15], [cx, roof[0]! - 20], [x1 - 7, roof[0]! - 15], [x1 - 9, roof[1]! + 9], [cx, roof[1]! + 13], [x0 + 9, roof[1]! + 9]], 0.2), 0.05),
      S("skin", smooth(heavy ? [[x0 + 5, 26], [cx, 22], [x1 - 5, 26], [x1 - 8, 38], [x0 + 8, 38]] : [[x0 + 8, roof[0]! - 13], [cx, roof[0]! - 18], [x1 - 8, roof[0]! - 13], [x1 - 13, roof[0]! + 1], [x0 + 13, roof[0]! + 1]], 0.2)),
      !heavy && S("skin", poly([[x0 + 13, roof[1]! - 1], [x1 - 13, roof[1]! - 1], [x1 - 10, roof[1]! + 8], [x0 + 10, roof[1]! + 8]]), -0.2),
      !heavy && S("cloth", box(x0 + 12, roof[0]!, x1 - x0 - 24, roof[1]! - roof[0]!, 4), police ? -0.2 : 0.14),
      heavy && S("cloth", box(x0 + 4, 60, x1 - x0 - 8, 3), 0.25), heavy && S("cloth", box(x0 + 4, 116, x1 - x0 - 8, 2), -0.4), heavy && S("cloth2", box(cx - 6, 70, 12, 14, 2)),
      !heavy && S("cloth", poly([[cx - 1, 8], [cx + 1, 8], [cx + 1, roof[0]! - 20], [cx - 1, roof[0]! - 20]]), -0.3),
      fast && S("light", box(cx - 7, 5, 4.6, L - 10), -0.05), fast && S("light", box(cx + 2.4, 5, 4.6, L - 10), -0.05),
      police && S("light", box(x0 + 1.6, roof[0]! + 2, 9, 44, 2)), police && S("light", box(x1 - 10.6, roof[0]! + 2, 9, 44, 2)), (police || taxi) && S("accent", box(x0 + 14, roof[0]! + 17, x1 - x0 - 28, 8, 2)),
      S("accent", box(x0 + 4, L - 7, 11, 3.6, 1.4)), S("accent", box(x1 - 15, L - 7, 11, 3.6, 1.4)),
      wreck && S("dark", smooth([[x0 + 8, 14], [x1 - 10, 20], [x1 - 14, 48], [x0 + 16, 40]], 0.4)),
    ]),
    wreck ? null : part("glow", cx, 8, 4, [S("glow", box(x0 + 5, 6, 10, 4, 2)), S("glow", box(x1 - 15, 6, 10, 4, 2))]),
  ]);
}
