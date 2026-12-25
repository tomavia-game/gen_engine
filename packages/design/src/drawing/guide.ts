import type { Drawing } from "@gen/spec";
import { S, part } from "./build/kit";

export const DRAWING_EXAMPLE: Drawing = {
  v: 1, kind: "figure", w: 100, h: 120, tiles: 2.1, by: "model", hold: "none",
  colors: { skin: "#b98a68", hair: "#2b2320", cloth: "#5b4a3a", cloth2: "#2e3036", dark: "#1d1a18", light: "#cfc4ae", accent: "#b3402a", metal: "#8b8f92" },
  parts: [
    part("arm_back", 54, 41, -5, [S("cloth", "M51 38L57 38L59 58L57 74L52 74L52 57Z", -0.1), S("skin", "M52 73L57 73L57 80L52 80Z")]),
    part("leg_back", 51, 68, -3, [S("cloth2", "M46 66L56 66L55 92L54 111L48 111L47 92Z", -0.1), S("dark", "M47 109L55 109L62 118L47 118Z")]),
    part("leg_front", 44, 68, 1, [S("cloth2", "M38 66L50 66L49 92L48 111L41 111L40 92Z"), S("dark", "M41 109L48 109L56 118L41 118Z")]),
    part("body", 47, 68, 2, [S("cloth", "M38 38C43 34 52 34 57 38L59 60L61 90L52 88L48 70L42 91L35 88L36 60Z"), S("light", "M47 36L53 36L52 56L49 60Z"), S("accent", "M49 38L52 38L52 54L50 57Z"), S("dark", "M36 64L59 64L59 67L36 67Z")]),
    part("head", 48, 33, 3, [S("skin", "M46 30L52 30L52 38L46 38Z", -0.15), S("skin", "M43 18C44 14 54 14 55 19L56 24L54 31C51 33 47 33 45 30Z"), S("hair", "M42 22C41 13 54 11 56 18L50 18L46 22L45 27L43 26Z"), S("dark", "M52 22.4L54.6 22.4L54.6 23.6L52 23.6Z")]),
    part("arm_front", 41, 41, 6, [S("cloth", "M37 38L44 38L45 57L44 74L38 74L37 57Z", 0.06), S("skin", "M38 73L44 73L43 81L39 81Z")]),
  ],
};

export const DRAWING_GUIDE = `A drawing is a paper puppet the engine moves. You give flat shapes in parts; the engine turns each part about its pivot to walk, aim, strike, fall and die, and it adds shadow, edge light, outline and wear in the game's own style.

The box: w and h are 10 to 200 units, usually 100 by 120 for a person. x grows to the right and y grows down. The ground is y = h, so the feet or the base end there. "tiles" is how tall it stands in the game: a grown person is 2.1, a dog 1.1, a chest 1, a big boss 3.5 to 5.

It always faces right. Draw it from the side or three-quarters, standing still with arms and legs hanging straight down. Never draw it already running or aiming: the engine does that.

Parts, by kind:
- figure: body, head, arm_back, arm_front, leg_back, leg_front. Add extra for a cape or coat tail, held for a weapon.
- beast: body, head, tail, leg_back, leg_front. A leg part holds both legs of that pair, in one shape each.
- flyer: body, head, wing_back, wing_front, tail.
- machine: body, held for the gun, wheel_back, wheel_front, or legs.
- blob: body, extra.
- thing and place: body, extra for the part that opens, glow for the part that is lit.
"front" is the side nearer the player. z sets the order, low numbers behind: arm_back -5, leg_back -3, leg_front 1, body 2, head 3, arm_front 6.
px, py is the joint a part turns about: the shoulder, the hip, the base of the neck, the grip of the weapon. A weapon in held is drawn pointing right, with its grip at px, py.

Shapes: SVG path data in absolute coordinates, 4 to 15 points each, closed with Z. No arcs of hair-thin lines. Shapes are painted in the order you list them. Each has a colour token in fill (dark, light, skin, hair, cloth, cloth2, metal, wood, accent, glow) and an optional shade from -1 (darker) to 1 (lighter). "colors" gives the tokens you use a hex value. Do not draw outlines, shadows or highlights.

What makes it good:
- An adult is seven heads tall: head 17 of 120 units, shoulders about 22 wide, legs half the height. No big heads, no big eyes, no smiles.
- One outline you can name when it is all black and an inch tall: a wide hat, a long coat, a hunched back, one huge arm. Choose one thing and push it.
- Large plain areas, then two or three small details: a belt, a collar, a strap. Use accent once.
- The largest shapes are clearly lighter or darker than the ground colour you are given.

One example, a man in an open coat and red tie:
${JSON.stringify(DRAWING_EXAMPLE)}`;
