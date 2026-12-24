export const BUBBLE_RANGE = 34;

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

export function bubbleScale(dist: number): number {
  return Math.min(3.2, Math.max(0.55, dist * 0.06));
}
