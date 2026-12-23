import type { VariantMark } from "@gen/spec";

const GROUNDS = ["#1e2d4b", "#5c2a1f", "#1f4a3a", "#4a3a12", "#3a2452", "#0f4654", "#52243c", "#2f3f1c"];

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

export function variantThumb(mark: VariantMark, baseTitle: string): Uint8Array {
  const ground = GROUNDS[(mark.key.charCodeAt(0) - 65 + (Number(mark.key[1] ?? 0) || 0)) % GROUNDS.length]!;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
<rect width="640" height="360" fill="${ground}"/>
<rect x="14" y="14" width="612" height="332" fill="none" stroke="#d8b169" stroke-width="2"/>
<text x="40" y="64" font-family="Georgia, serif" font-size="26" fill="#f6e2b0">${xml(baseTitle)}</text>
<text x="40" y="250" font-family="Georgia, serif" font-size="200" font-weight="700" fill="#f6ecd6">${xml(mark.key)}</text>
<text x="${mark.key.length > 1 ? 330 : 210}" y="178" font-family="Georgia, serif" font-size="54" fill="#d8b169">${xml(mark.tag)}</text>
<text x="${mark.key.length > 1 ? 330 : 210}" y="236" font-family="Georgia, serif" font-size="34" fill="#f6ecd6">${xml(mark.label)}</text>
<text x="40" y="322" font-family="Georgia, serif" font-size="22" font-style="italic" fill="#f6e2b0">Variant · ${xml(mark.name)}</text>
</svg>`;
  return new TextEncoder().encode(svg);
}
