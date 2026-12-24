import type { ClockView } from "@gen/spec";
import type { Palette } from "@gen/design";
import { hex, mix } from "../../assets/color";
import type { LightPreset } from "../lighting";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function nightness(clock: Pick<ClockView, "sun">): number {
  return 1 - smooth(0.12, 0.42, Number.isFinite(clock.sun) ? clock.sun : 1);
}

export function clockPreset(clock: ClockView, p: Palette): LightPreset {
  const n = nightness(clock);
  const twilight = clock.phase === "dawn" || clock.phase === "dusk" ? 1 - Math.abs(n - 0.5) * 2 : 0;
  const nightCast = mix(0x4a5f9a, hex(p.shadow), 0.3);
  const warm = clock.phase === "dawn" ? 0xffb48a : 0xff9a6a;
  const cast = twilight > 0.05 ? mix(nightCast, warm, Math.min(1, twilight * 1.4)) : nightCast;
  return {
    level: 1 - 0.56 * n,
    cast: n < 0.02 ? 0xffffff : cast,
    castAmt: Math.min(0.5, n * 0.5 + twilight * 0.15),
    player: n > 0.35 ? 2.5 + 2 * n : 0,
    glow: 0.18 + 0.8 * n,
  };
}
