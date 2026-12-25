import type { HudMotif } from "@gen/spec";
import { ITEMS, NOTES } from "./base";

const css = String.raw;

const DOCKS = [
  `&[data-place="bottom"][data-motif="MOTIF"] .gx-ui:not([data-kind="touch"]) .gk-bottom`,
  `&[data-place="top"][data-motif="MOTIF"] .gk-top`,
  `&[data-place="left"][data-motif="MOTIF"] .gx-ui:not([data-kind="touch"]) .gk-tl`,
  `&[data-place="right"][data-motif="MOTIF"] .gx-ui:not([data-kind="touch"]) .gk-tr`,
].join(",");

interface Surface {
  plate: string;
  sheet: string;
  btn: string;
  on: string;
  note?: string;
}

const RULES = (step: string) => `repeating-linear-gradient(180deg,transparent 0 calc(${step} - 1px),color-mix(in srgb,var(--m-ink) 13%,transparent) calc(${step} - 1px) ${step})`;
const GRID = "linear-gradient(color-mix(in srgb,var(--m-ink) 9%,transparent) 1px,transparent 1px) 0 0/1.6em 1.6em,linear-gradient(90deg,color-mix(in srgb,var(--m-ink) 9%,transparent) 1px,transparent 1px) 0 0/1.6em 1.6em";
const SCAN = "repeating-linear-gradient(180deg,transparent 0 2px,color-mix(in srgb,var(--m-sunk) 60%,transparent) 2px 4px)";
export const HAZARD = "repeating-linear-gradient(135deg,var(--m-accent) 0 .8em,var(--m-paper) .8em 1.6em)";

export const SURFACES: Readonly<Record<HudMotif, Surface>> = {
  instrument: {
    plate: "background:var(--m-plate);border:1px solid var(--m-line);border-radius:.45em;box-shadow:inset 0 1px 0 color-mix(in srgb,var(--m-ink) 24%,transparent),inset 0 -.5em .8em color-mix(in srgb,var(--m-sunk) 70%,transparent),0 .15em .4em rgba(0,0,0,.45)",
    sheet: "background:linear-gradient(180deg,var(--m-lift),var(--m-paper) 6em);border:1px solid var(--m-line);border-radius:.7em;box-shadow:inset 0 1px 0 color-mix(in srgb,var(--m-ink) 30%,transparent),0 1em 3em rgba(0,0,0,.55)",
    btn: "background:var(--m-lift);border:1px solid var(--m-line);border-radius:.35em;box-shadow:inset .32em 0 0 var(--m-sunk),0 .16em 0 var(--m-sunk)",
    on: "background:var(--m-lift);color:var(--m-ink);border-color:var(--m-ink);box-shadow:inset .32em 0 0 var(--m-accent),0 .05em 0 var(--m-sunk)",
  },
  blueprint: {
    plate: `background:${GRID},var(--m-plate);border:1px solid color-mix(in srgb,var(--m-ink) 60%,transparent)`,
    sheet: `background:${GRID},var(--m-paper);border:1px solid var(--m-ink);box-shadow:0 0 0 .4em var(--m-paper),0 0 0 calc(.4em + 1px) var(--m-line)`,
    btn: "background:var(--m-paper);border:1px solid var(--m-line)",
    on: "background:var(--m-ink);color:var(--m-paper);border-color:var(--m-ink)",
  },
  dossier: {
    plate: "background:var(--m-plate);box-shadow:0 1px 0 rgba(255,255,255,.35) inset,.1em .22em .5em rgba(0,0,0,.45)",
    sheet: "background:var(--m-paper);box-shadow:.5em .6em 0 -.1em var(--m-sunk),.2em 1em 2.4em rgba(0,0,0,.5)",
    btn: "background:none;border:0;border-bottom:1px solid var(--m-line)",
    on: "background:var(--m-ink);color:var(--m-paper);border:0;border-bottom:1px solid var(--m-ink)",
    note: "border-left:.35em solid var(--m-accent)",
  },
  signal: {
    plate: `background:${SCAN},var(--m-plate)`,
    sheet: `background:${SCAN},var(--m-paper);border:0;box-shadow:0 0 0 100cqmax color-mix(in srgb,var(--m-paper) 82%,transparent)`,
    btn: "background:none;border:0;border-left:2px solid var(--m-line)",
    on: "background:var(--m-acc);color:var(--m-paper);border-left-color:var(--m-ink)",
  },
  stencil: {
    plate: "background:var(--m-plate);border:.16em solid var(--m-ink)",
    sheet: "background:var(--m-paper);border:.28em solid var(--m-ink)",
    btn: "background:none;border:.14em solid var(--m-ink)",
    on: "background:var(--m-ink);color:var(--m-paper);border-color:var(--m-ink)",
    note: "border:0;border-left:.5em solid var(--m-ink)",
  },
  ledger: {
    plate: `background:linear-gradient(90deg,transparent .5em,var(--m-accent) .5em calc(.5em + 1px),transparent calc(.5em + 1px) calc(.5em + 4px),var(--m-accent) calc(.5em + 4px) calc(.5em + 5px),transparent 0),${RULES("1.5em")},var(--m-plate);--mp:.5em .9em .55em 1.5em`,
    sheet: `background:linear-gradient(90deg,transparent 2em,var(--m-accent) 2em calc(2em + 1px),transparent calc(2em + 1px) calc(2em + 4px),var(--m-accent) calc(2em + 4px) calc(2em + 5px),transparent 0),${RULES("1.9em")},var(--m-paper);border:0;padding-left:3.4em;box-shadow:0 0 0 1px var(--m-line),0 1em 2.6em rgba(0,0,0,.45)`,
    btn: "background:var(--m-paper);border:0;border-bottom:1px solid var(--m-line)",
    on: "background:var(--m-ink);color:var(--m-paper)",
  },
  carved: {
    plate: "background:var(--m-plate);border:.2em solid var(--m-sunk);outline:1px solid color-mix(in srgb,var(--m-ink) 32%,transparent);outline-offset:-.5em;--mp:.8em 1.1em",
    sheet: "background:var(--m-paper);border:.35em solid var(--m-sunk);outline:1px solid color-mix(in srgb,var(--m-ink) 40%,transparent);outline-offset:-1em;padding:2.2em 2.6em;box-shadow:inset 0 2px 0 color-mix(in srgb,var(--m-ink) 22%,transparent),0 1em 3em rgba(0,0,0,.5)",
    btn: "background:var(--m-sunk);border:0;border-bottom:1px solid color-mix(in srgb,var(--m-ink) 34%,transparent)",
    on: "background:var(--m-ink);color:var(--m-paper)",
  },
  glass: {
    plate: "background:linear-gradient(150deg,color-mix(in srgb,var(--m-ink) 10%,transparent),transparent 42%),var(--m-plate);border:1px solid color-mix(in srgb,var(--m-ink) 28%,transparent);border-radius:.9em;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)",
    sheet: "background:linear-gradient(150deg,color-mix(in srgb,var(--m-ink) 9%,transparent),transparent 38%),var(--m-plate);border:1px solid color-mix(in srgb,var(--m-ink) 34%,transparent);border-radius:1.4em;-webkit-backdrop-filter:blur(22px) saturate(1.3);backdrop-filter:blur(22px) saturate(1.3);box-shadow:0 1.6em 4em rgba(0,0,0,.35)",
    btn: "background:color-mix(in srgb,var(--m-ink) 7%,var(--m-paper));border:0;border-radius:.8em",
    on: "background:var(--m-ink);color:var(--m-paper)",
  },
  poster: {
    plate: "background:var(--m-plate);clip-path:polygon(0 0,100% 0,calc(100% - .7em) 100%,0 100%);--mp:.5em 1.5em .5em .9em",
    sheet: "background:var(--m-paper);border:0;box-shadow:none",
    btn: "background:color-mix(in srgb,var(--m-ink) 12%,var(--m-paper));border:0;border-radius:0;clip-path:polygon(0 0,100% 0,calc(100% - .7em) 100%,0 100%)",
    on: "background:var(--m-acc);color:var(--m-paper)",
  },
  thread: {
    plate: "background:none;--mp:.1em 0",
    sheet: "background:var(--m-paper);border:0;box-shadow:none",
    btn: "background:none;border:0",
    on: "background:none;color:var(--m-acc);border:0",
  },
};

const force = (block: string) => block.split(";").map((d) => `${d}!important`).join(";");
const PLAIN_BTN = ".gx-btn:where(:not(.gx-prompt,.gx-tbtn,.gx-ow-zbtn,:is(.me,.gx-dead) *))";

export function surfaceCss(motif: HudMotif): string {
  const s = SURFACES[motif];
  const m = `&[data-motif="${motif}"]`;
  const own = ITEMS.split(",").filter((x) => !/xp|boss|wave|counters/.test(x)).join(",");
  return css`
${m} .gk-r :is(${own}):not(:empty){${s.plate}}
${DOCKS.replaceAll("MOTIF", motif)}{${s.plate};border-radius:0}
${m} .gk-r :is(${NOTES}),${m} .mb>*,${m} .gk-r .gx-counter,${m} .gk-r .gk-wave>*{${s.plate};padding:var(--mp);${s.note ?? ""}}
${m} .gx-modal,${m} .gx-dlg-box,${m} .me>*{${s.sheet}}
${m} ${PLAIN_BTN}{color:var(--m-ink)!important;${force(s.btn)}}
${m} ${PLAIN_BTN}:where(:not([aria-disabled="true"])):is(:focus,:hover,[data-on]){${force(s.on)}}
${m} ${PLAIN_BTN}[aria-disabled="true"]:is(:focus,:hover){outline:1px solid var(--m-dim)!important}
${m} .gx-btn:is(:focus,:hover) :is(small,.gx-shop-desc,.gx-card-desc,.gx-owned,.gx-ow-tbtn-d){color:inherit;opacity:1}
`;
}
