const css = String.raw;

const PLAIN = "background:none!important;border:0!important;box-shadow:none!important;clip-path:none!important;transform:none!important;border-radius:0!important";
const wide = (sel: string) => `& .gx-ui:not([data-kind="touch"]) ${sel}`;
const at = (place: string, sel: string) => `&[data-place="${place}"] .gx-ui:not([data-kind="touch"]) ${sel}`;

export const MADE_PLACES = css`
${at("bottom", ".gk-hud")}{--gk-bar-h:6.4em}
${at("bottom", ".gk-bottom")}{align-items:stretch;justify-content:flex-start;gap:0;padding:0 max(var(--gx-er),.6em) 0 max(var(--gx-el),.6em)}
${at("bottom", ".gk-bottom>.gk-el")}{${PLAIN};display:flex;flex-direction:column;justify-content:center;padding:.4em 1.2em!important;flex:0 1 auto}
${at("bottom", ".gk-bottom>.gk-el+.gk-el:not(:empty)")}{border-left:1px solid var(--m-line)!important}
${at("bottom", ".gk-bottom>.gk-health")}{flex-direction:row;align-items:center;gap:.8em}
${at("bottom", ".gk-bottom>.gk-power")}{min-width:18em}
${at("bottom", ".gk-bottom .gx-pw:has(.gz-dial)>.gx-pw-mark")}{display:none}
${at("bottom", ".gk-bottom .gx-pw:has(.gz-dial) .gx-pw-body")}{flex-direction:row-reverse;align-items:center;justify-content:flex-end;gap:.8em}
${at("bottom", ".gk-bottom .gx-pw:has(.gz-dial) .gx-pw-head")}{flex-direction:column;gap:.1em}
${at("bottom", ".gk-bottom .gx-pw:has(.gz-dial) .gx-pw-word")}{margin:0;padding:0}
${at("bottom", ".gk-bottom>.gk-money")}{overflow:visible}
${at("bottom", ".gk-bottom .gk-rise")}{left:auto!important;right:-1.6em!important;color:var(--m-good);background:none}
${at("bottom", ".gk-bottom>.gk-abilities")}{margin-left:auto}
${at("bottom", ".gk-bottom>.gk-weapon")}{margin-left:auto}
${at("bottom", ".gk-bottom .gz-dial")}{width:4.9em!important;height:4.9em!important}
${at("bottom", ".gk-bottom .gx-pw .gz-dial")}{width:4.9em!important;height:4.9em!important}
${at("bottom", ".gk-bottom .gz-tube")}{height:3.4em}

${at("top", ".gk-hud")}{--gk-bar-h:5em}
${at("top", ".gk-top")}{align-items:stretch;justify-content:flex-start;gap:0;padding:0 max(var(--gx-er),.6em) 0 max(var(--gx-el),.6em)}
${at("top", ".gk-top>.gk-el")}{${PLAIN};display:flex;flex-direction:column;justify-content:center;padding:.3em 1.2em!important}
${at("top", ".gk-top>.gk-el+.gk-el:not(:empty)")}{border-left:1px solid var(--m-line)!important}
${at("top", ".gk-top>.gk-power")}{min-width:18em}
${at("top", ".gk-top>.gk-counters")}{margin-left:auto}
${at("top", ".gk-top>.gk-money")}{margin-left:auto;flex-direction:row;align-items:center}
${at("top", ".gk-top>.gk-compass")}{flex:1 1 20em;width:auto;max-width:30em;margin:0 auto}
${at("top", ".gk-top .gz-dial")}{width:4em!important;height:4em!important}
${at("top", ".gk-top .gz-tube")}{height:2.8em}
${at("top", ".gk-top .gz-wave")}{height:1.7em!important}
${at("top", ".gk-top .gz-big")}{font-size:2.3em}

${at("left", ".gk-tl")}{left:0;top:0;width:clamp(16.5em,28cqw,20em);max-width:36cqw;gap:0;padding:calc(var(--gx-et) + .5em) 0 .6em;align-items:stretch}
${at("left", ".gk-tl>.gk-el")}{${PLAIN};padding:.55em 1em .55em max(1em,var(--gx-el))!important;width:100%;max-width:none}
${at("left", ".gk-tl>.gk-shape")}{padding:0 0 0 max(0em,calc(var(--gx-el) - .8em))!important}
${at("left", ".gk-tl>.gk-el+.gk-el:not(:empty)")}{border-top:1px solid var(--m-line)!important}
${at("left", ".gk-tl .sh-strip")}{width:100%}

${at("right", ".gk-tr")}{right:0;top:0;width:clamp(16.5em,28cqw,20em);max-width:36cqw;gap:0;padding:calc(var(--gx-et) + .5em) 0 .6em;align-items:stretch;text-align:left}
${at("right", ".gk-tr>.gk-el")}{${PLAIN};padding:.55em max(1em,var(--gx-er)) .55em 1em!important;width:100%;max-width:none}
${at("right", ".gk-tr>.gk-shape")}{padding:0!important}
${at("right", ".gk-tr>.gk-el+.gk-el:not(:empty)")}{border-top:1px solid var(--m-line)!important}
${at("right", ".gk-tr .sh-strip")}{width:100%}
${at("right", ".gk-tr .gx-counters")}{justify-content:flex-start}

${at("left", ".gk-tl :is(.gz-track,.gz-cells,.gz-string)")}{min-width:0;flex:1 1 0}
${at("right", ".gk-tr :is(.gz-track,.gz-cells,.gz-string)")}{min-width:0;flex:1 1 0}
${at("rim", ".gk-ml")}{left:0;top:50%;transform:translateY(-50%)}
${at("rim", ".gk-hud[data-open] .gk-ml")}{top:39%}
${at("rim", ".gk-hud[data-open] .gk-ml :is(.gz-tube,.gz-string,.gz-cells)")}{height:22cqh}
${at("rim", ".gk-hud[data-open]:has(.gk-wanted) .gk-ml")}{top:43%}
${at("rim", ".gk-mr")}{right:0;top:50%;transform:translateY(-50%)}
${at("rim", ".gk-ml>.gk-health")}{padding-left:max(.8em,calc(var(--gx-el)*.7));align-items:center}
${at("rim", ".gk-mr>.gk-power")}{padding-right:max(.8em,calc(var(--gx-er)*.7))}
${at("rim", ".gk-ml .gz.is-column,&[data-place='rim'] .gx-ui:not([data-kind='touch']) .gk-ml .gz.is-dial")}{flex-direction:column}
${at("rim", ".gk-ml .gz-tube")}{height:30cqh}
${at("rim", ".gk-ml .gz.is-thread,&[data-place='rim'] .gx-ui:not([data-kind='touch']) .gk-ml .gz.is-cells,&[data-place='rim'] .gx-ui:not([data-kind='touch']) .gk-ml .gz.is-bar")}{flex-direction:column-reverse}
${at("rim", ".gk-ml .gz-string")}{width:.9em;min-width:0;height:28cqh;flex:none}
${at("rim", ".gk-ml .gz-string::before")}{left:50%;right:auto;top:0;bottom:0;width:1px;height:auto}
${at("rim", ".gk-ml .gz-run")}{left:50%;top:auto;bottom:0;width:3px;height:calc(var(--f)*100%);margin:0 0 0 -1px}
${at("rim", ".gk-ml .gz-knot")}{left:50%;top:auto;bottom:calc(var(--f)*100%);margin:0 0 -.35em -.35em}
${at("rim", ".gk-ml .gz-cells")}{flex-direction:column-reverse;width:1.1em;height:28cqh;flex:none}
${at("rim", ".gk-ml .gz-cells i")}{width:100%;max-width:none;height:auto}
${at("rim", ".gk-mr .gx-pw")}{flex-direction:column;align-items:flex-end;text-align:right;max-width:9em}
${at("rim", ".gk-mr .gx-pw-head")}{flex-direction:column;align-items:flex-end;gap:.1em}
${at("rim", ".gk-mr .gx-pw-beat")}{min-width:8em}
${at("corners", ".gx-ui:not([data-kind=touch]) .gk-flesh")}{--gk-fl-colbottom:18em}
${at("rim", ".gk-mr>.gk-toasts")}{margin-right:var(--gx-er)}
${at("rim", ".gk-objective")}{text-align:center}
${at("rim", ".gk-objective .gk-obj-line")}{justify-content:center}

& :is(.gk-top,.gk-bottom)>.gk-counters .gx-counter{${PLAIN};padding:0!important}
${wide(".gk-hud[data-bar=\"bottom\"]~.sh-build")}{--gk-build:14em}
& .gx-ui[data-kind="touch"] .gk-hud[data-bar="top"]{--gk-bar-h:4.6em}
& .gx-ui[data-kind="touch"] .gk-top{gap:0;align-items:stretch;justify-content:flex-start}
& .gx-ui[data-kind="touch"] .gk-top>.gk-el{${PLAIN};display:flex;flex-direction:column;justify-content:center;padding:.25em .7em!important}
& .gx-ui[data-kind="touch"] .gk-top>.gk-menu,& .gx-ui[data-kind="touch"] .gk-top>.gk-money,& .gx-ui[data-kind="touch"] .gk-top>.gk-counters{flex-direction:row;align-items:center}
& .gx-ui[data-kind="touch"] .gk-top>.gk-menu{margin-left:auto}
& .gx-ui[data-kind="touch"] :is(.gk-gauge,.gx-pw) :is(.gz-track,.gz-cells,.gz-string){width:7em;min-width:0}
& .gx-ui[data-kind="touch"] .gk-gauge .gz-dial{width:4.2em!important;height:4.2em!important}
& .gx-ui[data-kind="touch"] .gk-gauge .gz-tube{height:3em}
& .gx-ui[data-kind="touch"] .gk-gauge .gz-wave{width:7em!important;height:1.7em!important}
& .gx-ui[data-kind="touch"] .gk-gauge .gz-big{font-size:2.2em}
& .gx-ui[data-kind="touch"] .gx-pw{font-size:.86em}
& .gx-ui[data-kind="touch"] .gx-pw-second,& .gx-ui[data-kind="touch"] .gk-health>.gk-k{display:none}
& .gx-ui[data-kind="touch"] .gk-bc{flex-direction:row;align-items:flex-end;justify-content:center;width:auto;max-width:34cqw;gap:.4em}
& .gx-ui[data-kind="touch"] .gk-bc>.gk-el{flex:none}
& .gx-ui[data-kind="touch"] .gk-bc .gk-weapon-btn{display:flex;gap:.5em}
& .gx-ui[data-kind="touch"] .gk-bc .gk-weapon-name,& .gx-ui[data-kind="touch"] .gk-bc .gk-vehicle-name{display:none}
& .gx-ui[data-kind="touch"] .gk-bc .gk-weapon-ico{order:-1;width:1.6em;height:1.6em}
& .gx-ui[data-kind="touch"] .gk-bc .gk-vehicle{align-items:center;gap:.5em}
& .gx-ui[data-kind="touch"] .gk-bc .gk-vehicle-info{min-width:3.4em}
& .gx-ui[data-kind="touch"] .gk-bc :is(.gk-mag,.gk-speed-n){font-size:1.35em;min-width:2ch}
@container (max-height:420px){&[data-place="left"] .gx-ui[data-kind="touch"] .gk-hud{--gk-map:5.6em}}
@container (max-aspect-ratio:1/1){& .gx-ui[data-kind="touch"] .gk-bc{max-width:92cqw}
&[data-place="left"] .gx-ui[data-kind="touch"] .gk-hud[data-open]{--gk-map:4.8em}
&[data-place="left"] .gx-ui[data-kind="touch"] .gk-hud[data-open]>.gk-tr{flex-wrap:nowrap;align-items:flex-start;justify-content:space-between}
&[data-place="left"] .gx-ui[data-kind="touch"] .gk-hud[data-open]>.gk-tr>.gk-menu{order:0;margin:0}}
`;
