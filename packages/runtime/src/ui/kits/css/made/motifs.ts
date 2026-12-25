import type { HudMotif } from "@gen/spec";
import { HAZARD } from "./surfaces";

const css = String.raw;
const m = (id: HudMotif, sel: string) => sel.split(",").map((s) => `&[data-motif="${id}"] ${s.trim()}`).join(",");

const instrument = css`
${m("instrument", ".md-screws i")}{position:absolute;width:.5em;height:.5em;border-radius:50%;background:linear-gradient(45deg,var(--m-sunk) 42%,var(--m-ink) 42% 56%,var(--m-sunk) 56%);opacity:.75;box-shadow:0 0 0 1px var(--m-line)}
${m("instrument", ".md-screws [data-c=a]")}{left:.35em;top:.35em}
${m("instrument", ".md-screws [data-c=b]")}{right:.35em;top:.35em;rotate:40deg}
${m("instrument", ".md-screws [data-c=c]")}{left:.35em;bottom:.35em;rotate:80deg}
${m("instrument", ".md-screws [data-c=d]")}{right:.35em;bottom:.35em;rotate:15deg}
${m("instrument", ".gk-health .md-screws")}{display:none}
${m("instrument", ".gx-modal,.gx-dlg-box")}{padding:1.5em 1.8em}
${m("instrument", ".md-bezel")}{position:absolute;width:13em;height:13em;right:-4em;top:-5em;opacity:.18}
${m("instrument", ".gx-modal")}{overflow-x:hidden}
${m("instrument", ".md-bezel circle,.md-bezel path")}{fill:none;stroke:var(--m-ink);stroke-width:1.2}
${m("instrument", ".md-bezel line")}{stroke:var(--m-ink);stroke-width:.7}
${m("instrument", ".md-bezel .is-long")}{stroke-width:1.5}
${m("instrument", ".md-bezel .md-bezel-arc,.md-bezel .md-bezel-needle")}{stroke:var(--m-accent);stroke-width:2.4}
${m("instrument", ".mo-panel")}{display:flex;flex-direction:column;gap:.3em}
${m("instrument", ".mo-lamp")}{display:flex;align-items:center;gap:.5em}
${m("instrument", ".mo-lamp>i")}{width:.7em;height:.7em;border-radius:50%;background:var(--m-accent);box-shadow:0 0 .5em var(--m-accent),inset 0 0 0 1px var(--m-sunk)}
${m("instrument", ".mo-lights")}{display:flex;gap:.35em}
${m("instrument", ".mo-lights i")}{width:.75em;height:.75em;border-radius:50%;background:var(--m-sunk);box-shadow:inset 0 0 0 1px var(--m-line)}
${m("instrument", ".mo-lights i.is-on")}{background:var(--m-accent)}
${m("instrument", ".mb-marks")}{display:flex;justify-content:space-between;height:.4em;margin-top:-.2em}
${m("instrument", ".mb-marks i")}{width:1px;height:100%;background:var(--m-ink);opacity:.7}
${m("instrument", ".mb-marks i:nth-child(5n+1)")}{width:2px;height:150%}
${m("instrument", ".mt-console")}{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);align-items:center;gap:4cqw;padding:5cqh 6cqw;background:radial-gradient(circle at 26% 50%,var(--m-lift),var(--m-paper) 60%)}
${m("instrument", ".mt-port")}{position:relative;width:min(40cqw,76cqh);aspect-ratio:1;justify-self:center;border-radius:50%;overflow:visible}
${m("instrument", ".mt-port .gx-title-art")}{position:absolute;inset:9%;width:82%;height:82%;object-fit:cover;border-radius:50%}
${m("instrument", ".mt-port .md-bezel")}{position:absolute;inset:0;width:100%;height:100%;opacity:1}
${m("instrument", ".mt-port .md-bezel .md-bezel-needle,.mt-port .md-bezel .md-bezel-hub,.mt-port .md-bezel .md-bezel-arc")}{display:none}
${m("instrument", ".mt-port .md-bezel .md-bezel-rim")}{stroke-width:3.4;stroke:var(--m-line)}
${m("instrument", ".mt-nameplate")}{display:flex;flex-direction:column;gap:1em;max-width:32em}
${m("instrument", ".me-panel")}{display:grid;grid-template-columns:minmax(8em,14em) minmax(0,1fr);gap:2em;align-items:center;width:min(58em,100%)}
${m("instrument", ".me-panel>.md-bezel")}{position:static;width:100%;height:auto;aspect-ratio:1;opacity:1}
${m("instrument", ".me-read")}{display:flex;flex-direction:column;gap:.9em}
${m("instrument", ".gx-dead")}{background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--m-paper) 88%,transparent) 0 32cqmin,var(--m-paper) 60cqmin)}
${m("instrument", ".gx-dead-title")}{font-size:min(2.4em,5.6cqmin)}
${m("instrument", ".gx-dead-sub")}{max-width:min(24em,58cqmin)}
${m("instrument", ".gx-dead .md-bezel")}{left:50%;top:50%;right:auto;width:84cqmin;height:84cqmin;translate:-50% -50%;opacity:.3}
${m("instrument", ".gx-dead .md-bezel-needle,.gx-dead .md-bezel-hub")}{display:none}
${m("instrument", ".gx-dead .md-screws")}{display:none}
`;

const blueprint = css`
${m("blueprint", ".md-crosses i")}{position:absolute;width:1em;height:1em;background:linear-gradient(var(--m-ink),var(--m-ink)) 50% 0/1px 100% no-repeat,linear-gradient(var(--m-ink),var(--m-ink)) 0 50%/100% 1px no-repeat}
${m("blueprint", ".md-crosses [data-c=a]")}{left:-.5em;top:-.5em}
${m("blueprint", ".md-crosses [data-c=b]")}{right:-.5em;top:-.5em}
${m("blueprint", ".md-crosses [data-c=c]")}{left:-.5em;bottom:-.5em}
${m("blueprint", ".md-crosses [data-c=d]")}{right:-.5em;bottom:-.5em}
${m("blueprint", ".gx-modal .md-crosses i")}{margin:.9em}
${m("blueprint", ".md-measure")}{display:flex;align-items:center;gap:0}
${m("blueprint", ".md-measure b")}{flex:1;height:1px;background:var(--m-ink)}
${m("blueprint", ".md-measure i")}{width:1px;height:.6em;background:var(--m-ink)}
${m("blueprint", ".md-dress .md-measure")}{display:none}
${m("blueprint", ".gk-health .gz-cells i")}{background:none;box-shadow:inset 0 0 0 1px var(--m-line)}
${m("blueprint", ".gk-health .gz-cells i.is-on")}{background:repeating-linear-gradient(135deg,var(--m-accent) 0 2px,transparent 2px 4px);box-shadow:inset 0 0 0 1px var(--m-accent)}
${m("blueprint", ".gz-track")}{background:none;box-shadow:inset 0 0 0 1px var(--m-line)}
${m("blueprint", ".gz-fill")}{background:repeating-linear-gradient(135deg,var(--gz) 0 3px,transparent 3px 5px)}
${m("blueprint", ".gk-objective")}{padding:0!important}
${m("blueprint", ".mo-sheet")}{position:relative;display:flex;flex-direction:column}
${m("blueprint", ".mo-cells")}{display:flex;border-bottom:1px solid var(--m-line)}
${m("blueprint", ".mo-cells>*")}{padding:.25em .7em;border-right:1px solid var(--m-line)}
${m("blueprint", ".mo-cells>*:last-child")}{border-right:0}
${m("blueprint", ".mo-scale")}{display:flex;align-items:center;gap:.5em;flex:1}
${m("blueprint", ".mo-scale .md-measure")}{flex:1;min-width:3em}
${m("blueprint", ".mo-sheet>.gk-obj-line")}{padding:.5em .7em}
${m("blueprint", ".mo-sheet>:is(.gk-obj-why,.gk-obj-fails,.gk-obj-sides,.gk-obj-more)")}{padding:0 .7em .45em;margin:0}
${m("blueprint", ".mo-boxes")}{display:flex;gap:-1px;padding:0 .7em .6em}
${m("blueprint", ".mo-boxes i")}{width:1em;height:1em;border:1px solid var(--m-ink);margin-right:-1px}
${m("blueprint", ".mo-boxes i.is-on")}{background:var(--m-accent)}
${m("blueprint", ".mb-part")}{padding:.6em .9em}
${m("blueprint", ".mb-part .gz-cells i")}{height:1.2em;background:none;box-shadow:inset 0 0 0 1px var(--m-ink)}
${m("blueprint", ".mb-part .gz-cells i.is-on")}{background:var(--m-bad)}
${m("blueprint", ".mb-lead")}{width:1px;height:.6em;background:var(--m-ink);margin:-.3em 0 -.3em .4em}
${m("blueprint", ".gx-title>.gx-title-art")}{filter:grayscale(1) contrast(1.35);mix-blend-mode:luminosity;opacity:.3}
${m("blueprint", ".mt-drawing")}{position:absolute;inset:3cqmin;border:1px solid var(--m-ink);background:linear-gradient(color-mix(in srgb,var(--m-ink) 10%,transparent) 1px,transparent 1px) 0 0/2.4em 2.4em,linear-gradient(90deg,color-mix(in srgb,var(--m-ink) 10%,transparent) 1px,transparent 1px) 0 0/2.4em 2.4em;display:flex;flex-direction:column;justify-content:space-between;padding:4.4em 0 0 4.6em}
${m("blueprint", ".mt-drawing>.md-measure.is-top")}{position:absolute;left:4.6em;right:2em;top:2em}
${m("blueprint", ".mt-drawing>.md-measure.is-left")}{position:absolute;left:2em;top:4.4em;height:60%;flex-direction:column}
${m("blueprint", ".mt-drawing>.is-left b")}{width:1px;height:auto}
${m("blueprint", ".mt-drawing>.is-left i")}{width:.6em;height:1px}
${m("blueprint", ".mt-drawing .gx-title-name")}{font-size:clamp(2.2em,12cqmin,7em);max-width:14ch}
${m("blueprint", ".mt-block")}{align-self:flex-end;width:min(36em,92cqw);background:var(--m-paper);display:grid;grid-template-columns:minmax(0,1fr) auto;border:1px solid var(--m-ink);border-right:0;border-bottom:0}
${m("blueprint", ".mt-cell")}{padding:.7em 1em;border-top:1px solid var(--m-line);border-right:1px solid var(--m-line);display:flex;align-items:center}
${m("blueprint", ".gx-pause .md-crosses,.gx-help .md-crosses")}{display:none}
${m("blueprint", ".mt-cell .gx-title-goal")}{align-items:flex-start}
${m("blueprint", ".mt-cell.is-wide")}{grid-column:1/-1}
${m("blueprint", ".mt-cell.is-wide:has(>.gx-title-tag:only-child):empty,.mt-cell:empty")}{display:none}
${m("blueprint", ".mt-cell.is-go")}{padding:0}
${m("blueprint", ".mt-cell.is-go .gx-prompt")}{align-self:stretch;height:100%}
${m("blueprint", ".mt-cell.is-go:has(.gx-ow-titlemenu)")}{grid-column:1/-1;padding:.7em 1em}
${m("blueprint", ".gx-pause,.gx-help")}{display:grid;grid-template-columns:minmax(0,1fr) minmax(12em,18em);width:min(70em,94cqw);max-width:none;gap:1em 2em}
${m("blueprint", ".gx-pause>*:not(.gx-modal-head),.gx-help>*:not(.gx-modal-head)")}{grid-column:1/-1}
${m("blueprint", ".gx-pause>.gx-modal-head,.gx-help>.gx-modal-head")}{grid-column:2;grid-row:9;border:1px solid var(--m-ink);padding:.6em .9em;margin:0 -1.5em -1.4em 0}
${m("blueprint", ".gx-pause>.gx-modal-head .gx-modal-title,.gx-help>.gx-modal-head .gx-modal-title")}{font-size:1.5em}
${m("blueprint", ".me-two .en-why")}{margin-top:.9em}
${m("blueprint", ".me-two")}{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:1.6em}
${m("blueprint", ".me-table .en-stats")}{grid-template-columns:1fr;gap:0}
${m("blueprint", ".me-table .en-stats>div")}{flex-direction:row;justify-content:space-between;align-items:baseline;border:1px solid var(--m-line);margin-top:-1px;padding:.3em .7em}
${m("blueprint", ".me-table .en-stats dd")}{font-size:1.1em}
${m("blueprint", ".gx-dead")}{align-items:flex-start;text-align:left;padding-left:12cqw;background:linear-gradient(color-mix(in srgb,var(--m-ink) 9%,transparent) 1px,transparent 1px) 0 0/2.4em 2.4em,linear-gradient(90deg,color-mix(in srgb,var(--m-ink) 9%,transparent) 1px,transparent 1px) 0 0/2.4em 2.4em,color-mix(in srgb,var(--m-paper) 90%,transparent)}
${m("blueprint", ".gx-dead-title")}{border-bottom:1px solid var(--m-ink);padding-bottom:.2em}
${m("blueprint", ".gx-dlg-name")}{left:0;top:0;transform:translateY(-100%);background:var(--m-paper);color:var(--m-ink);border:1px solid var(--m-ink);border-bottom:0}
`;

const dossier = css`
${m("dossier", ".md-holes")}{position:absolute;left:.7em;top:0;bottom:0;display:flex;flex-direction:column;justify-content:space-around}
${m("dossier", ".md-holes i")}{width:.8em;height:.8em;border-radius:50%;background:rgba(0,0,0,.5);box-shadow:inset 0 .12em .2em rgba(0,0,0,.6)}
${m("dossier", ".gk-health .md-holes,.gx-dead .md-holes")}{display:none}
${m("dossier", ".gx-modal")}{padding:2em 2em 1.6em 3em}
${m("dossier", ".md-clip")}{position:absolute;right:2em;top:-1.1em;width:1.7em;height:4.2em;overflow:visible}
${m("dossier", ".md-clip path")}{fill:none;stroke:color-mix(in srgb,var(--m-ink) 60%,#9aa3ab);stroke-width:2.4;stroke-linecap:round}
${m("dossier", ".gx-modal>.md-dress .md-clip")}{top:.2em}
${m("dossier", ".gk-objective")}{padding:0!important;margin-top:1.5em;rotate:.5deg}
${m("dossier", ".mo-card")}{padding:.65em .9em .7em;display:flex;flex-direction:column;gap:.25em;border-top:2px solid var(--m-accent)}
${m("dossier", ".mo-tab")}{position:absolute;left:0;bottom:100%;margin-bottom:2px;background:var(--m-paper);color:var(--m-ink);padding:.25em 1.4em .2em .9em;clip-path:polygon(0 0,calc(100% - .8em) 0,100% 100%,0 100%);max-width:100%;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;font-weight:700}
${m("dossier", ".mo-foot")}{display:flex;align-items:center;gap:.7em}
${m("dossier", ".mo-foot:empty")}{display:none}
${m("dossier", ".mo-stamp")}{border:2px solid var(--m-acc);color:var(--m-acc);padding:.05em .5em;font-weight:700;rotate:-3deg}
${m("dossier", ".gx-banner")}{rotate:-1deg;border-left:0!important;border-top:.3em solid var(--m-accent)!important;padding:.6em 1.6em!important}
${m("dossier", ".mb-label")}{position:relative;padding:0;background:none!important;box-shadow:none!important;align-items:stretch;border:0!important}
${m("dossier", ".mb-strip")}{align-self:flex-start;background:var(--m-ink);color:var(--m-paper);display:flex;gap:.8em;align-items:baseline;padding:.25em .8em}
${m("dossier", ".mb-strip>*")}{color:var(--m-paper)!important}
${m("dossier", ".mb-label .mb-pips")}{position:absolute;right:0;top:.6em;filter:none}
${m("dossier", ".mb-label .mb-pips i")}{border-color:var(--m-paper);background:var(--m-ink)}
${m("dossier", ".mb-label .mb-pips i.is-on")}{background:var(--m-paper)}
${m("dossier", ".mb-label .gz-track")}{background:var(--m-paper);height:.9em}
${m("dossier", ".gx-title")}{background:color-mix(in srgb,var(--m-ink) 82%,#3a2a1a)!important}
${m("dossier", ".gx-title>.gx-title-art")}{display:none}
${m("dossier", ".mt-folder")}{position:absolute;inset:9cqh 7cqw 7cqh;background:var(--m-paper);box-shadow:.6em .8em 0 -.1em var(--m-sunk),0 1.6em 4em rgba(0,0,0,.6);display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:4cqw;align-items:center;padding:4cqh 4cqw}
${m("dossier", ".mt-foldertab")}{position:absolute;left:0;bottom:100%;background:var(--m-paper);padding:.5em 3em .3em 1.4em;clip-path:polygon(0 0,calc(100% - 1.6em) 0,100% 100%,0 100%);font-weight:700;color:var(--m-ink)}
${m("dossier", ".mt-photo")}{position:relative;margin:0;rotate:-2.4deg;background:#f6f3ec;padding:.8em .8em 2.6em;box-shadow:.2em .5em 1.2em rgba(0,0,0,.45);aspect-ratio:1.05;max-height:66cqh}
${m("dossier", ".mt-photo .gx-title-art")}{position:relative;inset:auto;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.15) sepia(.15);display:block}
${m("dossier", ".mt-photo .md-clip")}{left:18%;right:auto;z-index:2;top:-1.4em}
${m("dossier", ".mt-typed")}{display:flex;flex-direction:column;gap:.9em;min-width:0}
${m("dossier", ".mt-typed .gx-title-name")}{border-bottom:2px solid var(--m-ink);padding-bottom:.2em}
${m("dossier", ".gx-scrim:has(.gx-pause),.gx-scrim:has(.gx-help)")}{justify-content:flex-start;padding-left:max(6cqw,var(--gx-el))}
${m("dossier", ".gx-pause,.gx-help")}{rotate:-.5deg;width:min(54em,92cqw)}
${m("dossier", ".gx-pause .gx-btn")}{padding-left:.2em}
${m("dossier", ".me-report")}{rotate:-.5deg;padding:2.4em 2.6em 2em}
${m("dossier", ".me-stamp")}{position:absolute;right:2.2em;top:2em;border:.18em solid var(--m-acc);color:var(--m-acc);font-weight:800;font-size:1.7em;padding:.1em .6em;rotate:9deg}
${m("dossier", ".me-stamp.is-lost")}{border-color:var(--m-bad);color:var(--m-bad)}
${m("dossier", ".me-report .gx-end-title")}{max-width:calc(100% - 7em)}
${m("dossier", ".gx-dead")}{background:color-mix(in srgb,#17120c 72%,transparent)}
${m("dossier", ".gx-dead>.md-dress")}{inset:auto;width:min(40em,88cqw);height:min(24em,74cqh);background:var(--m-paper);box-shadow:.4em .7em 2em rgba(0,0,0,.6);rotate:-1.4deg;z-index:0}
${m("dossier", ".gx-dlg-name")}{left:0;top:0;transform:translateY(-100%);background:var(--m-paper);color:var(--m-ink);clip-path:polygon(0 0,calc(100% - .9em) 0,100% 100%,0 100%);padding:.35em 2em .3em 1em;border:0}
${m("dossier", ".gx-dlg-portrait")}{background:#f6f3ec;padding:.4em .4em 1.4em;box-sizing:border-box;width:7.4em;height:8.8em;rotate:-3deg;box-shadow:.1em .3em .8em rgba(0,0,0,.5);z-index:2;margin-right:-1.6em}
${m("dossier", ".gx-dlg-box .md-clip,.gx-dlg-box .md-holes")}{display:none}
${m("dossier", ".sb-face")}{background:#f6f3ec;padding:.25em .25em .7em;box-sizing:border-box;box-shadow:0 .15em .4em rgba(0,0,0,.4)}
${m("dossier", ".sb-suspect")}{background:none;border:0}
${m("dossier", ".sb-suspect:nth-child(odd) .sb-face")}{rotate:-2.5deg}
${m("dossier", ".sb-suspect:nth-child(even) .sb-face")}{rotate:2deg}
${m("dossier", ".sb-clues li")}{background:var(--m-lift);border:0;box-shadow:.1em .2em .4em rgba(0,0,0,.3)}
${m("dossier", ".sb-clues li:nth-child(odd)")}{rotate:-.8deg}
`;

const signal = css`
${m("signal", ".md-carrier")}{position:absolute;left:0;right:0;top:0;height:1px;background:linear-gradient(90deg,var(--m-accent) 0 38%,transparent 38% 41%,var(--m-accent) 41% 44%,transparent 44% 60%,var(--m-accent) 60%)}
${m("signal", ".md-wave path")}{fill:none;stroke:var(--m-accent);stroke-width:1.6;vector-effect:non-scaling-stroke}
${m("signal", ".gx-modal>.md-dress .md-wave,.gx-dlg-box .md-wave")}{display:none}
${m("signal", ".gx-modal,.me>*")}{background:none}
${m("signal", ".gx-modal>.md-dress")}{display:none}
${m("signal", ".mo-feed")}{position:relative;padding-left:1.1em;display:flex;flex-direction:column;gap:.25em}
${m("signal", ".mo-cursor")}{position:absolute;left:0;top:.2em;width:.5em;height:1em;background:var(--m-accent);animation:gk-blink 1.1s steps(1) infinite}
${m("signal", ".mo-status")}{display:flex;gap:1em;color:var(--m-acc)}
${m("signal", ".mo-status:empty")}{display:none}
${m("signal", ".mb-trace")}{padding:.2em .9em .4em}
${m("signal", ".mb-trace .gz-wave")}{width:100%!important;height:3em!important}
${m("signal", ".gx-title>.gx-title-art")}{filter:grayscale(1) contrast(1.4) brightness(.6);opacity:.75}
${m("signal", ".gx-title>.gx-title-shade")}{background:repeating-linear-gradient(180deg,transparent 0 2px,color-mix(in srgb,var(--m-paper) 55%,transparent) 2px 4px),linear-gradient(180deg,color-mix(in srgb,var(--m-paper) 35%,transparent),var(--m-paper) 74%)!important}
${m("signal", ".mt-monitor")}{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:1.6em}
${m("signal", ".mt-ghosts")}{position:relative;padding:0 max(6cqw,var(--gx-el));text-align:left}
${m("signal", ".mt-ghosts .gx-title-name,.mt-ghosts>span")}{font-size:clamp(2em,11.5cqmin,6.6em)!important;line-height:.98;font-weight:var(--m-weight);letter-spacing:var(--m-track);text-transform:var(--m-case);text-shadow:none}
${m("signal", ".mt-ghosts>span")}{position:absolute;inset:0 auto auto max(6cqw,var(--gx-el));right:6cqw;color:var(--m-accent);opacity:.55;transform:translateX(.09em);clip-path:polygon(0 0,100% 0,100% 31%,0 31%,0 46%,100% 46%,100% 58%,0 58%)}
${m("signal", ".mt-ghosts>span+span")}{color:var(--m-ink);opacity:.35;transform:translateX(-.13em);clip-path:polygon(0 60%,100% 60%,100% 78%,0 78%)}
${m("signal", ".mt-monitor>.md-wave")}{width:100%;height:14cqh}
${m("signal", ".mt-caption")}{display:flex;flex-direction:column;gap:.9em;max-width:min(38em,86cqw);padding:0 max(6cqw,var(--gx-er)) 0 max(6cqw,var(--gx-el))}
${m("signal", ".gx-title .gx-prompt")}{background:none;color:var(--m-acc);padding:.3em 0;border-bottom:2px solid var(--m-acc)}
${m("signal", ".gx-scrim:has(.gx-modal)")}{background:var(--m-paper);justify-content:flex-start}
${m("signal", ".gx-modal")}{width:min(74em,94cqw);max-width:none;margin:auto}
${m("signal", ".gx-pause .gx-modal-title")}{font-size:calc(var(--m-title)*1.4em)}
${m("signal", ".gx-pause .gx-btn")}{justify-content:flex-start}
${m("signal", ".me-last")}{padding:0 4cqw;width:min(64em,100%)}
${m("signal", ".me-last>.md-wave")}{width:100%;height:5em}
${m("signal", ".gx-dead")}{background:repeating-linear-gradient(180deg,transparent 0 2px,color-mix(in srgb,var(--m-sunk) 60%,transparent) 2px 4px),color-mix(in srgb,var(--m-paper) 86%,transparent)}
${m("signal", ".gx-dead .md-wave")}{position:absolute;left:0;top:16%;width:100%;height:20cqh;opacity:.8}
${m("signal", ".gx-dead .md-carrier")}{display:none}
${m("signal", ".gx-dlg")}{width:min(62em,100%)}
${m("signal", ".gx-dlg-box")}{background:repeating-linear-gradient(180deg,transparent 0 2px,color-mix(in srgb,var(--m-sunk) 60%,transparent) 2px 4px),var(--m-paper);box-shadow:none;border-left:3px solid var(--m-accent)}
${m("signal", ".gx-dlg-name")}{position:static;transform:none;background:none;border:0;padding:0;color:var(--m-acc);display:block}
${m("signal", ".gx-dlg-portrait .gx-portrait")}{filter:grayscale(1) contrast(1.4);position:relative}
${m("signal", ".gx-dlg-portrait::after")}{content:"";position:absolute;inset:0;background:repeating-linear-gradient(180deg,transparent 0 2px,color-mix(in srgb,var(--m-paper) 70%,transparent) 2px 4px)}
`;

const CUT = "-webkit-mask:linear-gradient(#000 0 47%,transparent 47% 51%,#000 51%);mask:linear-gradient(#000 0 47%,transparent 47% 51%,#000 51%)";
const stencil = css`
${m("stencil", ".md-tape")}{position:absolute;right:1.4em;top:-.6em;width:5em;height:1.3em;background:color-mix(in srgb,var(--m-accent) 80%,var(--m-paper));rotate:3deg;opacity:.9}
${m("stencil", ".gk-health .md-tape,.gx-dlg-box .md-tape,.gx-dead .md-tape,.gx-modal>.md-dress .md-tape")}{display:none}
${m("stencil", ".md-hazard")}{display:block;height:.9em;background:${HAZARD};flex:none}
${m("stencil", ".gx-modal>.md-dress .md-hazard")}{position:absolute;left:0;right:0;top:0}
${m("stencil", ".gx-modal")}{padding-top:2.2em}
${m("stencil", ".gx-dlg-box .md-hazard")}{position:absolute;left:0;top:0;bottom:0;width:.7em;height:auto}
${m("stencil", ".gx-dlg-box")}{padding-left:2em}
${m("stencil", ".gk-objective")}{padding:0!important;width:min(18em,100%)}
${m("stencil", ".mo-placard")}{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 .8em;align-items:center}
${m("stencil", ".mo-head")}{grid-column:1/-1;display:flex;justify-content:space-between;background:var(--m-ink);padding:.12em .7em}
${m("stencil", ".mo-head .gk-k,.mo-head .gk-obj-dist")}{color:var(--m-paper);font-weight:700;font-size:.86em}
${m("stencil", ".mo-placard>.gk-obj-line")}{padding:.45em .7em;font-weight:600;line-height:1.15}
${m("stencil", ".mo-placard>:is(.gk-obj-why,.gk-obj-fails,.gk-obj-sides,.gk-obj-more,.gk-obj-timer)")}{grid-column:1/-1;padding:0 .7em .4em;margin:0}
${m("stencil", ".mo-tally")}{padding:0 .6em 0 0;display:flex;align-items:baseline}
${m("stencil", ".mo-tally b")}{font-size:2.7em;line-height:.95;${CUT}}
${m("stencil", ".gz-cells i")}{height:1.3em}
${m("stencil", ".gx-banner-title,.gx-title-name,.gx-dead-title,.gx-end-title,.gx-modal-title")}{${CUT}}
${m("stencil", ".mb-plate")}{padding:0 0 .4em}
${m("stencil", ".mb-plate .gx-boss-name")}{padding:.25em .6em 0;font-size:1.6em}
${m("stencil", ".mb-stripe")}{height:.4em;background:repeating-linear-gradient(135deg,var(--m-bad) 0 .5em,transparent .5em 1em)}
${m("stencil", ".mb-plate .gz,.mb-plate .mb-pips")}{margin:0 .6em}
${m("stencil", ".gx-title>.gx-title-art")}{filter:grayscale(1) contrast(1.5) sepia(.3)}
${m("stencil", ".mt-hoarding")}{position:absolute;left:0;right:0;bottom:0;background:var(--m-paper);display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:1.2em 4cqw;align-items:end;padding:0 max(5cqw,var(--gx-er)) 6cqh max(5cqw,var(--gx-el))}
${m("stencil", ".mt-hoarding>.md-hazard")}{grid-column:1/-1;margin:0 calc(-1*max(5cqw,var(--gx-er))) .6em calc(-1*max(5cqw,var(--gx-el)));height:1.6em}
${m("stencil", ".mt-hoarding .gx-title-name")}{font-size:clamp(2.4em,17cqmin,9em);line-height:.84;grid-row:2/4}
${m("stencil", ".mt-orders")}{display:flex;flex-direction:column;gap:.8em}
${m("stencil", ".gx-scrim:has(.gx-pause),.gx-scrim:has(.gx-help)")}{justify-content:flex-start;align-items:stretch;padding:0}
${m("stencil", ".gx-pause,.gx-help")}{width:min(48em,84cqw);max-width:none;max-height:none;border-width:0 .28em 0 0;padding:2.4em 2em 1.4em max(2em,var(--gx-el))}
${m("stencil", ".me-notice")}{padding:0 2em;gap:1em}
${m("stencil", ".me-notice>.md-hazard")}{margin-inline:-2em}
${m("stencil", ".me-cols")}{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2em}
${m("stencil", ".me-cols:not(:has(.en-why))")}{grid-template-columns:minmax(0,1fr)}
${m("stencil", ".gx-dead")}{background:linear-gradient(180deg,transparent 20%,var(--m-paper) 20% 80%,transparent 80%)}
${m("stencil", ".gx-dead .md-hazard")}{position:absolute;left:0;right:0;top:calc(20cqh - .7em);height:1.4em}
${m("stencil", ".gx-dead>.md-dress::after")}{content:"";position:absolute;left:0;right:0;top:80cqh;height:1.4em;background:${HAZARD}}
${m("stencil", ".gx-dlg-name")}{left:0;top:0;transform:translateY(-100%);background:var(--m-ink);color:var(--m-paper);border:0}
`;

const ledger = css`
${m("ledger", ".md-rules")}{display:none}
${m("ledger", ".mo-page")}{display:flex;flex-direction:column;gap:.1em}
${m("ledger", ".mo-row")}{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1em;align-items:end}
${m("ledger", ".mo-sum")}{border-left:1px solid var(--m-line);padding-left:.7em;font-weight:700;min-width:3em;text-align:right}
${m("ledger", ".gk-objective")}{min-width:18em}
${m("ledger", ".gz-big")}{font-weight:500}
${m("ledger", ".gz-track")}{height:.36em;border-bottom:1px solid var(--m-ink);background:none}
${m("ledger", ".mb-account")}{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end}
${m("ledger", ".mb-account .gz")}{grid-column:1/-1}
${m("ledger", ".mb-owed")}{font-size:1.5em;line-height:1;border-left:1px solid var(--m-line);padding-left:.6em}
${m("ledger", ".gx-title>.gx-title-art")}{clip-path:inset(0 0 0 50%);left:0}
${m("ledger", ".gx-title>.gx-title-art,.gx-end-made .gx-title-art")}{filter:sepia(.5) saturate(.6)}
${m("ledger", ".mt-book")}{position:absolute;left:0;top:0;bottom:0;width:min(46em,56cqw);box-sizing:border-box;background:linear-gradient(90deg,transparent 3.4em,var(--m-accent) 3.4em calc(3.4em + 1px),transparent calc(3.4em + 1px) calc(3.4em + 5px),var(--m-accent) calc(3.4em + 5px) calc(3.4em + 6px),transparent 0),repeating-linear-gradient(180deg,transparent 0 calc(2em - 1px),color-mix(in srgb,var(--m-ink) 13%,transparent) calc(2em - 1px) 2em),var(--m-paper);display:flex;flex-direction:column;justify-content:center;gap:1.8em;padding:2em 3cqw 2em 5.4em;box-shadow:0 0 3em rgba(0,0,0,.5)}
${m("ledger", ".mt-heading")}{display:flex;flex-direction:column;gap:.5em;border-bottom:3px double var(--m-ink);padding-bottom:.8em}
${m("ledger", ".mt-lines")}{display:flex;flex-direction:column;gap:.6em}
${m("ledger", ".gx-modal-head")}{border-bottom:3px double var(--m-ink);padding-bottom:.5em}
${m("ledger", ".gx-pause,.gx-help,.gx-shop,.gx-levelup,.sb-board")}{width:min(66em,95cqw);max-width:none}
${m("ledger", ".gx-pause .gx-btn")}{justify-content:flex-start;padding-left:.2em}
${m("ledger", ".me-entries .en-stats")}{grid-template-columns:1fr;gap:0}
${m("ledger", ".me-entries .en-stats>div")}{flex-direction:row;justify-content:space-between;align-items:baseline;border-top:0;border-bottom:1px solid var(--m-line);padding:.25em 0}
${m("ledger", ".me-entries .en-stats>div:last-child")}{border-bottom:3px double var(--m-ink)}
${m("ledger", ".me-entries .en-stats dd")}{font-size:1.2em}
${m("ledger", ".me-entries")}{display:grid;grid-template-columns:repeat(auto-fit,minmax(15em,1fr));gap:1em 2em}
${m("ledger", ".gx-dead")}{background:linear-gradient(90deg,var(--m-paper) 0 min(34em,60cqw),transparent 0);align-items:flex-start;text-align:left;padding-left:max(4cqw,var(--gx-el));padding-right:calc(100cqw - min(33em,58cqw))}
${m("ledger", ".gx-dead-title")}{border-bottom:3px double var(--m-ink);padding-bottom:.2em}
${m("ledger", ".gx-dlg-name")}{position:static;transform:none;display:block;background:none;border:0;border-bottom:1px solid var(--m-ink);color:var(--m-ink);padding:0 0 .2em;margin-bottom:.4em}
`;

const CHISEL = "text-shadow:0 1px 0 color-mix(in srgb,var(--m-ink) 45%,transparent),0 -1px 0 var(--m-sunk)";
const carved = css`
${m("carved", ".md-chisel")}{display:none}
${m("carved", ".md-notch")}{display:block;width:100%;height:.8em;color:var(--m-ink)}
${m("carved", ".md-notch svg")}{width:100%!important;height:100%!important;display:block}
${m("carved", ".md-notch path")}{fill:none;stroke:currentColor;stroke-width:1.2;vector-effect:non-scaling-stroke;opacity:.7}
${m("carved", ".md-dress .md-notch")}{display:none}
${m("carved", ".gk-objective,.gk-obj-line")}{text-align:center;justify-content:center}
${m("carved", ".mo-slab")}{display:flex;flex-direction:column;align-items:center;gap:.35em}
${m("carved", ".mo-slab>.gk-obj-line")}{font-size:1.14em}
${m("carved", ".mo-under")}{display:flex;gap:1em;align-items:center}
${m("carved", ".mo-cuts")}{display:flex;gap:.5em}
${m("carved", ".mo-cuts i")}{width:.35em;height:1.1em;background:var(--m-sunk);clip-path:polygon(50% 0,100% 20%,70% 100%,30% 100%,0 20%)}
${m("carved", ".mo-cuts i.is-on")}{background:var(--m-ink)}
${m("carved", ".gz-tube,.gz-track,.gz-cells i")}{box-shadow:inset 0 .12em .25em rgba(0,0,0,.55)}
${m("carved", ".gx-title-name,.gx-modal-title,.gx-dead-title,.gx-end-title,.gx-banner-title,.gx-boss-name")}{${CHISEL}!important}
${m("carved", ".mb-lintel")}{align-items:center;text-align:center;padding:.8em 1.2em}
${m("carved", ".mb-lintel .gz")}{width:100%}
${m("carved", ".mb-lintel .gz-track")}{height:1em}
${m("carved", ".gx-title>.gx-title-art,.gx-end-made .gx-title-art")}{filter:grayscale(.85) contrast(1.1) brightness(.7)}
${m("carved", ".mt-stone")}{position:absolute;left:50%;top:0;bottom:0;translate:-50% 0;width:min(34em,88cqw);box-sizing:border-box;background:linear-gradient(90deg,var(--m-sunk),var(--m-paper) 6% 94%,var(--m-sunk));display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:1em;padding:2em 3em;box-shadow:0 0 5em rgba(0,0,0,.7)}
${m("carved", ".mt-stone .gx-prompt")}{align-self:center;background:var(--m-sunk);color:var(--m-ink)}
${m("carved", ".mt-stone .gx-title-name")}{font-size:clamp(2em,9.5cqmin,5em)}
${m("carved", ".gx-pause,.gx-help")}{width:min(40em,92cqw);text-align:center;max-height:96cqh}
${m("carved", ".gx-pause .gx-modal-head,.gx-help .gx-modal-head")}{justify-content:center}
${m("carved", ".gx-pause-cols")}{text-align:left}
${m("carved", ".me-stele")}{align-items:center;text-align:center;width:min(38em,100%)}
${m("carved", ".me-stele .gx-btn")}{align-self:center}
${m("carved", ".me-stele .en-why li")}{padding:0}
${m("carved", ".me-stele .en-why li::before")}{display:none}
${m("carved", ".me-stele .en-stats")}{width:100%}
${m("carved", ".gx-dead")}{background:linear-gradient(90deg,transparent calc(50% - 17em),var(--m-paper) calc(50% - 17em) calc(50% + 17em),transparent calc(50% + 17em)),color-mix(in srgb,var(--m-sunk) 55%,transparent)}
${m("carved", ".gx-dlg-name")}{position:static;transform:none;background:none;border:0;color:var(--m-ink);padding:0;display:block;text-align:center;font-size:1.2em}
${m("carved", ".gx-dlg-text")}{text-align:center}
${m("carved", ".gx-dlg-box")}{padding:1.5em 2em}
`;

const glass = css`
${m("glass", ".md-glint")}{position:absolute;left:8%;right:55%;top:-1px;height:2px;background:linear-gradient(90deg,transparent,var(--m-accent),transparent)}
${m("glass", ".md-layer")}{display:none}
${m("glass", ".gz-track,.gz-cells i,.sh-heart")}{border-radius:99px}
${m("glass", ".gz-track")}{height:.32em}
${m("glass", ".mo-pane")}{display:flex;flex-direction:column;gap:.25em}
${m("glass", ".mo-top")}{display:flex;justify-content:space-between;gap:1em}
${m("glass", ".mo-beam")}{display:block;height:.2em;border-radius:99px;background:var(--gk-back);margin-top:.25em}
${m("glass", ".mo-beam i")}{display:block;height:100%;border-radius:99px;background:var(--m-accent)}
${m("glass", ".gx-ui:has(.gx-scrim) .gx-wp")}{visibility:hidden}
${m("glass", ".gx-ui:has(.gx-pause) .gk-hud,.gx-ui:has(.gx-help) .gk-hud")}{opacity:.12}
${m("glass", ".mb-lens-head")}{display:flex;align-items:center;justify-content:space-between}
${m("glass", ".mb-lens .gz-track")}{height:.4em}
${m("glass", ".gx-dlg-portrait .gx-portrait,.sb-face .gx-portrait")}{border-radius:1em}
${m("glass", ".mt-panes")}{position:absolute;inset:0;display:grid;align-items:center;justify-items:end;padding:0 max(7cqw,var(--gx-er))}
${m("glass", ".mt-pane")}{grid-area:1/1;width:min(33em,86cqw);box-sizing:border-box;border-radius:1.6em}
${m("glass", ".mt-pane.is-back")}{height:min(30em,70cqh);translate:-3.4em -2.6em;background:color-mix(in srgb,var(--m-paper) 38%,transparent);border:1px solid color-mix(in srgb,var(--m-ink) 26%,transparent);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
${m("glass", ".mt-pane.is-front")}{background:linear-gradient(150deg,color-mix(in srgb,var(--m-ink) 10%,transparent),transparent 42%),var(--m-plate);border:1px solid color-mix(in srgb,var(--m-ink) 34%,transparent);-webkit-backdrop-filter:blur(22px);backdrop-filter:blur(22px);display:flex;flex-direction:column;gap:1em;padding:2em 2.2em}
${m("glass", ".mt-pane .gx-title-name")}{font-size:clamp(1.9em,8.4cqmin,4.4em)}
${m("glass", ".gx-title .gx-prompt")}{border-radius:99px;padding:.7em 1.5em}
${m("glass", ".gx-scrim:has(.gx-pause),.gx-scrim:has(.gx-help)")}{justify-content:flex-end;background:color-mix(in srgb,var(--m-paper) 28%,transparent);padding-right:max(3cqw,var(--gx-er))}
${m("glass", ".gx-pause,.gx-help")}{width:min(40em,90cqw)}
${m("glass", ".me-lens")}{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:1.4em;background:none!important;border:0!important;box-shadow:none!important;padding:0;width:min(62em,100%);-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
${m("glass", ".me-lens-main,.me-lens-side")}{background:var(--m-plate);border:1px solid color-mix(in srgb,var(--m-ink) 30%,transparent);border-radius:1.4em;padding:1.8em;display:flex;flex-direction:column;gap:1em}
${m("glass", ".me-lens-side .en-stats")}{grid-template-columns:1fr 1fr}
${m("glass", ".me .gx-btn")}{border-radius:99px!important}
${m("glass", ".gx-dead")}{-webkit-backdrop-filter:blur(14px) saturate(.4);backdrop-filter:blur(14px) saturate(.4)}
${m("glass", ".gx-dead .gx-btn")}{border-radius:99px!important}
${m("glass", ".gx-dlg-name")}{position:static;transform:none;background:none;border:0;padding:0;color:var(--m-acc);display:block}
${m("glass", ".gk-mini")}{box-shadow:0 0 0 .3em var(--m-plate)}
${m("glass", ".gx-ow-wheel")}{border-radius:1.2em!important;overflow:hidden}
`;

const poster = css`
${m("poster", ".md-wedge,.md-block")}{display:none}
${m("poster", ".gk-obj-line")}{font-size:1.2em;line-height:1.05;font-weight:700}
${m("poster", ".mo-bill")}{display:flex;gap:.8em;align-items:center}
${m("poster", ".gk-objective")}{padding:0 1.5em 0 0!important}
${m("poster", ".gx-ui:not([data-kind=touch]) .gk-objective")}{max-width:min(26em,44cqw)}
${m("poster", ".gx-ui:not([data-kind=touch]) .gk-hud:has(.gk-boss:not(:empty)) .gk-objective")}{max-width:min(24em,33cqw)}
${m("poster", ".gx-ui:not([data-kind=touch]) .gx-ow-call")}{width:min(26em,29cqw)}
${m("poster", ".gx-ui:not([data-kind=touch]) .gk-hud:has(~.gk-flesh .gx-ow-call) .gk-objective")}{max-width:min(24em,32cqw)}
${m("poster", ".gk-boss")}{width:min(26em,28cqw)}
${m("poster", ".mo-copy")}{padding:.5em 0 .5em .9em}
${m("poster", ".mo-huge")}{align-self:stretch;display:flex;align-items:center;font-size:3em;line-height:.8;background:var(--m-acc);color:var(--m-paper);padding:.1em .45em .1em .3em;font-family:var(--m-display);clip-path:polygon(0 0,100% 0,calc(100% - .25em) 100%,0 100%)}
${m("poster", ".mo-huge small")}{font-size:.42em;align-self:flex-end;padding-bottom:.4em}
${m("poster", ".mo-huge+.mo-copy")}{padding-left:0}
${m("poster", ".gz-track")}{height:1em}
${m("poster", ".gk-health .gz-track")}{width:15em}
${m("poster", ".gk-health>.gk-k")}{display:none}
${m("poster", ".gx-banner")}{background:var(--m-acc)!important;color:var(--m-paper)!important;padding:.4em 2.6em .4em 2em!important;clip-path:polygon(1em 0,100% 0,calc(100% - 1em) 100%,0 100%)!important}
${m("poster", ".gx-ui:not([data-kind=touch]) .gx-banner")}{max-width:29cqw}
${m("poster", ".gx-ui:not([data-kind=touch]) .gk-hud:has(.gx-banner) .gk-objective")}{max-width:min(26em,32cqw)}
${m("poster", ".gx-banner *")}{color:var(--m-paper)!important}
${m("poster", ".gx-banner-title")}{font-size:2.6em;line-height:.9}
${m("poster", ".mb-versus")}{padding:.4em 1em!important;overflow:hidden;clip-path:polygon(1em 0,100% 0,calc(100% - 1em) 100%,0 100%)!important;align-items:center;text-align:center;min-height:2.8em;justify-content:center;background:var(--m-paper)!important}
${m("poster", ".mb-fill")}{position:absolute;left:0;bottom:0;height:.55em;width:calc(var(--f)*100%);background:var(--m-bad)}
${m("poster", ".mb-versus .gx-boss-name")}{font-size:1.8em;padding-bottom:.25em}
${m("poster", ".mb-versus .mb-pips")}{position:absolute;right:1.6em;top:.5em}
${m("poster", ".mb-versus .gx-boss-title")}{display:none}
${m("poster", ".gx-title>.gx-title-art")}{filter:grayscale(1) contrast(1.7)}
${m("poster", ".mt-bill")}{position:absolute;inset:0}
${m("poster", ".mt-slash")}{position:absolute;inset:0;background:var(--m-accent);clip-path:polygon(0 0,58% 0,34% 100%,0 100%)}
${m("poster", ".mt-bill .gx-title-name")}{position:absolute;left:max(3.4cqw,var(--gx-el));top:5cqh;font-size:clamp(2.4em,20cqmin,12em);line-height:.82;letter-spacing:-.02em;display:flex;flex-direction:column;align-items:flex-start;max-width:92cqw}
${m("poster", ".mt-bill .gx-title-name span")}{background:var(--m-paper);color:var(--m-ink);padding:.03em .14em .02em .08em}
${m("poster", ".mt-bill .gx-title-name .is-alt")}{background:var(--m-ink);color:var(--m-paper);margin-left:.5em}
${m("poster", ".mt-strap")}{position:absolute;right:0;bottom:7cqh;width:min(32em,88cqw);box-sizing:border-box;background:var(--m-paper);padding:1.2em max(3cqw,var(--gx-er)) 1.2em 2.4em;clip-path:polygon(1.4em 0,100% 0,100% 100%,0 100%);display:flex;flex-direction:column;gap:.7em}
${m("poster", ".gx-scrim:has(.gx-pause),.gx-scrim:has(.gx-help)")}{background:linear-gradient(104deg,var(--m-accent) 0 26%,var(--m-paper) calc(26% + 1px));align-items:center;padding:0}
${m("poster", ".gx-pause,.gx-help")}{background:none!important;width:100%;max-width:none;display:grid;grid-template-columns:minmax(0,27cqw) minmax(0,1fr);gap:1em 5cqw;padding:3cqh max(4cqw,var(--gx-er)) 3cqh max(3cqw,var(--gx-el));align-items:start}
${m("poster", ".gx-pause>.gx-modal-head,.gx-help>.gx-modal-head")}{grid-row:1/6;align-self:center}
${m("poster", ".gx-pause>.gx-modal-head .gx-modal-title,.gx-help>.gx-modal-head .gx-modal-title")}{font-size:min(5em,6.4cqw);line-height:.85;background:var(--m-paper);padding:.06em .16em}
${m("poster", ".gx-pause>*:not(.gx-modal-head):not(.md-dress),.gx-help>*:not(.gx-modal-head):not(.md-dress)")}{grid-column:2}
${m("poster", ".me-final")}{padding:0;width:min(66em,100%);background:none!important;gap:0}
${m("poster", ".me-final>.gx-end-title")}{font-size:clamp(2.4em,14cqmin,8em);line-height:.84;background:var(--m-acc);color:var(--m-paper);padding:.1em .25em .06em;align-self:flex-start;max-width:100%;box-sizing:border-box}
${m("poster", ".me-strap,.me-base")}{background:var(--m-paper);padding:1.1em 1.4em;display:flex;flex-direction:column;gap:.8em}
${m("poster", ".gx-dead")}{background:linear-gradient(166deg,transparent 28%,var(--m-paper) 28% 72%,transparent 72%)}
${m("poster", ".gx-dead-title")}{font-size:clamp(2.4em,17cqmin,9em);line-height:.85}
${m("poster", ".gx-dlg-box")}{clip-path:polygon(0 0,100% 0,calc(100% - 1.6em) 100%,0 100%);padding-right:2.6em}
${m("poster", ".gx-dlg-name")}{position:static;transform:none;display:inline-block;background:var(--m-acc);color:var(--m-paper);border:0;font-size:1.3em;padding:.05em .5em;margin-bottom:.3em}
${m("poster", ".gx-dlg")}{gap:0;align-items:stretch}
${m("poster", ".gx-dlg-portrait")}{height:auto;width:9em;margin:0}
${m("poster", ".gx-dlg-portrait .gx-portrait")}{filter:grayscale(1) contrast(1.5);background-color:var(--m-accent)}
`;

const STRIP = "background:var(--m-paper);box-shadow:.35em 0 0 var(--m-paper),-.35em 0 0 var(--m-paper);-webkit-box-decoration-break:clone;box-decoration-break:clone";
const thread = css`
${m("thread", ".md-knot")}{display:none}
${m("thread", ".gk-r :is(.gk-k,.gk-obj-line>span,.gk-obj-why,.gk-obj-dist,.gk-obj-timer,.gz-n,.gx-pw-name,.gx-pw-word,.gx-pw-second span,.sh-line>*,.sh-small,.gk-weapon-name,.gk-ammo,.gk-money-row,.gk-clock-row,.gk-vehicle-name,.gk-speed,.gk-obj-sides li,.gk-obj-fails li,.gk-obj-more:not(:empty),.gk-wanted-tip,.gx-toast,.gx-banner-title,.gx-banner-sub,.gx-banner-body,.gx-hint,.gx-bark,.gx-counter,.gx-boss-name,.gx-pw-key,.gk-place,.gk-route)")}{${STRIP}}
${m("thread", ".gk-r :is(.gx-toast,.gx-hint,.gx-bark,.gx-counter,.gk-place,.gk-route)")}{padding:.15em .35em!important;box-shadow:none}
${m("thread", ".gk-r .gx-banner,.gk-r .gx-brief,.gk-r .gx-objcard")}{background:none!important;display:flex;flex-direction:column;align-items:center;gap:.4em}
${m("thread", ".gk-r :is(.gx-brief,.gx-objcard,.gx-interact)")}{background:var(--m-paper)!important;padding:.5em .8em!important}
${m("thread", ".gk-r .gk-compass,.gk-r .gx-wave")}{background:var(--m-paper)}
${m("thread", ".gz-string::before,.gz-back")}{background:var(--m-ink);opacity:1;box-shadow:0 0 0 1px var(--m-plate)}
${m("thread", ".gz-run")}{box-shadow:0 0 0 1px var(--m-plate)}
${m("thread", ".gz-knot")}{box-shadow:0 0 0 .18em var(--m-paper)}
${m("thread", ".gk-gauge :is(.gz-track,.gz-cells,.gz-tube,.gz-dial)")}{outline:.2em solid var(--m-paper);background:var(--m-paper)}
${m("thread", ".gx-pw-mark")}{background:var(--m-paper);border-color:var(--m-ink)}
${m("thread", ".gx-pw.is-on .gx-pw-mark")}{background:var(--m-acc)}
${m("thread", ".gx-pw-beat")}{background:var(--m-paper)}
${m("thread", ".mo-string")}{display:flex;flex-direction:column;align-items:center;gap:.4em}
${m("thread", ".gk-tl .mo-string,.gk-tr .mo-string")}{align-items:flex-start}
${m("thread", ".gk-objective .gk-obj-line")}{font-size:1.14em;line-height:1.5}
${m("thread", ".mo-beads")}{position:relative;display:flex;gap:1em;padding:.1em 0}
${m("thread", ".mo-beads::before")}{content:"";position:absolute;left:-1em;right:-1em;top:50%;height:1px;background:var(--m-ink);box-shadow:0 0 0 1px var(--m-plate)}
${m("thread", ".mo-beads i")}{position:relative;width:.7em;height:.7em;border-radius:50%;background:var(--m-paper);border:1px solid var(--m-ink);box-sizing:border-box}
${m("thread", ".mo-beads i.is-on")}{background:var(--m-accent)}
${m("thread", ".mb-cord")}{align-items:center;gap:.3em}
${m("thread", ".mb-cord .gz")}{width:100%}
${m("thread", ".gx-title>.gx-title-art")}{filter:saturate(.35)}
${m("thread", ".gx-title>.gx-title-shade")}{background:linear-gradient(90deg,var(--m-paper) 0 34%,transparent 66%)!important}
${m("thread", ".mt-line")}{position:absolute;inset:0;display:flex;align-items:center}
${m("thread", ".mt-cord")}{position:absolute;left:max(7cqw,var(--gx-el));top:0;bottom:0;width:1px;background:var(--m-ink)}
${m("thread", ".mt-cord::after")}{content:"";position:absolute;left:-.4em;top:38%;width:.85em;height:.85em;border-radius:50%;background:var(--m-accent)}
${m("thread", ".mt-hang")}{margin-left:calc(max(7cqw,var(--gx-el)) + 2.4em);display:flex;flex-direction:column;gap:1.1em;max-width:min(26em,36cqw)}
${m("thread", ".mt-hang .gx-title-name")}{font-size:clamp(1.9em,8cqmin,4.4em);line-height:1.04}
${m("thread", ".gx-title .gx-prompt,.gx-dead .gx-btn,.me .gx-btn")}{background:none!important;color:var(--m-acc)!important;padding:.2em 0!important;border-bottom:1px solid var(--m-acc)!important;text-decoration:none!important}
${m("thread", ".gx-scrim:has(.gx-modal)")}{background:var(--m-paper)}
${m("thread", ".gx-pause,.gx-help")}{width:min(50em,92cqw)}
${m("thread", ".gx-pause .gx-btn")}{justify-content:flex-start;padding-left:0}
${m("thread", ".gx-pause .gx-modal-head,.gx-help .gx-modal-head")}{padding-bottom:.6em;border-bottom:1px solid var(--m-ink)}
${m("thread", ".me-tail")}{padding:1em 1em 1em 3.4em;width:min(40em,100%)}
${m("thread", ".me-tail>.mt-cord")}{left:1em}
${m("thread", ".gx-dead")}{background:color-mix(in srgb,var(--m-paper) 93%,transparent)}
${m("thread", ".gx-dead-title")}{font-weight:400}
${m("thread", ".gx-dlg-box")}{border-top:1px solid var(--m-ink)}
${m("thread", ".gx-dlg-name")}{position:static;transform:none;background:none;border:0;padding:0;color:var(--m-acc);display:block}
${m("thread", ".gx-dlg-portrait .gx-portrait,.sb-face .gx-portrait")}{border-radius:50%}
${m("thread", ".gk-mini")}{border-color:var(--m-ink)}
`;

export const MOTIF_CSS: Readonly<Record<HudMotif, string>> = { instrument, blueprint, dossier, signal, stencil, ledger, carved, glass, poster, thread };
