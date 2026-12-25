import type { Cond } from "./spec";
import type { TallyId } from "./shape";

type Side = Pick<Cond, "op" | "n">;

export const ENDING_TALLY: { readonly [K in TallyId]: { few: Side; many: Side } } = {
  deaths: { few: { op: "le", n: 2 }, many: { op: "ge", n: 8 } },
  kills: { few: { op: "le", n: 5 }, many: { op: "ge", n: 25 } },
  helped: { few: { op: "le", n: 0 }, many: { op: "ge", n: 2 } },
  harmed: { few: { op: "le", n: 0 }, many: { op: "ge", n: 2 } },
  saved: { few: { op: "le", n: 1 }, many: { op: "ge", n: 3 } },
  lost: { few: { op: "le", n: 0 }, many: { op: "ge", n: 3 } },
  seconds: { few: { op: "le", n: 480 }, many: { op: "ge", n: 900 } },
  powers: { few: { op: "le", n: 12 }, many: { op: "ge", n: 40 } },
  secrets: { few: { op: "le", n: 0 }, many: { op: "ge", n: 2 } },
  clues: { few: { op: "le", n: 3 }, many: { op: "ge", n: 5 } },
  alarms: { few: { op: "le", n: 1 }, many: { op: "ge", n: 5 } },
  built: { few: { op: "le", n: 3 }, many: { op: "ge", n: 6 } },
  right: { few: { op: "lt", n: 1 }, many: { op: "ge", n: 1 } },
};

export const HOLD_ROUNDS: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 3, 2: 4, 3: 5, 4: 7, 5: 9 };
