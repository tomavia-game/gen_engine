/**
 * Procedural stand-in title cards for mock mode: layered painted ridges under
 * a glowing sky, so the progress reveal, gallery and share image can be
 * designed against something that looks like the real storybook art.
 * Mock only; real title cards come from the pipeline's image stage.
 */

export type Motif = "beacon" | "lanterns" | "pines" | "lighthouse" | "tower" | "windmill";

export interface ArtPalette {
  sky: [string, string, string];
  body: string;
  glow: string;
  ridges: [string, string, string, string];
  mist: string;
  accent: string;
  night: boolean;
  motif: Motif;
}

export const ART: Record<string, ArtPalette> = {
  ember: {
    sky: ["#1c2747", "#6b4a6e", "#f0a868"],
    body: "#ffe2b0", glow: "#ffb86b",
    ridges: ["#8a6a86", "#5a4466", "#33294a", "#1a1630"],
    mist: "#f6c9a0", accent: "#ff9b4a", night: false, motif: "beacon",
  },
  lantern: {
    sky: ["#0c1a2b", "#1d3b4a", "#4f7d73"],
    body: "#f3ecd2", glow: "#cfe8d8",
    ridges: ["#3c6460", "#2a4a4c", "#1a3236", "#0d1d22"],
    mist: "#9cc7b5", accent: "#ffc861", night: true, motif: "lanterns",
  },
  moth: {
    sky: ["#1a1233", "#4b2d5e", "#c9789a"],
    body: "#fbe3ef", glow: "#f2a7c3",
    ridges: ["#7d4c78", "#56365e", "#362446", "#1d1430"],
    mist: "#e7a9c4", accent: "#ffd27a", night: true, motif: "pines",
  },
  tide: {
    sky: ["#173450", "#3f7a8c", "#bfe0d2"],
    body: "#fff6dc", glow: "#fff0c0",
    ridges: ["#6aa3a6", "#3f7c85", "#25555f", "#12313a"],
    mist: "#d8efe6", accent: "#ffcf6e", night: false, motif: "lighthouse",
  },
  orchard: {
    sky: ["#3a3d6b", "#c77d5a", "#f6d38b"],
    body: "#fff1c4", glow: "#ffd98a",
    ridges: ["#b9866a", "#8a5d50", "#5b3c3d", "#2d1f27"],
    mist: "#f8dcae", accent: "#ffe08a", night: false, motif: "windmill",
  },
  saltglass: {
    sky: ["#25304f", "#7a6c9a", "#f1c6c0"],
    body: "#ffffff", glow: "#ffe1e8",
    ridges: ["#a08cb0", "#71658f", "#47426a", "#232340"],
    mist: "#f4dde0", accent: "#9fe2ff", night: false, motif: "tower",
  },
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 1280;
const H = 720;

function ridgePoints(rand: () => number, base: number, amp: number, steps: number): [number, number][] {
  const pts: [number, number][] = [];
  let y = base + (rand() - 0.5) * amp;
  for (let i = 0; i <= steps; i++) {
    y += (rand() - 0.5) * amp * 0.9;
    y = Math.max(base - amp, Math.min(base + amp * 0.6, y));
    pts.push([(i / steps) * W, y]);
  }
  return pts;
}

function smoothPath(pts: [number, number][]): string {
  let d = `M -10 ${H + 10} L ${pts[0][0] - 10} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    d += ` Q ${x0.toFixed(1)} ${y0.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0] + 10} ${last[1].toFixed(1)} L ${W + 10} ${H + 10} Z`;
  return d;
}

function heightAt(pts: [number, number][], x: number): number {
  for (let i = 0; i < pts.length - 1; i++) {
    if (x >= pts[i][0] && x <= pts[i + 1][0]) {
      const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
      return pts[i][1] * (1 - t) + pts[i + 1][1] * t;
    }
  }
  return pts[pts.length - 1][1];
}

function motifSvg(p: ArtPalette, pts: [number, number][], rand: () => number, color: string): string {
  const x = 760 + rand() * 260;
  const y = heightAt(pts, x) + 6;
  const light = (cx: number, cy: number, r: number) =>
    `<circle cx="${cx}" cy="${cy}" r="${r * 5}" fill="url(#lamp)" opacity="0.9"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${p.accent}"/>`;
  switch (p.motif) {
    case "beacon":
      return `<g fill="${color}"><path d="M ${x - 26} ${y} L ${x - 14} ${y - 150} L ${x + 14} ${y - 150} L ${x + 26} ${y} Z"/><rect x="${x - 22}" y="${y - 168}" width="44" height="20"/><path d="M ${x - 24} ${y - 168} L ${x} ${y - 196} L ${x + 24} ${y - 168} Z"/></g>${light(x, y - 158, 7)}`;
    case "lighthouse":
      return `<g fill="${color}"><path d="M ${x - 30} ${y} L ${x - 16} ${y - 190} L ${x + 16} ${y - 190} L ${x + 30} ${y} Z"/><rect x="${x - 20}" y="${y - 214}" width="40" height="24"/><path d="M ${x - 22} ${y - 214} L ${x} ${y - 238} L ${x + 22} ${y - 214} Z"/></g><path d="M ${x} ${y - 202} L ${x - 520} ${y - 260} L ${x - 520} ${y - 150} Z" fill="${p.accent}" opacity="0.12"/>${light(x, y - 202, 6)}`;
    case "tower":
      return `<g fill="${color}"><rect x="${x - 34}" y="${y - 230}" width="68" height="230"/><path d="M ${x - 44} ${y - 230} L ${x} ${y - 300} L ${x + 44} ${y - 230} Z"/><rect x="${x - 70}" y="${y - 120}" width="40" height="120"/><path d="M ${x - 76} ${y - 120} L ${x - 50} ${y - 160} L ${x - 24} ${y - 120} Z"/></g>${light(x, y - 180, 5)}${light(x - 50, y - 80, 3)}`;
    case "windmill": {
      const hub = `${x},${y - 150}`;
      const blades = [0, 90, 180, 270]
        .map((a) => `<rect x="${x - 6}" y="${y - 260}" width="12" height="110" transform="rotate(${a + 20} ${hub})"/>`)
        .join("");
      return `<g fill="${color}"><path d="M ${x - 36} ${y} L ${x - 22} ${y - 150} L ${x + 22} ${y - 150} L ${x + 36} ${y} Z"/>${blades}</g>${light(x + 4, y - 70, 4)}`;
    }
    case "pines": {
      let s = "";
      for (let i = 0; i < 9; i++) {
        const px = 560 + i * 70 + rand() * 30;
        const py = heightAt(pts, px) + 8;
        const h = 70 + rand() * 90;
        s += `<path d="M ${px} ${py - h} L ${px + h * 0.28} ${py} L ${px - h * 0.28} ${py} Z" fill="${color}"/>`;
      }
      return s + light(x, heightAt(pts, x) - 40, 4);
    }
    case "lanterns": {
      let s = "";
      for (let i = 0; i < 7; i++) {
        const px = 180 + i * 150 + rand() * 40;
        const py = heightAt(pts, px) - 18 - rand() * 14;
        s += `<rect x="${px - 1.5}" y="${py}" width="3" height="${26}" fill="${color}"/>` + light(px, py - 2, 4);
      }
      return s;
    }
  }
}

/** A 1280x720 SVG title card. Deterministic for a given palette key and seed. */
export function titleCardSvg(key: string, seed = 7): string {
  const p = ART[key] ?? ART.ember;
  const rand = rng(seed * 9301 + key.length * 49297);
  const stars = p.night
    ? Array.from({ length: 90 }, () => {
        const x = rand() * W;
        const y = rand() * H * 0.55;
        const r = 0.6 + rand() * 1.6;
        return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.3 + rand() * 0.6).toFixed(2)}"/>`;
      }).join("")
    : "";
  const bodyX = 240 + rand() * 300;
  const bodyY = 150 + rand() * 90;
  const clouds = Array.from({ length: 5 }, () => {
    const cx = rand() * W;
    const cy = 120 + rand() * 220;
    return `<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${(140 + rand() * 180).toFixed(0)}" ry="${(14 + rand() * 18).toFixed(0)}" fill="${p.mist}" opacity="${(0.16 + rand() * 0.2).toFixed(2)}"/>`;
  }).join("");
  const layers = [
    { base: 400, amp: 70, steps: 9 },
    { base: 470, amp: 60, steps: 11 },
    { base: 545, amp: 50, steps: 13 },
    { base: 630, amp: 36, steps: 15 },
  ].map((l) => ridgePoints(rand, l.base, l.amp, l.steps));
  const ridges = layers
    .map((pts, i) => {
      const mist =
        i < 3
          ? `<rect x="0" y="${(pts[0][1] - 30).toFixed(0)}" width="${W}" height="160" fill="url(#mist)" opacity="${0.55 - i * 0.12}"/>`
          : "";
      const motif = i === 2 ? motifSvg(p, pts, rand, p.ridges[2]) : "";
      return `${motif}<path d="${smoothPath(pts)}" fill="${p.ridges[i]}"/>${mist}`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="0.55" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[2]}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${p.glow}" stop-opacity="0.85"/><stop offset="0.35" stop-color="${p.glow}" stop-opacity="0.25"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp"><stop offset="0" stop-color="${p.accent}" stop-opacity="0.7"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></radialGradient>
<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.mist}" stop-opacity="0"/><stop offset="0.4" stop-color="${p.mist}" stop-opacity="0.35"/><stop offset="1" stop-color="${p.mist}" stop-opacity="0"/></linearGradient>
<radialGradient id="vig" cx="0.5" cy="0.45" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient>
<filter id="paint" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.02" numOctaves="3" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="16"/></filter>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.42  0 0 0 0 0.3  0 0 0 0.16 0"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
${stars}
<circle cx="${bodyX.toFixed(0)}" cy="${bodyY.toFixed(0)}" r="260" fill="url(#glow)"/>
<circle cx="${bodyX.toFixed(0)}" cy="${bodyY.toFixed(0)}" r="58" fill="${p.body}"/>
<g filter="url(#paint)">${clouds}${ridges}</g>
<rect width="${W}" height="${H}" filter="url(#grain)"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;
}
