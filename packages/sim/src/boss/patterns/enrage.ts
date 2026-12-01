/**
 * enrage: passive for its phase. The boss moves faster (speedMul and the
 * movement helpers' enraged bonus), its tells shrink a little (atkTell, never
 * below FAIR.minTell) and its recovery between attacks shortens (machine,
 * never below FAIR.minRecovery). Applied when the phase begins; the machine
 * resets both fields before applying passives, so it ends with the phase.
 */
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
