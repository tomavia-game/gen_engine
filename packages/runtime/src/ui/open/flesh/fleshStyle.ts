/**
 * G2: the shared layout of the flesh HUD layers (docs/FLESHOUT.md, wave 2). One status
 * column on the left holds the small, always-on readouts of the new systems (needs, the
 * collectible counter, the roof and sneak badges, companions), so they stack instead of
 * overlapping; the shared chip and bar styles of the HUD (`gx-chip`, `gx-bar`) draw them.
 *
 * Desktop: below the health block, above the minimap cluster. Touch (the minimap is top
 * left there): under the minimap, clear of the stick. Portrait phones get a narrower
 * column and smaller type.
 */
export const FLESH_CSS = `
.gx-fl-col{position:absolute;left:var(--gx-el);top:calc(var(--gx-et) + 6.6em);bottom:calc(var(--gx-eb) + 18em);display:flex;flex-direction:column;align-items:flex-start;gap:.4em;width:min(14em,34cqw);pointer-events:none;overflow:hidden}
.gx-ow[data-kind="touch"] .gx-fl-col{top:calc(var(--gx-et) + 15.5em);bottom:calc(var(--gx-eb) + 12em);font-size:.86em}
@container (max-aspect-ratio: 3/4){.gx-fl-col{width:min(12em,40cqw)}}
.gx-fl-col:empty{display:none}
.gx-fl-group{display:flex;flex-direction:column;gap:.3em;width:100%}
.gx-fl-meter{display:grid;grid-template-columns:4.2em minmax(0,1fr) auto;align-items:center;gap:.4em;font-size:.8em;font-weight:700;color:var(--gx-ink);text-shadow:0 1px 2px rgba(0,0,0,.6)}
.gx-fl-meter .gx-bar{height:.5em}
.gx-fl-meter.is-low .gx-fl-meter-k,.gx-fl-meter-low{color:var(--gx-bad)}
.gx-fl-meter-low{font-weight:900;font-size:.9em}
.gx-fl-food{display:flex;flex-wrap:wrap;gap:.3em;pointer-events:auto}
.gx-fl-eat{display:inline-flex;align-items:center;gap:.3em;font:inherit;font-size:.78em;font-weight:700;padding:.25em .6em;cursor:pointer;color:inherit;min-height:2em}
.gx-fl-eat small{opacity:.75}
.gx-ow-chips{display:flex;flex-wrap:wrap;gap:.3em}
.gx-ow-tag{font-size:.78em;font-weight:800;padding:.22em .65em;color:#ffe9a8;white-space:nowrap}
.gx-ow-tag.is-roof{color:#bfe3ff}
.gx-ow-tag.is-sneak{color:#c9f7c1}
`;

export function injectFleshStyles(): void {
  if (typeof document === "undefined") return;
  const id = "gx-flesh-css";
  const el = document.getElementById(id) ?? Object.assign(document.createElement("style"), { id });
  if (el.textContent !== FLESH_CSS) el.textContent = FLESH_CSS;
  if (!el.parentNode) document.head.appendChild(el);
}
