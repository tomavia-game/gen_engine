import { DRAWING_KINDS, DRAWING_PARTS, DRAWING_TOKENS } from "@gen/spec";
import { S, type Infer } from "../schema/builder";

export const drawingsSchema = (refs: readonly string[]) =>
  S.obj({
    drawings: S.arr(S.obj({
      ref: S.en(refs),
      kind: S.en(DRAWING_KINDS),
      w: S.num("width of the sheet"),
      h: S.num("height of the sheet"),
      tiles: S.num("how tall it stands in the game, where an adult is 2.1"),
      colors: S.arr(S.obj({ token: S.en(DRAWING_TOKENS), hex: S.str("#rrggbb") })),
      parts: S.arr(S.obj({
        id: S.en(DRAWING_PARTS),
        px: S.num("x of its joint"), py: S.num("y of its joint"), z: S.int("order, far parts below zero"),
        shapes: S.arr(S.obj({ d: S.str("closed path data, absolute commands"), fill: S.en(DRAWING_TOKENS), shade: S.num("-1 to 1"), line: S.num("outline weight, 0 for none") })),
      })),
    }), "One for each thing asked for."),
  });

export type DrawingsOut = Infer<ReturnType<typeof drawingsSchema>>;
export type DrawingOut = DrawingsOut["drawings"][number];
