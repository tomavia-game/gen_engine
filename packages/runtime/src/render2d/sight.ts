import { Graphics } from "pixi.js";
import type { GuardSight } from "@gen/spec";
import { SIGHT_ALERT, SIGHT_CALM, SIGHT_EDGE, sightFan } from "../presentation/sight";
import { T } from "./context";

export class SightLayer {
  readonly g = new Graphics();

  begin(): void {
    this.g.clear();
  }

  draw(s: GuardSight, x: number, y: number): void {
    if (s.rays.length < 2) return;
    const color = s.alert ? SIGHT_ALERT : SIGHT_CALM;
    const fan = (share: number) => sightFan(s, x, y, share).map((v) => v * T);
    this.g.circle(x * T, y * T, s.near * T).fill({ color, alpha: 0.12 });
    for (const share of [1, 0.7, 0.4]) this.g.poly(fan(share)).fill({ color, alpha: 0.16 });
    this.g.poly(fan(1)).stroke({ width: 0.12 * T, color: SIGHT_EDGE, alpha: 0.45, join: "round" });
    this.g.poly(fan(1)).stroke({ width: 0.05 * T, color, alpha: 0.85, join: "round" });
  }
}
