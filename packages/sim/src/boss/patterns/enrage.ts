import { Flag } from "@gen/spec";
import { setFlag } from "../../entity";
import type { BossPatternModule } from "../registry";

export const ENRAGE_SPEED = 1.15;

export const enrage: BossPatternModule = {
  passive: true,
  apply(b, _atk, g) {
    b.boss!.enraged = true;
    b.speedMul = ENRAGE_SPEED;
    setFlag(b, Flag.Enraged, true);
    g.emit({ t: "flash", color: "#ff5030" });
  },
  start() {},
  update: () => true,
};
