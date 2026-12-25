import type { HudMotif } from "@gen/spec";

interface SlotLook {
  ring?: string;
  face?: string;
  ready?: string;
}

const STRIP = "border-radius:0;box-shadow:none;background:linear-gradient(to right,var(--m-accent) calc(var(--p,1)*100%),var(--gk-back) 0)";
const RISE = "border-radius:0;box-shadow:none;background:linear-gradient(to top,color-mix(in srgb,var(--m-ink) 26%,var(--m-paper)) calc(var(--p,1)*100%),var(--m-plate) 0)";

const SLOTS: Readonly<Record<HudMotif, SlotLook>> = {
  instrument: {
    ring: "background:conic-gradient(from 225deg,var(--m-accent) calc(var(--p,1)*270deg),var(--m-sunk) 0 270deg,transparent 0);box-shadow:none",
    face: "background:var(--m-lift);border:1px solid var(--m-sunk);inset:.26em",
  },
  blueprint: {
    ring: "border-radius:0;box-shadow:none;outline:1px solid var(--m-ink);background:linear-gradient(to top,transparent calc(var(--p,1)*100%),var(--m-paper) 0),repeating-linear-gradient(135deg,color-mix(in srgb,var(--m-accent) 60%,var(--m-paper)) 0 1px,var(--m-paper) 1px .42em)",
    face: "border-radius:0;border:0;background:var(--m-paper);inset:.55em",
  },
  dossier: { ring: STRIP, face: "border-radius:0;border:0;background:var(--m-paper);inset:0 0 .28em 0" },
  signal: { ring: STRIP, face: "border-radius:0;border:0;background:var(--m-paper);inset:0 0 .16em 0" },
  stencil: {
    ring: `${RISE};outline:.14em solid var(--m-ink)`, face: "display:none",
    ready: "background:var(--m-ink);color:var(--m-paper)",
  },
  ledger: { ring: `${STRIP};--gk-back:var(--m-line)`, face: "border-radius:0;border:0;background:var(--m-paper);inset:0 0 .18em 0;border-bottom:1px solid var(--m-line)" },
  carved: {
    ring: "border-radius:0;box-shadow:none;clip-path:polygon(28% 0,72% 0,100% 28%,100% 72%,72% 100%,28% 100%,0 72%,0 28%);background:conic-gradient(var(--m-accent) calc(var(--p,1)*360deg),var(--m-sunk) 0)",
    face: "border-radius:0;border:0;background:var(--m-paper);inset:.18em;clip-path:inherit",
  },
  glass: {
    ring: "border-radius:1em;box-shadow:none;background:linear-gradient(to top,color-mix(in srgb,var(--m-accent) 34%,var(--m-plate)) calc(var(--p,1)*100%),var(--m-plate) 0)",
    face: "border-radius:1em;inset:0;background:none;border:1px solid color-mix(in srgb,var(--m-ink) 28%,transparent)",
  },
  poster: {
    ring: `${RISE};width:3.4em;clip-path:polygon(18% 0,100% 0,82% 100%,0 100%)`, face: "display:none",
    ready: "background:var(--m-acc);color:var(--m-paper)",
  },
  thread: {
    ring: "border-radius:50%;box-shadow:none;background:var(--m-paper)",
    face: "inset:0;border:0;border-radius:50%;background:conic-gradient(var(--m-accent) calc(var(--p,1)*360deg),var(--m-line) 0);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2px));mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2px))",
  },
};

export const MADE_SLOTS = (Object.keys(SLOTS) as HudMotif[]).map((id) => {
  const s = SLOTS[id];
  const ring = `&[data-motif="${id}"] .gk-r .gx-slot`;
  const ready = `&[data-motif="${id}"] .gk-r .gx-slot.is-ready`;
  return [
    s.ring ? `${ring} .gx-slot-ring{color:var(--m-ink);${s.ring}}` : "",
    s.face ? `${ring} .gx-slot-ring::before{${s.face}}` : "",
    s.ready ? `${ready} .gx-slot-ring{${s.ready}}` : "",
  ].join("\n");
}).join("\n").concat(`
&[data-motif] .gk-r .gx-slot .gx-glyph .gx-key{background:var(--m-plate)}
&[data-motif]:not([data-motif="instrument"]):not([data-motif="glass"]):not([data-motif="thread"]) .gk-r .gx-slot-count{border-radius:0}
&[data-motif] .gk-r .gx-slot-count{background:var(--m-acc);color:var(--m-paper);right:-.35em;top:-.35em}
&[data-motif="carved"] .gk-r .gx-slot-count{right:auto;top:auto;bottom:.15em;left:50%;translate:-50% 0}
&[data-motif="poster"] .gk-r .gx-slot-count{right:.9em;top:auto;bottom:0;background:none}
`);
