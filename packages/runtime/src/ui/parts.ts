const css = String.raw;

const LINE = (share: number) => `color-mix(in srgb,currentColor ${share}%,transparent)`;

const gauges = css`
.gx-root .gx-ui{--p-ink:var(--gk-ink,var(--gx-ink));--p-dim:var(--gk-dim,var(--gx-ink-dim));--p-acc:var(--gk-accent,var(--gx-accent));--p-back:var(--gk-back,var(--gx-bar-back));
  --p-good:var(--gk-good,#62d88f);--p-bad:var(--gk-bad,#ff5a5a);--p-warn:var(--gk-warn,#ffbf47);--gz:var(--p-acc)}
.gx-root[data-kit="classic"]:is([data-theme="parchment"],[data-theme="cozy"]) .gx-ui{--p-good:#2f7a3c;--p-bad:#a8281f;--p-warn:#8a5a00}
.gz{display:flex;align-items:center;gap:.5em;min-width:0}
.gz-n{font-weight:700;line-height:1}
.gz-track{position:relative;display:block;flex:1;min-width:5em;height:.5em;background:var(--p-back);overflow:hidden}
.gz-fill,.gz-trail{position:absolute;inset:0 auto 0 0;width:calc(var(--f)*100%);display:block}
.gz-fill{background:var(--gz);transition:width .18s ease}
.gz-trail{background:var(--p-ink);opacity:.45;transition:width .6s ease .25s}
.gz-cells{display:flex;gap:2px;flex:1}
.gz-cells i{flex:1 1 .5em;min-width:.34em;max-width:1em;height:.8em;background:var(--p-back)}
.gz-cells i.is-on{background:var(--gz)}
.gz-units{gap:.3em;flex-wrap:wrap}
.gz-units i{width:.95em;height:.95em;box-sizing:border-box;border:.14em solid ${LINE(55)};display:block}
.gz-units i.is-on{background:var(--gz);border-color:var(--gz)}
.gz-units.is-dial i,.gz-units.is-thread i{border-radius:50%}
.gz-units.is-bar i{width:1.7em;height:.5em}
.gz-units.is-column i{width:.5em;height:1.3em}
.gz-units.is-cells i{height:1.1em;width:.8em}
.gz-units.is-pulse i{transform:rotate(45deg) scale(.8)}
.gz-dial{width:4.6em!important;height:4.6em!important;display:block;overflow:visible}
.gz-face{fill:var(--gz-face,rgba(0,0,0,.45));stroke:${LINE(40)};stroke-width:1.5}
.gz-back{fill:none;stroke:${LINE(28)};stroke-width:3}
.gz-dial .gz-danger{fill:none;stroke:var(--p-bad);stroke-width:4}
.gz-tick{stroke:currentColor;stroke-width:1.1;opacity:.6}
.gz-tick.is-long{stroke-width:2.2;opacity:1}
.gz-needle{stroke:var(--gz);stroke-width:3.2;stroke-linecap:round}
.gz-hub{fill:currentColor}
.gz-text{fill:currentColor;font-size:19px;font-weight:700}
.gz-wave{width:8em!important;height:2em!important;display:block}
.gz-wave .gz-line{fill:none;stroke:var(--gz);stroke-width:2;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.gz-wave .gz-back{stroke-width:1;vector-effect:non-scaling-stroke}
.gz-tube{position:relative;display:block;width:.9em;height:4.4em;background:var(--p-back);overflow:hidden}
.gz-level{position:absolute;left:0;right:0;bottom:0;height:calc(var(--f)*100%);background:var(--gz);transition:height .2s ease}
.gz-mark{position:absolute;right:0;width:45%;height:1px;background:currentColor;opacity:.6}
.gz-string{position:relative;display:block;flex:1;min-width:7em;height:.9em}
.gz-string::before{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:${LINE(45)}}
.gz-run{position:absolute;left:0;top:50%;height:3px;margin-top:-1px;width:calc(var(--f)*100%);background:var(--gz);transition:width .2s ease}
.gz-knot{position:absolute;top:50%;left:calc(var(--f)*100%);width:.7em;height:.7em;margin:-.35em 0 0 -.35em;border-radius:50%;background:var(--gz);transition:left .2s ease}
.gz.is-count{align-items:baseline;gap:.15em}
.gz-big{font-size:2.6em;line-height:.85;font-weight:700}
.gz-of{opacity:.75}
`;

const power = css`
.gx-pw{display:flex;align-items:center;gap:.6em;color:var(--p-ink);text-align:left;font-size:.92em;max-width:22em}
.gx-root:not([data-kit="made"],[data-kit="ghost"]) .gx-pw{padding:.35em .65em;background:var(--gx-chip-bg);border-radius:var(--gx-radius)}
.gx-root .gk-bottom .gx-pw{padding:0;background:none}
.gx-root[data-kit="ghost"] :is(.sh-strip,.sh-build),.gx-root[data-kit="diegetic"] :is(.sh-strip,.sh-build){--gx-chip-bg:rgba(8,10,14,.58)}
.gx-root[data-kit="diegetic"] .gx-pw{width:max-content;margin-left:3em;background:rgba(9,14,18,.78);text-shadow:none}
.gx-pw-mark{position:relative;flex:none;width:2em;height:2em;display:grid;place-items:center;border:1px solid ${LINE(45)};border-radius:50%}
.gx-pw-mark .gx-icon,.gk-el .gx-pw-mark svg{width:1.25em;height:1.25em}
.gx-pw.is-on .gx-pw-mark{background:var(--p-acc);border-color:var(--p-acc);color:var(--gx-accent-ink)}
.gx-pw.is-out .gx-pw-mark{opacity:.6;border-style:dashed}
.gx-pw-body{display:flex;flex-direction:column;gap:.28em;min-width:0;flex:1}
.gx-pw-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 .5em;min-width:0}
.gx-pw-name{font-weight:700;line-height:1.1;overflow-wrap:break-word}
.gx-pw-word{font-size:.84em;margin-left:auto;white-space:nowrap;color:var(--p-dim)}
.gx-pw.is-on .gx-pw-word{color:var(--p-acc);font-weight:700}
.gx-pw .gz-track{height:.42em}
.gx-pw.is-out .gz{--gz:var(--p-bad)}
.gx-pw .gz-dial{width:2.9em!important;height:2.9em!important}
.gx-pw .gz-tube{height:2.4em}
.gx-pw .gz-wave{height:1.4em!important}
.gx-pw-key{display:inline-flex;align-items:center;gap:.3em;flex:none}
.gx-pw-key small{font-size:.76em;color:var(--p-dim)}
.gx-pw-duel{display:flex;flex-direction:column;gap:.15em;font-size:.86em;color:var(--p-dim)}
.gx-pw-duel.is-open{color:var(--p-acc);font-weight:700}
.gx-pw-second{display:inline-flex;align-items:center;gap:.35em;font-size:.82em;color:var(--p-dim)}
.gx-pw-second .gx-icon{width:1.1em;height:1.1em}
.gx-pw-beat{position:relative;display:block;height:1.15em;min-width:9em;background:var(--p-back);overflow:hidden}
.gx-pw-lane{position:absolute;top:18%;bottom:18%;width:.32em;background:var(--p-ink);opacity:.85}
.gx-pw-lane.is-in{left:calc(var(--b)*50% - .16em)}
.gx-pw-lane.is-out{right:calc(var(--b)*50% - .16em)}
.gx-pw-gate{position:absolute;left:50%;top:0;bottom:0;width:1.5em;margin-left:-.75em;box-sizing:border-box;border:2px solid ${LINE(70)};border-block:0}
.gx-pw-beat.is-now .gx-pw-gate{background:var(--p-acc);border-color:var(--p-acc)}
.gx-pw-beat.is-now .gx-pw-lane{opacity:0}
`;

const strip = css`
.sh-strip{display:flex;flex-direction:column;align-items:stretch;gap:.35em;color:var(--p-ink);width:min(17em,100%);text-align:left}
.sh-open{display:flex;align-items:center;gap:.6em;width:100%;padding:.45em .65em;margin:0;background:var(--gx-chip-bg);border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;pointer-events:auto;border-radius:var(--gx-radius)}
.sh-open:hover,.sh-open:focus-visible{outline:2px solid var(--p-acc);outline-offset:1px}
.sh-mark{flex:none;display:grid;place-items:center}
.sh-mark .gx-icon{width:1.5em;height:1.5em}
.sh-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:.25em}
.sh-line{display:flex;align-items:baseline;gap:.5em;line-height:1.15;flex-wrap:wrap}
.sh-line small{font-weight:400;opacity:.8}
.sh-what{font-size:.88em}
.sh-small{font-size:.82em;color:var(--p-dim);line-height:1.2;display:flex;gap:.4em;align-items:center}
.sh-small .gx-icon{width:1em;height:1em}
.sh-next{justify-content:space-between}
.sh-time{font-size:1.5em;line-height:1}
.sh-time.is-low{color:var(--p-bad)}
.sh-alert{font-style:normal;font-weight:700;color:var(--p-bad)}
.sh-ready{font-style:normal;font-weight:700;color:var(--p-acc)}
.sh-steps{display:flex;gap:.25em}
.sh-steps i{flex:1;height:.28em;background:var(--p-back)}
.sh-steps i.is-done{background:currentColor;opacity:.7}
.sh-steps i.is-at{background:var(--p-acc)}
.sh-day{position:relative;display:block;height:1em}
.sh-day::before{content:"";position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:${LINE(35)}}
.sh-day-run{position:absolute;left:0;top:50%;height:2px;margin-top:-1px;width:calc(var(--t)*100%);background:var(--p-acc)}
.sh-day-now{position:absolute;left:calc(var(--t)*100%);top:0;bottom:0;width:2px;margin-left:-1px;background:var(--p-acc)}
.sh-day-mark{position:absolute;top:50%;width:.6em;height:.6em;margin:-.3em 0 0 -.3em;box-sizing:border-box;border:2px solid currentColor;transform:rotate(45deg);background:var(--gx-chip-bg)}
.sh-day-mark.is-saved{background:var(--p-good);border-color:var(--p-good)}
.sh-day-mark.is-happened{background:var(--p-bad);border-color:var(--p-bad)}
.sh-day-mark.is-next{border-color:var(--p-acc)}
.sh-heart{display:block;height:.5em;background:var(--p-back);overflow:hidden}
.sh-heart i{display:block;height:100%;background:var(--p-good);transition:width .25s ease}
.sh-heart.is-low i{background:var(--p-bad)}
.sh-key{flex:none}
.sh-go{pointer-events:auto;cursor:pointer;font:inherit;font-weight:700;color:var(--gx-accent-ink);background:var(--p-acc);border:0;border-radius:var(--gx-radius);padding:.4em .8em;box-sizing:border-box}
.sh-go:hover,.sh-go:focus-visible{outline:2px solid var(--p-ink);outline-offset:2px}
.sh-build{position:absolute;left:50%;bottom:calc(var(--gx-eb) + var(--gk-build,8.6em));transform:translateX(-50%);display:flex;flex-direction:column;gap:.4em;align-items:center;color:var(--p-ink);max-width:92cqw;pointer-events:auto}
.sh-build-k{background:var(--gx-chip-bg);padding:.15em .7em;font-weight:700;border-radius:var(--gx-radius)}
.sh-build-list{display:flex;gap:.45em;flex-wrap:wrap;justify-content:center}
.sh-build-item{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.1em .55em;align-items:start;width:15em;padding:.5em .65em;text-align:left;font:inherit;color:inherit;background:var(--gx-chip-bg);border:1px solid ${LINE(40)};border-radius:var(--gx-radius);cursor:pointer}
.sh-build-item:hover,.sh-build-item:focus-visible{outline:2px solid var(--p-acc)}
.sh-build-item[aria-disabled="true"]{border-style:dashed;color:var(--p-dim)}
.sh-build-n{font-weight:700;border:1px solid ${LINE(60)};padding:0 .4em}
.sh-build-t{display:flex;flex-direction:column}
.sh-build-t small{font-size:.8em;line-height:1.2;color:var(--p-dim)}
.sh-build-c{font-weight:700}
.sh-build-item[aria-disabled="true"] .sh-build-c{color:var(--p-bad)}
.sh-build-item .sh-build-c.is-whole{color:inherit;font-weight:400}
.sh-build[data-state="attack"] small{display:none}
.sh-build[data-state="attack"] .sh-build-item{width:auto;padding:.3em .6em}
.gx-ui:not([data-kind="touch"]) .sh-build-list:has(>:nth-child(5)){flex-wrap:nowrap}
.gx-ui:not([data-kind="touch"]) .sh-build:has(.sh-build-item:nth-child(5)){width:max-content}
.gx-ui:not([data-kind="touch"]) .sh-build-list:has(>:nth-child(5))>*{width:13em;flex:0 1 auto}
.gx-ui:not([data-kind="touch"]) .sh-build[data-state="attack"] .sh-build-item{width:auto;white-space:nowrap}
.gx-ui[data-kind="touch"] .sh-build{bottom:auto;top:calc(var(--gx-et) + 9.5em);font-size:.86em}
.gx-ui[data-kind="touch"] .sh-build{max-width:min(28em,46cqw)}
.gx-ui[data-kind="touch"] .sh-build-item{width:12em}
.gx-ui[data-kind="touch"] .sh-build-t small{display:none}
.gx-ui[data-kind="touch"] .sh-build:has(.sh-build-item:nth-child(5)){width:max-content}
.gx-ui[data-kind="touch"] .sh-build-list:has(>:nth-child(5)) .sh-build-item{width:10.4em;padding:.4em .5em;gap:.1em .4em}
.gx-ui[data-kind="touch"] .sh-strip{width:min(14em,100%);font-size:.92em}
.gx-ui[data-now="dialogue"] .sh-go{display:none}
.gx-ui[data-kind="touch"]:has(.sh-build) :is(.gk-hint,.gk-toasts,.gk-bark,.gk-banner,.gk-objective,.gx-quests){display:none}
.gx-root[data-kit="classic"] .gx-tr:has(.sh-strip){max-width:58cqw}
.gx-root[data-kit="classic"] .gx-tr>.sh-strip{min-width:13em}
@container (max-aspect-ratio:3/4){
  .gx-root[data-kit="classic"] .gx-ui[data-kind="touch"] .gx-tr{flex-wrap:wrap;justify-content:flex-end}
  .gx-root[data-kit="classic"] .gx-ui[data-kind="touch"] .gx-tr>.sh-strip{order:9}
}
@container (max-aspect-ratio:1/1){
  .gx-ui[data-kind="touch"] .sh-build{top:auto;bottom:calc(var(--gx-eb) + min(56cqw,22em))}
  .gx-ui[data-kind="touch"] .sh-build{max-width:92cqw}
  .gx-ui[data-kind="touch"] .sh-build-item{width:min(20em,86cqw)}
}
`;

const board = css`
.sb-board{width:min(66em,95cqw)!important;max-width:none!important;max-height:min(94cqh,54em);display:flex;flex-direction:column;gap:.8em}
.sb-board .gx-modal-head{align-items:center;gap:.6em 1em;flex-wrap:wrap}
.sb-tabs{display:flex;gap:.4em;margin-left:auto;flex-wrap:wrap}
.sb-tab{font:inherit;color:inherit;background:none;border:1px solid ${LINE(35)};border-radius:var(--gx-btn-radius);padding:.3em .8em;cursor:pointer;display:inline-flex;gap:.4em;align-items:center;min-height:2.3em}
.sb-tab .gx-icon{width:1em;height:1em}
.sb-tab.is-on{background:var(--gx-accent);color:var(--gx-accent-ink);border-color:var(--gx-accent)}
.sb-tab:focus,.sb-tab:hover{outline:2px solid currentColor;outline-offset:1px}
.sb-page{min-height:0;overflow:auto;overscroll-behavior:contain;padding:.2em}
.sb-h{font:inherit;font-weight:700;font-size:.92em;margin:0 0 .5em}
.sb-note{margin:.6em 0 0;font-size:.92em;opacity:.85}
.sb-note.is-bad{color:var(--p-bad);opacity:1;font-weight:700}
.sb-heist{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:1em 1.6em;grid-template-areas:"steps steps" "ways intel"}
.sb-ways{grid-area:ways}
.sb-intel{grid-area:intel}
.sb-steps{grid-area:steps;list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.5em}
.sb-steps li{display:flex;gap:.5em;align-items:center;border-top:3px solid ${LINE(28)};padding-top:.4em;line-height:1.15;opacity:.75}
.sb-steps li i{font-style:normal;font-weight:700}
.sb-steps li.is-done{border-top-color:currentColor}
.sb-steps li.is-at{border-top-color:var(--gx-accent);opacity:1;font-weight:700}
.sb-way-list{display:flex;flex-direction:column;gap:.5em}
.sb-way{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.8em;align-items:center;text-align:left;font:inherit;color:inherit;background:${LINE(5)};border:1px solid ${LINE(35)};border-radius:var(--gx-radius);padding:.7em .9em;cursor:pointer}
.sb-way b{display:block;line-height:1.2}
.sb-way small{display:block;font-size:.88em;line-height:1.3;opacity:.85}
.sb-way-n{font-size:1.5em;font-weight:700;min-width:1.2em;text-align:center}
.sb-way.is-on{border-color:var(--gx-accent);box-shadow:inset .3em 0 0 var(--gx-accent)}
.sb-way:focus,.sb-way:hover{outline:2px solid var(--gx-accent);outline-offset:1px}
.sb-way[aria-disabled="true"]{cursor:default;border-style:dashed}
.sb-way .gx-icon{width:1.4em;height:1.4em;color:var(--gx-accent)}
.sb-intel ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.55em}
.sb-intel li{display:flex;flex-direction:column;gap:.1em;padding-left:.8em;border-left:3px solid var(--gx-accent);line-height:1.3}
.sb-intel li span{font-size:.92em}
.sb-intel li.is-blank{border-left-color:${LINE(25)}}
.sb-intel li.is-blank b{font-weight:400;opacity:.8}
.sb-redact{display:block;height:.8em;width:70%;background:repeating-linear-gradient(90deg,${LINE(22)} 0 2.4em,transparent 2.4em 2.8em)}
.sb-clock{display:flex;flex-direction:column;gap:1em}
.sb-clock-top{display:flex;align-items:baseline;gap:.7em}
.sb-clock-top b{font-size:3.2em;line-height:1}
.sb-clock>.sh-day{height:1.6em;margin:0 .6em}
.sb-moments{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(12em,100%),1fr));gap:.6em}
.sb-moments li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.1em .6em;align-items:center;padding:.6em .7em;border:1px solid ${LINE(28)};border-radius:var(--gx-radius)}
.sb-moments li>i{grid-row:1/3;width:1.7em;height:1.7em;display:grid;place-items:center;border:2px solid ${LINE(45)};border-radius:50%}
.sb-moments li>i .gx-icon{width:1em;height:1em}
.sb-moments li b{line-height:1.2}
.sb-moments li>span{font-size:.88em;opacity:.85}
.sb-moments .is-saved>i{border-color:var(--p-good);color:var(--p-good)}
.sb-moments .is-happened>i{border-color:var(--p-bad);color:var(--p-bad)}
.sb-moments .is-happened b{text-decoration:line-through}
.sb-moments .is-next{border-color:var(--gx-accent);box-shadow:inset 0 .22em 0 var(--gx-accent)}
.sb-case{position:relative;display:flex;flex-direction:column;gap:1em}
.sb-question{margin:0;font-size:1.25em;line-height:1.2;font-weight:700;text-align:center;text-wrap:balance}
.sb-strings{position:absolute;inset:0;width:100%!important;height:100%!important;pointer-events:none;overflow:visible;z-index:2}
.sb-strings g{stroke:var(--p-bad);fill:var(--p-bad);opacity:.5}
.sb-strings line{stroke-width:1.6}
.sb-strings .is-clear{stroke:currentColor;fill:currentColor}
.sb-strings .is-clear line{stroke-dasharray:3 5}
.sb-strings .is-lit{opacity:1}
.sb-strings .is-lit line{stroke-width:2.6}
.sb-suspects{display:flex;justify-content:center;gap:1em;flex-wrap:wrap}
.sb-suspect{width:7.6em;display:flex;flex-direction:column;align-items:center;gap:.15em;font:inherit;color:inherit;text-align:center;background:${LINE(5)};border:1px solid ${LINE(30)};border-radius:var(--gx-radius);padding:.5em;cursor:pointer;line-height:1.15}
.sb-suspect small{font-size:.86em;opacity:.85}
.sb-suspect.is-cleared .sb-face{opacity:.4;filter:grayscale(1)}
.sb-suspect.is-cleared b{text-decoration:line-through}
.sb-suspect.is-on{border-color:var(--gx-accent);box-shadow:0 0 0 2px var(--gx-accent)}
.sb-suspect:focus,.sb-suspect:hover{outline:2px solid currentColor;outline-offset:3px}
.sb-face{display:block;width:4.6em;height:4.6em;flex:none}
.sb-face .gx-portrait{width:100%!important;height:100%!important;font-size:1em}
.sb-face .gx-portrait.is-initial{font-size:1.8em}
.sb-clues{list-style:none;margin:2.6em 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(12em,100%),1fr));gap:.8em}
.sb-clues li{display:flex;flex-direction:column;gap:.25em;padding:.7em .8em;background:var(--sb-card,${LINE(7)});border:1px solid ${LINE(26)};border-radius:var(--gx-radius);line-height:1.3;transition:opacity .15s}
.sb-clues li span{font-size:.92em}
.sb-clues li em{font-style:normal;font-size:.86em;font-weight:700;color:var(--p-bad)}
.sb-clues li em.is-clear{color:var(--p-good)}
.sb-clues li.is-dim{opacity:.62}
.sb-clues li.is-lit{border-color:var(--gx-accent)}
.sb-accuse{display:flex;gap:.6em 1em;align-items:center;justify-content:center;flex-wrap:wrap;border-top:1px solid ${LINE(28)};padding-top:.8em}
.sb-accuse p{margin:0}
.sb-hold{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);grid-template-areas:"top top" "coming ground" "menu ground";grid-template-rows:auto auto 1fr;gap:.9em 1.6em}
.sb-ground{grid-area:ground;display:flex;flex-direction:column;gap:.5em;min-height:0}
.sb-key{margin:0;display:flex;flex-wrap:wrap;gap:.2em 1.2em;font-size:.88em;color:var(--p-bad)}
.sb-key span{display:flex;align-items:center;gap:.4em}
.sb-key .is-heart{color:var(--p-ink)}
.sb-key .is-heart .gx-icon{color:var(--gx-accent)}
.sb-key .gx-icon{width:1.2em;height:1.2em}
.sb-hold-top{grid-area:top;display:flex;gap:1.2em;align-items:center}
.sb-hold-top .sh-heart{flex:1;height:.8em}
.sb-sure{display:flex;flex-wrap:wrap;gap:.6em;margin-top:.8em}
.sb-pads.is-flat{flex:none;height:12em;min-height:0}
.sb-heart{position:absolute;transform:translate(-50%,-50%);color:var(--gx-accent)}
.sb-heart .gx-icon{width:2em;height:2em}
.sb-pads{position:relative;flex:1;min-height:16em;border:1px solid ${LINE(28)};background:repeating-linear-gradient(0deg,${LINE(7)} 0 1px,transparent 1px 2em),repeating-linear-gradient(90deg,${LINE(7)} 0 1px,transparent 1px 2em)}
.sb-pad{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:.2em}
.sb-pad i{position:relative;width:1.8em;height:1.8em;border:2px dashed ${LINE(60)};box-sizing:border-box;overflow:hidden}
.sb-pad i::after{content:"";position:absolute;left:0;right:0;bottom:0;height:calc(var(--h)*100%);background:currentColor;opacity:.55}
.sb-pad.is-built i{border-style:solid;border-color:currentColor}
.sb-pad.is-at i{border-color:var(--gx-accent);box-shadow:0 0 0 .25em color-mix(in srgb,var(--gx-accent) 35%,transparent)}
.sb-needs{color:var(--p-bad)}
.sb-coming{grid-area:coming;margin:0;font-weight:700;line-height:1.35}
.sb-from{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:.1em;color:var(--p-bad)}
.sb-from .gx-icon{width:1.3em;height:1.3em}
.sb-pad small{font-size:.8em;white-space:nowrap}
.sb-menu{grid-area:menu;display:flex;flex-direction:column;gap:.5em}
.sb-people{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(19em,1fr));gap:.7em 1.4em}
.sb-people li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.2em .9em;align-items:center;padding:.5em 0;border-bottom:1px solid ${LINE(22)}}
.sb-people .sb-face{grid-row:1/3;width:3.8em;height:3.8em}
.sb-person{display:flex;flex-direction:column;line-height:1.25}
.sb-person small{opacity:.85}
.sb-regard{display:flex;gap:.25em;height:.4em}
.sb-regard i{flex:1;background:${LINE(18)}}
.sb-regard i.is-at{background:var(--gx-accent)}
.is-hates .sb-regard i.is-at,.is-cold .sb-regard i.is-at{background:var(--p-bad)}
.is-gone .sb-face{filter:grayscale(1);opacity:.45}
.is-gone b{text-decoration:line-through}
.en-why{list-style:none;margin:.2em 0;padding:0;display:flex;flex-direction:column;gap:.35em;line-height:1.35}
.gx-end .en-why li{opacity:.9}
.en-others{margin:.2em 0;font-size:.9em;opacity:.8}
@container (max-width:640px){
  .sb-heist{grid-template-columns:minmax(0,1fr);grid-template-areas:"steps" "ways" "intel"}
  .sb-steps{grid-template-columns:repeat(2,minmax(0,1fr))}
  .sb-hold{grid-template-columns:minmax(0,1fr);grid-template-areas:"top" "coming" "ground" "menu";grid-template-rows:auto}
  .sb-hold.is-at{grid-template-areas:"top" "coming" "menu" "ground"}
  .sb-suspects{padding:3px}
  .sb-hold-top{flex-wrap:wrap}
  .sb-suspects{display:grid;grid-template-columns:repeat(auto-fit,minmax(4em,1fr));gap:.5em}
  .sb-suspect{width:auto;min-width:0;font-size:.9em;padding:.4em .15em}
  .sb-suspect b{overflow-wrap:anywhere}
  .sb-face{width:3.3em;height:3.3em}
  .sb-pads{min-height:12em}
}
@container (max-height:420px){.gx-dlg.is-thing .gx-dlg-choices:has(>:nth-child(5)){display:grid;grid-template-columns:1fr 1fr}.sb-board{font-size:.84em}.sb-face{width:3.4em;height:3.4em}.sb-pads{min-height:10em}}
`;

export const PARTS_CSS = gauges + power + strip + board;
