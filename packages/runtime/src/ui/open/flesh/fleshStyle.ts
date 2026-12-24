/**
 * G2: the shared layout of the flesh HUD layers (docs/FLESHOUT.md, wave 2). One status
 * column on the left holds the small, always-on readouts of the new systems (needs, the
 * collectible counter, the roof and sneak badges, companions), so they stack instead of
 * overlapping; the shared chip and bar styles of the HUD (`gx-chip`, `gx-bar`) draw them.
 *
 * Desktop: below the health block, above the minimap cluster. Touch (the minimap is top
 * left there): in portrait under the minimap's menu row, clear of the stick; in landscape
 * right of the minimap cluster, under the top-centre cards. Phones get a narrower column
 * and smaller type.
 */
export const FLESH_CSS = `
.gx-fl-col{position:absolute;left:var(--gx-el);top:calc(var(--gx-et) + 6.6em);bottom:calc(var(--gx-eb) + 18em);display:flex;flex-direction:column;align-items:flex-start;gap:.4em;width:min(14em,34cqw);pointer-events:none;overflow:hidden;transition:opacity .2s}
/* A landscape phone has no height between the menu row and the stick: the column sits right of the minimap cluster, under the top-centre cards, left of the player. */
.gx-ow[data-kind="touch"] .gx-fl-col{left:max(23cqw,var(--gx-fl-clusterright,0px));top:max(var(--gx-fl-cardsend,calc(var(--gx-et) + 6em)),calc(var(--gx-et) + 2.4em));bottom:calc(var(--gx-eb) + 9em);width:min(14em,22cqw);font-size:.86em}
@container (max-aspect-ratio: 3/4){
  .gx-fl-col{width:min(12em,40cqw)}
  .gx-ow[data-kind="touch"] .gx-fl-col{left:var(--gx-el);top:var(--gx-fl-coltop,calc(var(--gx-et) + 15.5em));bottom:calc(var(--gx-eb) + 15em);width:min(12em,40cqw)}
}
.gx-fl-col:empty{display:none}
/* #140: the toasts head the status column (flesh/index.tsx), so they push the chips down rather than cover them;
   on touch they follow the top-centre cards instead (the column there is short, beside the minimap's menu row). */
.gx-fl-col>.gx-toasts{margin-top:0;max-width:100%}
.gx-fl-top>.gx-toasts{margin-top:0;align-items:center}
.gx-fl-top,.gx-fl-bottom{position:absolute;display:flex;flex-direction:column;align-items:center;gap:.5em;pointer-events:none}
.gx-fl-top{top:calc(var(--gx-et) + 3.4em);left:calc(var(--gx-el) + 19em);right:calc(var(--gx-er) + 28em)}
.gx-fl-bottom{bottom:calc(var(--gx-eb) + 4.6em);left:0;right:0;margin-inline:auto;width:min(30em,64cqw)}
.gx-fl-top>*,.gx-fl-bottom>*{position:static!important;transform:none!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;margin:0!important;max-width:100%!important}
.gx-fl-top>*{width:min(26em,100%)!important}
.gx-fl-bottom>.gx-cl-lesson{width:max-content}
/* Touch, landscape: the cards between the minimap and the mission panel; the prompt stack low between the two sticks. */
.gx-ow[data-kind="touch"] .gx-fl-top{top:calc(var(--gx-et) + .4em);left:23cqw;right:31cqw;font-size:.9em}
/* Review A2: on touch an open-world boss bar and its bark sit in this band (styles.ts lifts .gx-bc to the top). The call and event cards and the toasts start below them. */
.gx-ui[data-kind="touch"]:has(.gx-bc .gx-boss) .gx-ow .gx-fl-top{top:calc(var(--gx-et) + 9.6em)}
.gx-ow[data-kind="touch"] .gx-fl-bottom{bottom:calc(var(--gx-eb) + .6em);width:min(24em,44cqw);font-size:.92em}
.gx-ow[data-kind="touch"] .gx-fl-bottom:has(.gx-stack) .gx-cl-lesson{display:none}
/* Touch, portrait: the cards under the mission panel, right of the status column; the stack above the left stick, left of the buttons. */
@container (max-aspect-ratio: 3/4){
  .gx-ow[data-kind="touch"] .gx-fl-top{left:calc(var(--gx-el) + 42cqw);right:var(--gx-er);top:var(--gx-fl-toptop,calc(var(--gx-et) + 15.5em))}
  .gx-ow[data-kind="touch"] .gx-fl-bottom{bottom:calc(var(--gx-eb) + 18.6em);left:var(--gx-el);right:auto;margin:0;width:62cqw;align-items:flex-start}
}
.gx-fl-group{display:flex;flex-direction:column;gap:.3em;width:100%;box-sizing:border-box}
.gx-fl-group.gx-chip{padding:.4em .6em;border-radius:.6em}
.gx-fl-meter{display:grid;grid-template-columns:4.2em minmax(0,1fr) auto;align-items:center;gap:.4em;font-size:.8em;font-weight:700;color:var(--gx-ink);text-shadow:0 1px 2px rgba(0,0,0,.6)}
.gx-fl-meter .gx-bar{height:.5em}
.gx-fl-meter.is-low .gx-fl-meter-k,.gx-fl-meter-low{color:var(--gx-bad)}
.gx-fl-meter-low{font-weight:900;font-size:.9em}
.gx-fl-food{display:flex;flex-wrap:wrap;gap:.3em;pointer-events:auto}
.gx-fl-eat{display:inline-flex;align-items:center;gap:.3em;font:inherit;font-size:.78em;font-weight:700;padding:.25em .6em;cursor:pointer;color:inherit;min-height:2em}
.gx-fl-eat .gx-img,.gx-fl-eat .gx-icon{width:1.6em;height:1.6em}
.gx-fl-eat small{opacity:.75}
.gx-ow-chips{display:flex;flex-wrap:wrap;gap:.3em}
.gx-ow-tag{font-size:.78em;font-weight:800;padding:.22em .65em;color:var(--gx-ink);white-space:nowrap}
.gx-ow-tag.is-roof{color:var(--gx-accent)}
.gx-ow-tag.is-sneak{color:var(--gx-good,var(--gx-accent))}
`;

export function injectFleshStyles(): void {
  if (typeof document === "undefined") return;
  const id = "gx-flesh-css";
  const el = document.getElementById(id) ?? Object.assign(document.createElement("style"), { id });
  if (el.textContent !== FLESH_CSS) el.textContent = FLESH_CSS;
  if (!el.parentNode) document.head.appendChild(el);
}
