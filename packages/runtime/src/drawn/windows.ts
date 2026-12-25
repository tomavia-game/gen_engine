import type { ArtFamily } from "@gen/spec";
import { WINDOWS_PER, WIN_U0, WIN_U1, WIN_V0, WIN_V1 } from "../render3d/open/fallbackArt";

const f = (n: number) => n.toFixed(4);

const BASE = `
  vec2 wq = vec2((wu - ${f(WIN_U0 * WINDOWS_PER)}) / ${f((WIN_U1 - WIN_U0) * WINDOWS_PER)}, (fv - ${f(WIN_V0)}) / ${f(WIN_V1 - WIN_V0)});
  float wh = hh(cell + 9.1), wd = hh(cell + 4.4);
  dark = 1.0;
`;

const BARS = (cross: string) => `
  float bars = smoothstep(0.012, 0.03, abs(wq.x - 0.5)) * smoothstep(0.012, 0.03, abs(wq.y - ${cross}));
  inWin *= smoothstep(0.0, 0.05, wq.x) * smoothstep(1.0, 0.95, wq.x) * smoothstep(0.0, 0.04, wq.y) * smoothstep(1.0, 0.96, wq.y);
`;

const GRIT = `${BASE}${BARS("0.54")}
  float blind = step(1.0 - wh * 0.9, wq.y) * step(0.35, wd);
  float slat = 0.62 + 0.38 * step(0.35, fract(wq.y * 14.0));
  vec3 lampC = mix(vec3(1.0, 0.6, 0.27), vec3(0.62, 0.74, 0.82), step(0.88, hh(cell + 3.1)));
  warm = lampC * mix(0.5 + 0.45 * smoothstep(0.1, 0.9, wq.y), 0.42 * slat, blind) * (0.55 + 0.4 * wd) * (0.14 + 0.86 * bars);
`;

const INK = `${BASE}${BARS("0.54")}
  float drop = step(1.0 - wh * 0.8, wq.y) * step(0.5, wd);
  float cut = step(wq.x * 0.9 + 0.12, wq.y + 0.35);
  warm = mix(vec3(1.0, 0.72, 0.26), vec3(0.95, 0.9, 0.78), step(0.8, hh(cell + 3.1))) * (0.5 + 0.4 * cut) * (1.0 - 0.66 * drop * step(0.4, fract(wq.y * 12.0))) * bars;
`;

const MINIMAL = `${BASE}
  warm = mix(vec3(1.0, 0.8, 0.55), vec3(0.8, 0.88, 0.98), step(0.85, hh(cell + 3.1))) * (0.42 + 0.4 * wd) * (0.86 + 0.14 * step(wq.x * 0.7, wq.y));
`;

const LIT: Partial<Record<ArtFamily, string>> = { grit: GRIT, ink: INK, minimal: MINIMAL };

export const litWindows = (family: ArtFamily | null): string => (family ? LIT[family] ?? "" : "");
