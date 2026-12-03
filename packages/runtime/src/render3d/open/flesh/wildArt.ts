/**
 * Code-drawn art for V1's layer (wild.ts): an animal silhouette in the colour its look
 * names, crop stalks per growth stage, and the heart over tame animals. Used until (or
 * instead of) library art; drawn once per key and cached by the texture bridge.
 */

const COLORS: [RegExp, string][] = [
  [/\bwhite|snow|pale|cream\b/, "#ece6da"],
  [/\bblack|dark|raven\b/, "#2e2a2a"],
  [/\bgr[ae]y|silver|ash\b/, "#8b8b8f"],
  [/\borange|fox|ginger\b/, "#d9782e"],
  [/\bred|rust|crimson\b/, "#a5472e"],
  [/\bgold|yellow|tawny|sand\b/, "#c9a24a"],
  [/\bbrown|shaggy|bay|chestnut|deer\b/, "#7a5434"],
  [/\bgreen|moss\b/, "#5f7d3c"],
  [/\bblue\b/, "#4b6c9a"],
];

/** The colour a look's tags name ("orange fox pup" is orange), else a warm brown. */
export function lookColor(tags: string): string {
  const s = tags.toLowerCase();
  for (const [re, c] of COLORS) if (re.test(s)) return c;
  return "#8a6a48";
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** A four-legged animal facing right (a bird for nothing else; every land kind is a quadruped here). */
export function drawAnimal(kind: string, color: string): HTMLCanvasElement {
  const [c, g] = canvas(128, 102);
  const dark = shade(color, 0.6);
  g.lineCap = "round";
  // Legs.
  g.strokeStyle = dark;
  g.lineWidth = 9;
  for (const x of [34, 48, 78, 92]) {
    g.beginPath();
    g.moveTo(x, 60);
    g.lineTo(x, 98);
    g.stroke();
  }
  // Body.
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(62, 54, 40, 21, 0, 0, Math.PI * 2);
  g.fill();
  // Neck and head; a steed's neck is longer.
  const tall = kind === "steed" ? 1.3 : 1;
  g.beginPath();
  g.moveTo(90, 50);
  g.lineTo(104, 50 - 26 * tall);
  g.lineTo(116, 50 - 22 * tall);
  g.lineTo(100, 62);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(112, 50 - 26 * tall, 13, 9, 0.3, 0, Math.PI * 2);
  g.fill();
  // Ear and eye.
  g.fillStyle = dark;
  g.beginPath();
  g.moveTo(104, 40 - 26 * tall);
  g.lineTo(108, 28 - 26 * tall);
  g.lineTo(112, 41 - 26 * tall);
  g.fill();
  g.fillStyle = "#111";
  g.beginPath();
  g.arc(115, 47 - 26 * tall, 2.4, 0, Math.PI * 2);
  g.fill();
  // Tail.
  g.strokeStyle = dark;
  g.lineWidth = kind === "pet" ? 10 : 6;
  g.beginPath();
  g.moveTo(24, 48);
  g.quadraticCurveTo(10, 40, 8, kind === "pet" ? 58 : 66);
  g.stroke();
  return c;
}

/** Crop stalks: short green shoots at the first stage, tall gold heads when grown. */
export function drawCrop(stage: number, stages: number): HTMLCanvasElement {
  const [c, g] = canvas(64, 64);
  const f = Math.max(0, Math.min(1, stage / Math.max(1, stages)));
  const ripe = stage >= stages;
  const h = 10 + 46 * f;
  g.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const x = 10 + i * 11;
    const top = 63 - h * (0.85 + 0.15 * ((i * 7) % 3) / 2);
    g.strokeStyle = ripe ? "#b8902e" : "#4f8a2e";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, 63);
    g.lineTo(x + (i % 2 ? 2 : -2), top);
    g.stroke();
    if (f > 0.5) {
      g.fillStyle = ripe ? "#e2bb4a" : "#8ab84a";
      g.beginPath();
      g.ellipse(x + (i % 2 ? 2 : -2), top, 3.2, 6, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}

export function drawHeart(): HTMLCanvasElement {
  const [c, g] = canvas(32, 32);
  g.fillStyle = "#ff5a7a";
  g.strokeStyle = "#fff";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(16, 28);
  g.bezierCurveTo(2, 18, 2, 6, 10, 6);
  g.bezierCurveTo(14, 6, 16, 9, 16, 11);
  g.bezierCurveTo(16, 9, 18, 6, 22, 6);
  g.bezierCurveTo(30, 6, 30, 18, 16, 28);
  g.fill();
  g.stroke();
  return c;
}
