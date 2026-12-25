import type { Drawing, DrawingHold, DrawingShape } from "@gen/spec";
import type { Rand } from "../rand";
import { box, burst, limb, oval, poly, smooth } from "../shapes";
import { colorIn } from "../words";
import { S, drawing, part } from "./kit";

export type WeaponForm =
  | "pistol" | "revolver" | "smg" | "rifle" | "sniper" | "shotgun" | "launcher" | "flamer" | "crossbow" | "bow" | "beam"
  | "knife" | "sword" | "greatsword" | "katana" | "machete" | "axe" | "hammer" | "mace" | "bat" | "baton" | "crowbar" | "wrench" | "pipe" | "chainsaw" | "pickaxe" | "shovel" | "whip" | "gloves"
  | "spear" | "scythe" | "staff" | "wand" | "grenade" | "bottle" | "star" | "lantern" | "torch" | "flashlight" | "briefcase" | "camera" | "book" | "shield" | "rod";

const FORMS: readonly (readonly [RegExp, WeaponForm])[] = [
  [/chain ?saw/, "chainsaw"], [/flame ?thrower|flamer/, "flamer"], [/rocket|launcher|bazooka|rpg|cannon|mortar/, "launcher"], [/sniper|marksman|scoped|railgun|long rifle/, "sniper"], [/shotgun|scattergun|blunderbuss|boomstick/, "shotgun"],
  [/smg|submachine|machine pistol|uzi|tommy/, "smg"], [/crossbow/, "crossbow"], [/revolver|six.?shooter|magnum/, "revolver"], [/laser|beam|plasma|blaster|ray ?gun|pulse|ion|arc gun/, "beam"], [/rifle|carbine|assault|machine gun|minigun|musket/, "rifle"], [/pistol|handgun|sidearm|\bgun\b|derringer/, "pistol"],
  [/\bbow\b|longbow|shortbow/, "bow"], [/grenade|molotov|bomb|dynamite|charge/, "grenade"], [/bottle|flask|vial/, "bottle"], [/shuriken|star|throwing/, "star"], [/gauntlet|glove|fist|knuckle|claw|punch/, "gloves"],
  [/great ?sword|claymore|two.?hand|zweihander/, "greatsword"], [/katana|nodachi|sabre|saber/, "katana"], [/machete|cleaver/, "machete"], [/scythe|sickle/, "scythe"], [/spear|halberd|pike|trident|lance|harpoon|javelin/, "spear"], [/pick ?axe|\bpick\b/, "pickaxe"], [/\baxe\b|hatchet|tomahawk/, "axe"],
  [/sledge|hammer|maul|mallet/, "hammer"], [/mace|morning ?star|flail/, "mace"], [/crow ?bar|\bhook\b|pry/, "crowbar"], [/baton|truncheon|nightstick/, "baton"], [/\bbat\b|club|cudgel|plank/, "bat"], [/wrench|spanner/, "wrench"], [/pipe|rebar|\brod\b/, "pipe"], [/shovel|spade/, "shovel"], [/whip|chain|lash/, "whip"],
  [/wand|sceptre|scepter/, "wand"], [/staff|cane|rod|stave/, "staff"], [/shield/, "shield"], [/lantern|lamp/, "lantern"], [/flashlight/, "flashlight"], [/torch/, "torch"], [/briefcase|suitcase|case\b/, "briefcase"], [/camera/, "camera"], [/book|tome|grimoire|ledger|clipboard|spell/, "book"],
  [/knife|dagger|shiv|dirk|stiletto|scalpel|razor/, "knife"], [/sword|blade|rapier|cutlass|scimitar/, "sword"],
];

export function weaponForm(text: string, archetype?: string): WeaponForm {
  const t = text.toLowerCase();
  for (const [re, f] of FORMS) if (re.test(t)) return f;
  const a = archetype ?? "";
  if (/beam|laser/.test(a)) return "beam";
  if (/spread|shotgun/.test(a)) return "shotgun";
  if (/lob|bomb|thrown/.test(a)) return "grenade";
  if (/bow|arrow/.test(a)) return "bow";
  if (/spell|magic|aura|summon/.test(a)) return "staff";
  if (/shot|gun|auto|burst|project|ranged|hitscan/.test(a)) return "pistol";
  if (/heavy|slam/.test(a)) return "hammer";
  if (/thrust|spear/.test(a)) return "spear";
  return "sword";
}

export const HOLD_OF: Record<WeaponForm, DrawingHold> = {
  pistol: "gun", revolver: "gun", smg: "gun", rifle: "long", sniper: "long", shotgun: "long", launcher: "long", flamer: "long", crossbow: "long", bow: "gun", beam: "long",
  knife: "blade", sword: "blade", greatsword: "heavy", katana: "blade", machete: "blade", axe: "heavy", hammer: "heavy", mace: "blade", bat: "blade", baton: "blade", crowbar: "blade", wrench: "blade", pipe: "blade", chainsaw: "long", pickaxe: "heavy", shovel: "heavy", whip: "blade", gloves: "none",
  spear: "pole", scythe: "heavy", staff: "pole", wand: "blade", grenade: "lift", bottle: "lift", star: "lift", lantern: "lift", torch: "lift", flashlight: "gun", briefcase: "lift", camera: "lift", book: "lift", shield: "lift", rod: "pole",
};

const X = 40, Y = 40;

export function weaponShapes(form: WeaponForm, r: Rand): DrawingShape[] {
  const p = (pts: [number, number][]) => poly(pts.map(([x, y]) => [X + x, Y + y] as const));
  const c = (pts: [number, number][], k = 0.4) => smooth(pts.map(([x, y]) => [X + x, Y + y] as const), k);
  const b = (x: number, y: number, w: number, h: number, q = 0) => box(X + x, Y + y, w, h, q);
  const o = (x: number, y: number, rx: number, ry = rx) => oval(X + x, Y + y, rx, ry);
  const l = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, m = 1) => limb(X + x0, Y + y0, r0, X + x1, Y + y1, r1, m);
  switch (form) {
    case "pistol":
      return [S("dark", p([[-2.6, -1], [2.8, -1], [1.4, 7.4], [-4.2, 7.4]]), 0.1), S("metal", p([[-4.6, -5.6], [15, -5.6], [15, -1], [3.6, -1], [2, 1.6], [-3.4, 1.6]]), -0.3), S("metal", p([[-4.6, -5.6], [15, -5.6], [15, -3.6], [-4.6, -3.6]]), 0.1), S("dark", p([[3.6, -1], [7.4, -1], [6.8, 2.6], [2.4, 2.6], [2.8, 1.4], [5.6, 1.4], [6, 0.2], [3.2, 0.2]]))];
    case "revolver":
      return [S("wood", c([[-2.4, -1], [2.4, -1.4], [1, 4], [-1.8, 8.6], [-5.6, 7.4], [-3.8, 3]], 0.4)), S("metal", p([[-3.6, -5], [18, -5], [18, -2], [4, -1], [2, 1], [-3, 1]]), -0.14), S("metal", b(1.2, -6, 6.4, 5.8, 1.4), 0.14), S("dark", b(1.4, -3.6, 6, 0.9)), S("metal", p([[16, -6.4], [17.6, -6.4], [17.6, -5], [16, -5]]))];
    case "smg":
      return [S("dark", p([[-2.2, 0], [2.4, 0], [1.4, 8], [-3.4, 8]])), S("dark", p([[8, -1], [12, -1], [11, 12], [7.4, 11.4]]), 0.16), S("metal", p([[-6, -6], [17, -6], [17, 0], [-6, 0]]), -0.34), S("metal", b(17, -4.8, 6, 2.2), -0.1), S("metal", p([[-6, -5.6], [-14, -4], [-14, 3], [-12.4, 3], [-12.4, -2.6], [-6, -3.8]]), -0.3)];
    case "rifle":
      return [S("dark", p([[-2, 0], [2.6, 0], [1.2, 8], [-3.6, 7.6]])), S("dark", c([[7, 0], [12, 0], [13.4, 11.6], [9.4, 12]], 0.2), 0.14), S("dark", p([[-6, -5.4], [-22, -4], [-23, 4.6], [-19, 4.8], [-6, 0.4]]), 0.12), S("metal", p([[-6, -6.4], [19, -6.4], [19, 0], [-6, 0]]), -0.3), S("dark", p([[19, -5.6], [32, -5], [32, -0.8], [19, 0]]), 0.2), S("metal", b(32, -4.2, 12, 2), -0.2), S("dark", p([[0, -9.4], [9, -9.4], [10, -6.4], [-1, -6.4]]), 0.14)];
    case "sniper":
      return [S("wood", p([[-2, -0.4], [3, 0], [1, 7.4], [-3.8, 7]]), -0.2), S("wood", p([[-5, -4.6], [-21, -4], [-23, 5], [-18, 5.4], [-6, 1]])), S("wood", p([[-6, -4.4], [26, -4.4], [25, 0.2], [-6, 0.8]]), 0.06), S("metal", b(0, -5.8, 54, 2.1), -0.24), S("dark", b(-3, -11.6, 18, 4.2, 1.6), 0.1), S("dark", p([[1, -7.6], [3, -7.6], [3, -5], [1, -5]])), S("dark", p([[9, -7.6], [11, -7.6], [11, -5], [9, -5]])), S("light", o(15, -9.5, 0.9, 1.8), 0.2), S("metal", b(52, -7, 4.6, 4.4), -0.3)];
    case "shotgun":
      return [S("wood", c([[-2, -3], [3, -2.6], [1, 1.6], [-6, 4], [-20, 7.4], [-21.4, 0], [-8, -4.4]], 0.24)), S("metal", b(-3, -6, 13, 5.6, 1), -0.24), S("metal", b(9, -6, 32, 2.5), -0.1), S("metal", b(9, -3.2, 30, 2.4), -0.36), S("wood", b(17, -4, 13, 4.8, 1.4), 0.1)];
    case "launcher":
      return [S("dark", p([[-2, 0], [2.6, 0], [1.4, 8], [-3.4, 8]])), S("cloth", b(-22, -9, 56, 9, 1.4), 0.1), S("dark", p([[34, -10.6], [41, -12], [41, 2.6], [34, 1.2]]), 0.14), S("dark", p([[-22, -9.6], [-28, -11], [-28, 1.4], [-22, 0.4]]), 0.1), S("accent", b(22, -9, 3.6, 9)), S("dark", b(4, -13, 7, 4, 0.8), 0.1)];
    case "flamer":
      return [S("dark", p([[-2, 0], [2.6, 0], [1.4, 8], [-3.4, 8]])), S("accent", b(-20, -8, 17, 9, 4), -0.1), S("metal", b(-4, -6, 30, 5, 1), -0.2), S("metal", p([[26, -7.4], [35, -6], [35, -1.4], [26, 0]]), -0.4), S("metal", l(4, 2, 1.1, 24, 1.4, 1.1), -0.3), S("glow", o(37, -3.6, 2, 1.4))];
    case "beam":
      return [S("dark", p([[-2, 0], [2.6, 0], [1.4, 8], [-3.4, 8]])), S("light", c([[-14, -7], [16, -8], [24, -5], [22, 0], [-6, 1], [-15, -1]], 0.3), -0.1), S("dark", c([[8, -6], [30, -5], [34, -3.4], [30, -1.6], [8, -1]], 0.2), 0.1), S("glow", b(10, -4.4, 16, 1.6, 0.8)), S("accent", b(-10, -5, 8, 1.8, 0.8))];
    case "crossbow":
      return [S("dark", p([[-2, 0], [2.2, 0], [1, 7], [-3, 7]])), S("wood", p([[-18, -4], [24, -4.4], [24, -0.6], [-6, 0], [-18, 3.4]])), S("metal", c([[20, -14], [25, -8], [26, -2.5], [25, 4], [20, 10], [22.6, 3], [23, -2.5], [22.6, -8]], 0.4), -0.1), S("dark", p([[20, -13.4], [20.8, -13.4], [4, -3], [20.8, 9.4], [20, 9.4], [2.6, -3]])), S("metal", b(3, -5.2, 27, 1.2), 0.2)];
    case "bow":
      return [S("wood", c([[-6, -27], [2, -17], [5, 0], [2, 17], [-6, 27], [-1.4, 16], [1.4, 0], [-1.4, -16]], 0.42)), S("light", p([[-6, -26.4], [-5.2, -26.4], [-5.2, 26.4], [-6, 26.4]])), S("dark", b(0.8, -4, 4.4, 8, 1)), S("light", b(-5, -0.7, 22, 1.4)), S("metal", p([[17, -2.6], [22, 0], [17, 2.6]]))];
    case "knife":
      return [S("metal", p([[2.4, -1.9], [15, -2.3], [19.6, 0.8], [2.4, 1.9]]), 0.2), S("metal", p([[2.4, 0.4], [19.4, 0.8], [2.4, 1.9]]), -0.3), S("dark", b(-5.6, -1.7, 8, 3.4, 1.2)), S("metal", b(1.6, -3, 1.6, 6, 0.6), -0.2)];
    case "sword":
      return [S("metal", p([[4, -2.2], [38, -1.6], [44, 0.2], [38, 1.8], [4, 2.2]]), 0.25), S("metal", p([[4, 0], [44, 0.2], [38, 1.8], [4, 2.2]]), -0.25), S("wood", b(-7.4, -1.6, 9.6, 3.2, 1)), S("metal", c([[1.6, -7], [4.6, -7.4], [4.8, 0], [4.6, 7.4], [1.6, 7], [2.4, 0]], 0.3), -0.1), S("metal", o(-8.6, 0, 2.3))];
    case "greatsword":
      return [S("metal", p([[5, -4.4], [52, -3.8], [61, 0.2], [52, 4], [5, 4.4]]), 0.2), S("metal", p([[5, 0], [61, 0.2], [52, 4], [5, 4.4]]), -0.26), S("dark", p([[6, -0.9], [42, -0.7], [42, 0.7], [6, 0.9]])), S("wood", b(-15, -1.8, 18, 3.6, 1.2)), S("metal", c([[2, -11], [5.4, -11.4], [6, 0], [5.4, 11.4], [2, 11], [2.6, 0]], 0.3), -0.2), S("metal", o(-16, 0, 2.9))];
    case "katana":
      return [S("metal", c([[4, -1.7], [24, -3.2], [47, -8.4], [44, -4.6], [24, -0.2], [4, 1.5]], 0.34), 0.3), S("metal", c([[4, 0.4], [24, -1.2], [46, -7], [44, -4.6], [24, -0.2], [4, 1.5]], 0.34), -0.3), S("dark", b(-11, -1.6, 13.4, 3.2, 1)), S("accent", b(-8, -1.6, 1.6, 3.2)), S("accent", b(-4, -1.6, 1.6, 3.2)), S("metal", b(2, -3.8, 1.8, 7.6, 0.8), -0.3)];
    case "machete":
      return [S("metal", c([[3, -2.4], [22, -4.4], [31, -4.8], [32, 1.6], [26, 3.8], [3, 2.2]], 0.24), 0.1), S("metal", p([[3, 1], [31, 1], [26, 3.8], [3, 2.2]]), -0.3), S("wood", b(-6.6, -2, 10, 4, 1.4))];
    case "axe":
      return [S("wood", l(-14, 0.4, 1.6, 34, -0.4, 1.4)), S("metal", c([[24, -3], [22, -10], [27, -15.6], [34, -15], [36, -9], [33, -2.4], [32, 2], [25, 2]], 0.34), 0.1), S("metal", c([[22, -10], [27, -15.6], [34, -15], [36, -9], [33.6, -11], [29, -12.6], [25, -10]], 0.34), 0.45), S("dark", b(23.6, -2.8, 9, 5.4, 1), 0.1)];
    case "hammer":
      return [S("wood", l(-16, 0, 1.7, 34, 0, 1.5)), S("metal", b(30, -11, 11.4, 22, 1.6), -0.12), S("metal", b(29, -11.6, 13.4, 4.6, 1), 0.16), S("metal", b(29, 7, 13.4, 4.6, 1), -0.3), S("dark", b(-14, -2, 8, 4, 1))];
    case "mace":
      return [S("wood", l(-8, 0, 1.6, 20, 0, 1.4)), S("metal", burst(X + 25, Y, 5.4, 9, 9)), S("metal", o(25, 0, 5.6), 0.2)];
    case "bat":
      return [S("wood", c([[-8, -1.4], [6, -1.7], [28, -3.6], [35, -2.6], [36, 0], [35, 2.6], [28, 3.6], [6, 1.7], [-8, 1.4]], 0.3), 0.14), S("dark", b(-8, -1.8, 9, 3.6, 0.8)), S("metal", b(24, -3.9, 1.4, 7.8)), S("metal", b(29, -4, 1.4, 8))];
    case "baton":
      return [S("dark", b(-7, -1.7, 37, 3.4, 1.6), 0.1), S("dark", b(3, 1, 3, 6.6, 1.2), 0.1), S("dark", b(-6, -1.9, 8, 3.8, 1.4), -0.4)];
    case "crowbar":
      return [S("accent", c([[-14, 1.6], [-19, 0], [-20, -4.6], [-17, -4], [-15, -1.4], [28, -1.4], [33, -5.6], [36, -9.6], [38, -7.6], [35, -1.6], [30, 1.6]], 0.3), -0.2), S("accent", p([[-14, -1.4], [28, -1.4], [28, -0.4], [-14, -0.4]]), 0.4)];
    case "wrench":
      return [S("metal", l(-8, 0, 2.2, 22, 0, 2)), S("metal", p([[20, -4], [26, -8], [32, -7.4], [28, -2.6], [28, 2.6], [32, 7], [26, 7.8], [20, 4]]), 0.1), S("metal", o(-8, 0, 3.6), -0.1), S("dark", o(-8, 0, 1.5))];
    case "pipe":
      return [S("metal", b(-9, -2, 40, 4, 1.4), -0.26), S("metal", b(27, -3.4, 6.4, 6.8, 1.2), -0.05), S("metal", b(-8, -1.8, 36, 1.2), 0.2), S("wood", b(8, -2, 6, 4), -0.2)];
    case "chainsaw":
      return [S("accent", c([[-14, -8], [6, -9], [8, 4], [-14, 5]], 0.2)), S("dark", c([[-10, -14], [4, -14.6], [6, -10], [2, -11], [-8, -10.6], [-12, -8]], 0.3), 0.1), S("metal", b(7, -5.6, 38, 8, 4), 0.1), S("dark", b(9, -4, 33, 1.6)), S("dark", b(9, -0.4, 33, 1.6)), S("dark", o(-6, -2, 3.6))];
    case "pickaxe":
      return [S("wood", l(-14, 0, 1.7, 32, 0, 1.5)), S("metal", c([[20, -18], [28, -14], [34, -4], [34, 4], [28, 14], [20, 18], [27, 8], [28.6, 0], [27, -8]], 0.44))];
    case "shovel":
      return [S("wood", l(-20, 0, 1.5, 28, 0, 1.5)), S("metal", c([[26, -5.6], [38, -6.4], [46, 0], [38, 6.4], [26, 5.6]], 0.36), 0.05), S("wood", b(-24, -4, 3.4, 8, 1.2))];
    case "whip":
      return [S("wood", b(-6, -1.7, 10, 3.4, 1.4)), S("dark", c([[4, -1], [16, -7], [28, -2], [40, 6], [50, 0], [51, 1.6], [40, 8.4], [27, 0.4], [16, -4.6], [4, 1.2]], 0.5), 0.12)];
    case "gloves":
      return [S("accent", c([[-4, -4.6], [5, -5], [8, 0], [5.6, 5.4], [-4, 4.8]], 0.4)), S("metal", b(4.4, -4.4, 3, 9, 1.2), 0.1)];
    case "spear":
      return [S("wood", l(-36, 0, 1.4, 40, 0, 1.3)), S("metal", c([[38, -2.2], [44, -5.2], [58, 0], [44, 5.2], [38, 2.2]], 0.2), 0.2), S("metal", p([[42, 0], [58, 0], [44, 5]]), -0.25), S("accent", c([[36, -2], [38, -2], [36, 5], [32, 9], [33, 3]], 0.4))];
    case "scythe":
      return [S("wood", l(-28, 0, 1.6, 40, 0, 1.4)), S("metal", c([[37, 2], [40, -4], [38, -18], [24, -33], [32, -18], [33, -6], [34, 2]], 0.44), 0.18)];
    case "staff":
    case "rod":
      return r.chance(0.5)
        ? [S("wood", c([[-36, -1.2], [28, -1.8], [38, -6], [44, -4], [40, -1], [44, 5], [37, 6], [28, 1.8], [-36, 1.2]], 0.3)), S("glow", o(41, 0.4, 3.6))]
        : [S("wood", l(-36, 0, 1.4, 34, 0, 1.7)), S("metal", b(30, -3, 4, 6, 1)), S("glow", p([[34, -3], [40, -4.4], [46, 0], [40, 4.4], [34, 3]]))];
    case "wand":
      return [S("wood", l(-5, 0, 1.7, 18, 0, 1)), S("glow", o(20.4, 0, 2.5))];
    case "grenade":
      return [S("cloth", c([[-3, -4], [3.6, -4.4], [5.6, 1], [3, 6.4], [-3, 6], [-5, 1]], 0.45), 0.05), S("metal", b(-1.6, -7.6, 3.8, 3.6, 0.6)), S("metal", p([[1.6, -7.4], [6.4, -4], [6, 0], [5, 0], [5, -3.4], [1.4, -5.8]])), S("cloth", b(-4.8, 0.4, 10, 1), -0.4)];
    case "bottle":
      return [S("cloth", c([[-3.6, -1], [-1.6, -5], [-1.4, -11], [1.6, -11], [1.8, -5], [3.8, -1], [3.6, 9], [-3.4, 9]], 0.24)), S("accent", b(-3.6, 1, 7.2, 5)), S("wood", b(-1.5, -13.6, 3.2, 3, 0.6))];
    case "star":
      return [S("metal", burst(X + 4, Y, 2.8, 9, 4)), S("dark", o(4, 0, 1.6))];
    case "lantern":
      return [S("metal", c([[-1, -1], [4, -5], [9, -1], [8, -0.4], [4, -3.6], [0, -0.4]], 0.4)), S("metal", b(-1, 0, 10, 2.6, 0.8), -0.2), S("glow", b(0.2, 2.6, 7.6, 9, 1.4)), S("metal", b(3.4, 2.6, 1.2, 9), -0.3), S("metal", b(-1, 11.6, 10, 2.8, 0.8), -0.2)];
    case "torch":
      return [S("wood", l(-1, 9, 1.4, 1.6, -9, 1.8)), S("cloth2", b(-1.6, -12, 6.4, 5, 1)), S("glow", c([[-2, -12], [-1.6, -18], [2, -25], [4.4, -18.6], [6, -14], [4, -11]], 0.45))];
    case "flashlight":
      return [S("dark", b(-7, -2.2, 15, 4.4, 1), 0.12), S("dark", p([[8, -2.4], [13, -4], [13, 4], [8, 2.4]]), 0.2), S("glow", b(12.6, -3.4, 1.8, 6.8, 0.8))];
    case "briefcase":
      return [S("dark", p([[-4, 2], [-4, -2], [4, -2], [4, 2], [2.6, 2], [2.6, -0.8], [-2.6, -0.8], [-2.6, 2]])), S("wood", b(-12, 2, 24, 16, 1.6), -0.24), S("wood", b(-12, 2, 24, 5.6, 1.4), 0), S("metal", b(-7, 5.6, 3, 3, 0.4)), S("metal", b(4, 5.6, 3, 3, 0.4))];
    case "camera":
      return [S("dark", b(-5, -6, 14, 10, 1.4), 0.1), S("metal", o(5, -1, 3.8), -0.1), S("dark", o(5, -1, 2.2)), S("metal", b(-3, -8.4, 5, 2.6, 0.6))];
    case "book":
      return [S("accent", p([[-6, -7], [7, -8], [8, 7], [-5, 8]]), -0.2), S("light", p([[-4, 7], [7, 6], [7.4, 7.4], [-4, 8.4]])), S("metal", p([[-2, -5], [4, -5.4], [4.4, -3.4], [-1.8, -3]]))];
    case "shield":
      return [S("metal", c([[-4, -17], [10, -19], [13, -6], [10, 11], [2, 21], [-6, 11], [-8, -6]], 0.3), -0.1), S("accent", c([[-1, -12], [7, -13], [9, -5], [7, 7], [2, 14], [-3, 7], [-4, -5]], 0.3)), S("metal", o(2.4, 0, 3), 0.2)];
  }
}

export function buildWeapon(text: string, archetype: string | undefined, r: Rand, form = weaponForm(text, archetype)): Drawing {
  const t = text.toLowerCase();
  const tint = colorIn(t);
  return drawing("thing", 110, 80, 0.9, {
    metal: /gold|brass|bronze/.test(t) ? "#b08a44" : /rust|scrap/.test(t) ? "#8a6a55" : /black|dark|obsidian/.test(t) ? "#55585e" : "#9aa0a4",
    wood: /bone/.test(t) ? "#c9bfa2" : "#74502f", dark: "#24262a", light: "#d8d4c8", accent: tint ?? "#b8472b", cloth: tint ?? "#5f6240", cloth2: "#7a6a52", glow: glowFor(t),
  }, [part("held", X, Y, 5, weaponShapes(form, r))], HOLD_OF[form]);
}

export function glowFor(t: string): string {
  if (/fire|flame|burn|lava|ember|torch|lantern|molten/.test(t)) return "#ff9a3d";
  if (/ice|frost|cold|snow|water/.test(t)) return "#9fe0ff";
  if (/poison|acid|toxic|bio|slime/.test(t)) return "#b2e04a";
  if (/electric|shock|lightning|arc|storm|spark/.test(t)) return "#8fd0ff";
  if (/void|shadow|dark|curse/.test(t)) return "#b48cff";
  if (/blood/.test(t)) return "#ff5a4a";
  if (/laser|plasma|beam|cyber|neon/.test(t)) return "#6ff0e0";
  return "#ffd98a";
}
