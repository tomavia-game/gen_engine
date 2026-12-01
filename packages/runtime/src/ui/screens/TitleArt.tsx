/**
 * Generated title card for games without one: the start region's palette as
 * a painted-looking landscape (sky, sun glow, three ridge layers in haze).
 * Deterministic from the game seed, so the same game always shows the same art.
 */
import { useMemo, type ReactElement } from "react";
import { paletteById } from "@gen/design";
import type { GameSpec } from "@gen/spec";

function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0.5;
  const n = parseInt(m[1]!, 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

function ridge(rand: () => number, base: number, amp: number, freq: number, jag: number): string {
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const pts: string[] = [];
  for (let x = -20; x <= 1620; x += 20) {
    const y = base
      - amp * (0.6 * Math.sin(x * freq + p1) + 0.4 * Math.sin(x * freq * 2.3 + p2))
      - jag * (rand() - 0.5);
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M-20,900 L${pts.join(" L")} L1620,900 Z`;
}

export function TitleArt({ spec, className }: { spec: GameSpec; className?: string }): ReactElement {
  const region = spec.regions.find((r) => r.id === spec.start) ?? spec.regions[0];
  const pal = paletteById(region?.palette ?? "");
  const art = useMemo(() => {
    const rand = rng(spec.meta.seed + 17);
    const dark = luminance(pal.sky[0]) < 0.25;
    const stars = dark
      ? Array.from({ length: 70 }, () => ({ x: rand() * 1600, y: rand() * 420, r: 0.6 + rand() * 1.6, o: 0.3 + rand() * 0.6 }))
      : [];
    return {
      dark,
      stars,
      sun: { x: 300 + rand() * 1000, y: 250 + rand() * 120 },
      far: ridge(rand, 560, 70, 0.004, 10),
      mid: ridge(rand, 650, 80, 0.006, 16),
      near: ridge(rand, 760, 60, 0.009, 22),
    };
  }, [spec.meta.seed, pal.sky]);
  const id = `gxta${spec.meta.seed}`;
  return (
    <svg className={className} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.sky[0]} />
          <stop offset="0.75" stopColor={pal.sky[1]} />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={pal.key} stopOpacity="0.95" />
          <stop offset="0.25" stopColor={pal.key} stopOpacity="0.45" />
          <stop offset="1" stopColor={pal.key} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.haze} stopOpacity="0" />
          <stop offset="1" stopColor={pal.haze} stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id={`${id}v`} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#${id}s)`} />
      {art.stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />)}
      <circle cx={art.sun.x} cy={art.sun.y} r="420" fill={`url(#${id}g)`} />
      <circle cx={art.sun.x} cy={art.sun.y} r={art.dark ? 46 : 70} fill={pal.key} opacity={art.dark ? 0.85 : 0.9} />
      <path d={art.far} fill={pal.far} opacity="0.9" />
      <rect y="420" width="1600" height="300" fill={`url(#${id}h)`} />
      <path d={art.mid} fill={pal.mid} />
      <rect y="560" width="1600" height="200" fill={`url(#${id}h)`} opacity="0.6" />
      <path d={art.near} fill={pal.near} />
      <rect width="1600" height="900" fill={`url(#${id}v)`} />
    </svg>
  );
}
