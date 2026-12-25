import { Button, handlingOf, type GameSpec, type SimState } from "@gen/spec";

const GUNS = new Set(["ranged_shot", "ranged_auto", "ranged_charge", "ranged_spray"]);
const HOLD_TICKS = 45;

export class Steady {
  private until = -1;
  private readonly guns: Set<string>;

  constructor(spec: GameSpec) {
    const sights = !!handlingOf(spec)?.weapons.sights && !spec.player.secondary;
    this.guns = new Set(sights ? spec.weapons.filter((w) => GUNS.has(w.kind)).map((w) => w.id) : []);
  }

  hold(st: SimState, buttons: number): boolean {
    if (!this.guns.size || st.open?.vehicle) return false;
    if (buttons & Button.Attack) this.until = st.tick + HOLD_TICKS;
    return st.tick <= this.until && this.guns.has(st.player.weapons.primary);
  }
}
