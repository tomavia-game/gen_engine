const css = String.raw;

const TOUCH = `& .gx-ui[data-kind="touch"]`;

const portrait = css`
@container (max-aspect-ratio:1/1){
  ${TOUCH} .gk-hud{grid-template-columns:auto minmax(0,1fr);align-content:start;row-gap:.55em;font-size:.94em;--gk-map:6.8em}
  ${TOUCH} .gk-tr{grid-row:1;grid-column:1/-1;width:100%;max-width:none;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:.45em .8em}
  ${TOUCH} .gk-tr>.gk-el{flex:none}
  ${TOUCH} .gk-tr>.gk-menu{order:9;margin-left:auto}
  ${TOUCH} .gk-tl{grid-row:2;grid-column:1;max-width:44cqw}
  ${TOUCH} .gk-tl .gk-health{max-width:42cqw;box-sizing:border-box}
  ${TOUCH} .gk-tl .gk-health .gk-track{flex:0 1 auto;min-width:0}
  ${TOUCH} .gk-tc{grid-row:2;grid-column:2;width:100%;justify-self:stretch}
  ${TOUCH} .gk-hud:not(:has(>.gk-tl)) .gk-tc{grid-column:1/-1}
  ${TOUCH} .gk-hud:not([data-open])>.gk-tl{grid-column:1/-1;max-width:none}
  ${TOUCH} .gk-hud:not([data-open])>.gk-tl~.gk-tc{grid-row:3;grid-column:1/-1}
  ${TOUCH} .gk-bc{bottom:calc(var(--gx-eb) + min(47cqw,18em));width:min(30em,92cqw);flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:.4em 1.6em}
  ${TOUCH} .gk-bc>.gk-health:not(:only-child){flex:1 0 100%;justify-content:center;margin-top:.5em}
  ${TOUCH} .gk-wanted[data-form="edge"]{top:calc(var(--gx-et) + .9em);left:var(--gx-el);right:auto;align-items:flex-start;text-align:left}
  ${TOUCH} .gk-hud[data-open][data-bar="top"]{--gk-bar-h:6.2em}
  ${TOUCH} .gk-hud[data-open][data-bar="top"]:has(.gk-top .gk-wanted){--gk-bar-h:8.4em}
  ${TOUCH} [data-open]>.gk-top:has(.gk-wanted)>.gk-el{height:32%}
  ${TOUCH} [data-open]>.gk-top:has(.gk-wanted)>.gk-menu{height:36%}
  ${TOUCH} [data-open]>.gk-top{flex-wrap:wrap;align-content:stretch}
  ${TOUCH} [data-open]>.gk-top>.gk-el{height:46%;font-size:.8em}
  ${TOUCH} [data-open]>.gk-top>.gk-menu{order:9;flex:1 0 100%;height:54%;font-size:1em;justify-content:flex-end;border-top:1px solid rgba(255,255,255,.25)}
  ${TOUCH} .gk-r .gx-banner-title{font-size:min(1.9em,7cqw)}
  ${TOUCH} [data-open][data-bar="top"] .gx-banner-title{font-size:.95em}
  ${TOUCH} .gk-flesh .gx-ow-build{top:calc(var(--gk-top-end,14em) + .6em);max-width:92cqw}
  ${TOUCH} .gk-captions{left:50%;width:88cqw;bottom:calc(var(--gx-eb) + min(56cqw,24em))}
  ${TOUCH} .gk-flesh .gx-fl-col{top:calc(var(--gk-top-end,14em) + .6em);bottom:calc(var(--gx-eb) + min(47cqw,18em));width:min(13em,44cqw)}
  ${TOUCH} .gk-hud:has(.gk-bc>.gk-el:not(:empty))~.gk-flesh .gx-fl-col{bottom:calc(var(--gx-eb) + min(47cqw,18em) + 3.4em)}
  ${TOUCH} .gk-flesh .gx-fl-top{top:calc(var(--gk-top-end,14em) + .6em);left:var(--gx-el);right:var(--gx-er)}
  ${TOUCH} .gk-flesh .gx-fl-bottom,${TOUCH} .gk-flesh:has(~.gk-hud .gk-bc>.gk-el:not(:empty)) .gx-fl-bottom,
  ${TOUCH} .gk-hud:has(.gk-bc>.gk-el:not(:empty))~.gk-flesh .gx-fl-bottom{bottom:calc(var(--gx-eb) + min(47cqw,18em));width:min(24em,92cqw)}
}
`;

const landscape = css`
@container (max-height:345px) and (min-aspect-ratio:1/1){
  ${TOUCH} .gk-hud{font-size:.9em;column-gap:.6em}
  ${TOUCH} .gk-ibtn{width:2.9em;height:2.9em}
  ${TOUCH} .gk-menu,${TOUCH} .gk-buttons{gap:.3em}
}
@container (max-height:400px) and (min-aspect-ratio:1/1){
  ${TOUCH} .gk-tc .gx-hint{max-width:min(24em,44cqw)}
  ${TOUCH} .gk-hud:has(~.gk-flesh .gx-fl-top>*) .gk-tc>.gk-el{visibility:hidden}
  ${TOUCH} .gk-flesh .gx-fl-top{top:calc(var(--gx-et) + var(--gk-small-bar,0em));left:var(--gk-card-l,24cqw);right:var(--gk-card-r,36cqw)}
  ${TOUCH} .gk-hud[data-bar="top"]:has(.gk-top .gk-menu)~.gk-flesh{--gk-small-bar:3.4em}
  ${TOUCH} .gk-flesh .gx-fl-col{top:14em;bottom:12.4em}
  ${TOUCH} [data-bar="top"] .gk-route,${TOUCH} [data-bar="top"] .gk-obj-next{display:none}
  ${TOUCH} .gk-weapon[data-form="readout"] .gk-weapon-name{display:none}
  ${TOUCH} .gk-tc:has(.gx-banner)>.gk-objective,${TOUCH} .gk-tc:has(.gx-banner)>.gk-hint{display:none}
  ${TOUCH} .gk-r .gx-banner-title{font-size:min(2em,4.4cqw)}
  ${TOUCH} .gk-r .gx-banner{max-width:44cqw;box-sizing:border-box}
  ${TOUCH} [data-open][data-bar="top"] .gk-tc{justify-self:start;max-width:42cqw}
  ${TOUCH} [data-open][data-bar="top"] .gx-banner-title{font-size:.9em}
  ${TOUCH} .gk-flesh .gx-ow-build{top:calc(var(--gk-tc-end,8em) + .4em);max-width:44cqw;font-size:.8em}
}
`;

const screens = css`
@container (max-height:345px){
  & .gx-ui[data-dead="band"] .gx-dead{background:linear-gradient(180deg,rgba(0,0,0,0) 22%,rgba(4,8,12,.88) 22%,rgba(4,8,12,.88) 78%,rgba(0,0,0,0) 78%)}
  & .gx-ui[data-dead="band"] .gx-dead::before{top:22%}
  & .gx-ui[data-dead="band"] .gx-dead::after{top:78%}
  & .gx-ui:has(.gx-ow-wheel) .gk-tc{visibility:hidden}
}
& .gx-ow-failed .gx-ow-choices{flex-direction:row}
@container (max-width:480px){
  & .gx-ui[data-title="brief"] .gx-title-body{width:100%;border-right:0;box-shadow:none;background:linear-gradient(180deg,rgba(8,13,18,.5),rgba(8,13,18,.9))}
  & .gx-ui[data-title="poster"] .gx-title-body,& .gx-ui[data-title="cinema"] .gx-title-body{max-width:88cqw}
  & .gx-ui[data-title="poster"] .gx-title-body{max-width:calc(100cqw - 1em);padding-right:var(--gx-er);box-sizing:border-box}
  & .gx-ui[data-pause] .gx-pause-cols{grid-template-columns:minmax(0,1fr);gap:1.2em}
  & .gx-ui[data-pause="drawer"] .gx-pause,& .gx-ui[data-pause="rail"] .gx-pause{width:min(27em,90cqw)}
  & .gx-ui[data-pause="veil"] .gx-pause{margin-inline:auto;width:88cqw}
  & .gx-ui[data-pause="book"] .gx-pause-cols>*{padding:0 .4em}
  & .gx-ui[data-pause="book"] .gx-pause-cols>*+*{border-left:0;border-top:.12em dashed rgba(74,52,28,.5);padding-top:1em}
  & .gx-ow-failed .gx-ow-choices{margin-left:0;width:100%}
  & .gx-ow-failed .gx-ow-choice{flex:1}
  & .gx-ui[data-wheel="cards"] .gx-ow-wheel{flex-wrap:wrap;justify-content:center}
  & .gx-ui[data-talk="comms"] .gx-dlg{width:auto;margin-right:var(--gx-er)}
}
`;

export const SMALL_CSS = portrait + landscape + screens;
