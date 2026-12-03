/**
 * Pure helpers of the 3D life layer (life.ts): how a bubble's text wraps and how big
 * a bubble is in the world so it stays readable from any camera.
 */

/** Bubbles beyond this many tiles from the camera are not drawn. */
export const BUBBLE_RANGE = 34;

/** Characters per bubble line; at most three lines (the rest is cut with an ellipsis). */
const PER_LINE = 26;
const MAX_LINES = 3;

export function wrapBubble(text: string): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= PER_LINE) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > MAX_LINES) {
    const kept = lines.slice(0, MAX_LINES);
    kept[MAX_LINES - 1] = `${kept[MAX_LINES - 1]!.replace(/[.,;:!?]$/, "")}…`;
    return kept;
  }
  return lines.length ? lines : [""];
}

/**
 * World height of a bubble at `dist` tiles from the camera. Close up (a street-level
 * camera a few tiles away) it stays at least 0.55 tiles tall, so it does not fill the
 * screen; far off it grows so its screen size holds; capped so a distant bubble never
 * covers a block.
 */
export function bubbleScale(dist: number): number {
  return Math.min(3.2, Math.max(0.55, dist * 0.06));
}
