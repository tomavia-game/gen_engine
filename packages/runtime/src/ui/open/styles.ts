import { injectStyles } from "../styles";

const css = String.raw;

const DISPLAY = "var(--gx-font-display, var(--gx-t-font-display))";
const BODY = "var(--gx-font-body, var(--gx-t-font-body))";

const OPEN_CSS = css`
.gx-root{--gx-ow-story:#ffc94a;--gx-ow-finale:#ff6b4a;--gx-ow-side:#5cc8ff;--gx-ow-activity:#5fe08f;--gx-ow-star:#ffd23f;--gx-ow-warn:#ffb347}
.gx-root[data-theme="parchment"],.gx-root[data-theme="cozy"]{--gx-ow-story:#a86a00;--gx-ow-finale:#b3261e;--gx-ow-side:#0b6aa2;--gx-ow-activity:#1f7a3c;--gx-ow-warn:#a54a00}
.gx-ow{position:absolute;inset:0;pointer-events:none}
.gx-ow [data-gx-ui],.gx-ow button{pointer-events:auto}
/* One mission panel replaces the tracker in open worlds. */
.gx-ui:has(.gx-ow) .gx-tr .gx-quests{display:none}
/* #140: the centre cards and banners never reach under the mission panel: centred as before, no wider
   than twice the room between the centre line (44cqw) and the panel. On touch they sit between the
   minimap cluster and the panel (flesh/index.tsx measures both). */
.gx-ui:has(.gx-ow){--gx-ow-centrecap:calc(2 * (56cqw - var(--gx-er) - 3.8em - min(21em,40cqw)))}
.gx-ui:has(.gx-ow) .gx-center>*{max-width:min(94cqw,var(--gx-ow-centrecap))}
.gx-ui:has(.gx-ow) .gx-center>.gx-objcard{max-width:min(30em,60cqw,var(--gx-ow-centrecap))}
.gx-ui:has(.gx-ow) .gx-center>.gx-brief{width:min(30em,60cqw,var(--gx-ow-centrecap))}
.gx-ui:has(.gx-ow[data-kind="touch"]) .gx-center{left:var(--gx-fl-clusterright,0px);right:var(--gx-fl-panelleft,12cqw)}
.gx-ui:has(.gx-ow[data-kind="touch"]) .gx-center>*{max-width:100%}
.gx-ui:has(.gx-ow[data-kind="touch"]) .gx-center>.gx-brief{width:min(30em,60cqw,100%)}

/* mission panel */
.gx-ow-panel{position:absolute;right:calc(var(--gx-er) + 3.2em);top:var(--gx-et);width:min(21em,40cqw);display:flex;flex-direction:column;gap:.35em}
.gx-ow-mission{display:flex;flex-direction:column;gap:.18em}
.gx-ow-mhead{display:flex;align-items:center;justify-content:space-between;gap:.6em}
.gx-ow-kind{font-size:.7em;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-ow-story)}
.gx-ow-mission.kind-finale .gx-ow-kind{color:var(--gx-ow-finale)}
.gx-ow-mission.kind-side .gx-ow-kind{color:var(--gx-ow-side)}
.gx-ow-mission.kind-activity .gx-ow-kind{color:var(--gx-ow-activity)}
.gx-ow-step{font-size:.7em;font-weight:700;color:var(--gx-ink-dim);font-variant-numeric:tabular-nums}
.gx-ow-mtitle{font-size:1.02em;line-height:1.15;color:var(--gx-ink-dim)}
.gx-ow-instr{font-size:1.05em!important;font-weight:700!important;line-height:1.28!important}
.gx-ow-timer{display:inline-flex;align-self:flex-start;align-items:center;gap:.35em;margin-top:.3em;padding:.15em .55em;border-radius:99px;
  font-weight:800;font-size:1.05em;font-variant-numeric:tabular-nums;background:var(--gx-accent-soft)}
.gx-ow-timer .gx-icon{width:1.1em;height:1.1em}
.gx-ow-timer.is-low{color:#fff;background:var(--gx-bad);animation:gx-pulse 1s ease-in-out infinite}
.gx-ow-fails{list-style:none;margin:.35em 0 0;padding:0;display:flex;flex-direction:column;gap:.15em}
.gx-ow-fails li{display:flex;align-items:flex-start;gap:.4em;font-size:.84em;font-weight:600;line-height:1.25}
.gx-ow-fails .gx-icon{color:var(--gx-ow-warn);margin-top:.1em}
.gx-ow-tipline{font-size:.78em;color:var(--gx-ink-dim);margin-top:.3em;line-height:1.3}
.gx-ow-wayout{display:flex;gap:.45em;align-items:flex-start;font-size:.82em;line-height:1.3;border-color:#ffd23f}
.gx-ow-wayout svg{flex:none;color:#ffd23f;width:1.2em;height:1.2em}

/* minimap cluster */
.gx-ow-cluster{position:absolute;left:var(--gx-el);bottom:var(--gx-eb);display:flex;flex-direction:column;align-items:flex-start;gap:.4em;width:16em}
.gx-ow-mini{position:relative;width:10em;height:10em;border-radius:50%;flex:none;
  box-shadow:0 0 0 2px rgba(255,255,255,.85),0 0 0 4px rgba(0,0,0,.45),0 4px 14px rgba(0,0,0,.45);background:rgba(0,0,0,.35)}
.gx-root[data-theme="neon"] .gx-ow-mini{box-shadow:0 0 0 2px var(--gx-accent),0 0 14px rgba(34,240,255,.45),0 4px 14px rgba(0,0,0,.45)}
.gx-root[data-theme="pixel"] .gx-ow-mini{box-shadow:0 0 0 3px #fff,0 0 0 6px #000}
.gx-root[data-theme="parchment"] .gx-ow-mini{box-shadow:0 0 0 3px #8a6238,0 0 0 5px #f6e8c8,0 4px 14px rgba(30,15,5,.45)}
.gx-root[data-theme="cozy"] .gx-ow-mini{box-shadow:0 0 0 3px #fff8ee,0 0 0 5px var(--gx-accent),0 4px 14px rgba(0,0,0,.3)}
.gx-ow-minimap-canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;display:block}
/* #140: the place under the minimap wraps rather than lose its end ("Inside Velvet Ro..."); a short name stays one line. */
.gx-ow-place{position:absolute;left:50%;bottom:-.55em;transform:translateX(-50%);width:max-content;max-width:15em;overflow-wrap:anywhere;text-align:center;
  padding:.1em .6em;border-radius:99px;font-size:.72em;font-weight:800;letter-spacing:.08em;text-transform:uppercase;
  background:rgba(10,12,20,.86);color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}
/* Long generated names ("Inside Lamp Row Safehouse") wrap onto two lines rather than lose their end. */
.gx-ow-place.is-long{white-space:normal;text-align:center;width:max-content;line-height:1.15;border-radius:.7em;letter-spacing:.04em}
.gx-ow-route{display:flex;align-items:center;gap:.35em;max-width:100%;margin-top:.6em;padding:.15em .55em;border-radius:99px;font-size:.8em;font-weight:700;
  background:rgba(10,12,20,.78);color:#fff;box-shadow:0 0 0 1.5px rgba(255,210,63,.75)}
.gx-ow-route .gx-icon{color:#ffd23f}
.gx-ow-route.is-own{box-shadow:0 0 0 1.5px rgba(232,121,249,.8)}
.gx-ow-route.is-own .gx-icon{color:#e879f9}
.gx-ow-route-l{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gx-ow-route b{color:#ffd23f;font-variant-numeric:tabular-nums;flex:none}
.gx-ow-chips{display:flex;gap:.35em;flex-wrap:wrap;align-items:center}
.gx-ow-clock,.gx-ow-money{display:inline-flex;align-items:center;gap:.35em;padding:.2em .6em .2em .45em;font-weight:800;font-variant-numeric:tabular-nums;position:relative}
.gx-ow-clock small{font-weight:600;color:var(--gx-ink-dim)}
.gx-ow-clock .gx-icon{color:var(--gx-ow-story)}
.gx-ow-clock.is-warn{animation:gx-pulse 1.2s ease-in-out infinite;box-shadow:0 0 0 2px var(--gx-ow-warn),0 2px 8px rgba(0,0,0,.3)}
.gx-ow-nightin{display:block;font-size:.78em;color:var(--gx-ow-warn);margin-left:.2em;white-space:nowrap}
.gx-ow-money .gx-img,.gx-ow-money .gx-icon{width:1.3em;height:1.3em}
.gx-ow-rise{position:absolute;left:100%;top:-.1em;margin-left:.35em;white-space:nowrap;color:var(--gx-good);font-weight:900;text-shadow:var(--gx-float-shadow);
  animation:gx-ow-rise 1.8s ease-out both}
.gx-ow-rise.is-down{color:var(--gx-bad)}
@keyframes gx-ow-rise{0%{opacity:0;transform:translateY(.6em)}15%{opacity:1;transform:none}75%{opacity:1}100%{opacity:0;transform:translateY(-1.2em)}}
.gx-ow-mbtns{display:flex;gap:.35em;flex-wrap:wrap}
.gx-ow-mbtn{min-height:2.1em!important;padding:.2em .55em!important;font-size:.82em!important;gap:.35em!important}
.gx-ow-mbtn .gx-icon{width:1.2em;height:1.2em}
.gx-ow-mbtn .gx-glyph{font-size:.9em}
.gx-ow-mbtn-t{font-size:.95em}

/* wanted */
.gx-ow-wanted{display:flex;flex-direction:column;gap:.2em;max-width:13em}
.gx-ow-stars{display:flex;gap:.12em;filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))}
.gx-ow-star{width:1.25em;height:1.25em;color:rgba(255,255,255,.4)}
.gx-ow-star .gx-icon{width:100%;height:100%}
.gx-ow-star.is-lit{color:var(--gx-ow-star);animation:gx-ow-starpop .7s cubic-bezier(.3,1.6,.5,1) both}
@keyframes gx-ow-starpop{0%{transform:scale(2.4);filter:drop-shadow(0 0 .6em var(--gx-ow-star))}100%{transform:scale(1);filter:none}}
.gx-ow-wanted:not(.is-on){opacity:.55}
.gx-ow-wanted.is-searching .gx-ow-star.is-lit{animation:gx-blink .7s ease-in-out infinite}
.gx-ow-escape{height:.3em;width:8em;border-radius:99px;background:rgba(0,0,0,.5);overflow:hidden}
.gx-ow-escape i{display:block;height:100%;background:var(--gx-ow-star);transition:width .3s ease}
.gx-ow-wanted-tip{font-size:.76em;font-weight:700;line-height:1.25;color:#fff;background:rgba(10,12,20,.72);border-radius:.45em;padding:.3em .5em;text-shadow:none}

/* right column: vehicle and weapon */
.gx-ow-right{position:absolute;right:var(--gx-er);bottom:calc(var(--gx-eb) + 5.2em);display:flex;flex-direction:column;align-items:flex-end;gap:.45em}
.gx-ow-gun{display:flex!important;align-items:center;gap:.6em;padding:.35em .7em .35em .4em!important;text-align:left;font:inherit;color:var(--gx-ink)}
.gx-ow-gun-ring{position:relative;width:2.9em;height:2.9em;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;
  background:conic-gradient(var(--gx-accent) calc(var(--p,1)*360deg),rgba(0,0,0,.35) 0)}
.gx-ow-gun-ring::before{content:"";position:absolute;inset:.2em;border-radius:50%;background:var(--gx-chip-bg)}
.gx-ow-gun-ring>*{position:relative;width:1.6em;height:1.6em}
.gx-ow-gun-body{display:flex;flex-direction:column;line-height:1.15;min-width:5.5em}
.gx-ow-gun-name{font-size:.78em;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--gx-ink-dim)}
.gx-ow-ammo{font-variant-numeric:tabular-nums;display:flex;align-items:baseline;gap:.15em}
.gx-ow-ammo b{font-size:1.35em;font-weight:900}
.gx-ow-ammo small{font-weight:700;opacity:.7}
.gx-ow-ammo i{font-style:normal;font-weight:700;margin-left:.5em;padding-left:.5em;border-left:1px solid currentColor;opacity:.8}
.gx-ow-ammo em{font-style:italic;font-weight:700;color:var(--gx-accent)}
.gx-ow-gun.is-empty .gx-ow-ammo{color:var(--gx-bad)}
.gx-ow-gun-key{font-size:.8em}
.gx-ow-car{width:12.5em;display:flex;flex-direction:column;gap:.25em;padding:.45em .7em .55em!important}
.gx-ow-car-head{display:flex;align-items:center;gap:.4em;font-weight:800}
/* The vehicle's name wraps (a playthrough found "Rusty Coupe" cut with an ellipsis on a phone). */
.gx-ow-car-head span{min-width:0;line-height:1.15;overflow-wrap:anywhere}
.gx-ow-car-head small{margin-left:auto;font-size:.7em;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--gx-good)}
.gx-ow-speed{position:relative;height:3.6em;display:flex;align-items:flex-end;justify-content:center;gap:.25em}
.gx-ow-speed svg{position:absolute;left:50%;top:0;width:6.4em;transform:translateX(-50%);overflow:visible}
.gx-ow-arc-back,.gx-ow-arc{fill:none;stroke-width:9;stroke-linecap:round}
.gx-ow-arc-back{stroke:rgba(0,0,0,.35)}
.gx-ow-arc{stroke:var(--gx-accent);transition:stroke-dasharray .15s linear}
.gx-ow-speed b{position:relative;font-size:1.5em;font-weight:900;font-variant-numeric:tabular-nums;line-height:1}
.gx-ow-speed small{position:relative;font-size:.7em;font-weight:700;color:var(--gx-ink-dim);margin-bottom:.15em}
.gx-ow-carhp{display:flex;align-items:center;gap:.5em;font-size:.72em;font-weight:700;color:var(--gx-ink-dim)}
.gx-ow-carhp .gx-bar{flex:1;height:.55em}
.gx-ow-carhp .gx-bar-fill{background:var(--gx-good)}
.gx-ow-car.is-low .gx-bar-fill{background:var(--gx-bad);animation:gx-blink .8s ease-in-out infinite}

/* build bar */
.gx-ow-build{position:absolute;left:50%;bottom:calc(var(--gx-eb) + 3.4em);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.4em;max-width:70cqw}
.gx-ow-build-status{display:flex;align-items:center;gap:.45em;font-weight:700}
.gx-ow-build-status.is-bad{color:#fff;background:linear-gradient(180deg,#c8323a,#8f1820)!important;animation:gx-shake .35s ease}
.gx-ow-build-status.is-ok .gx-icon{color:var(--gx-good)}
.gx-ow-hotbar{display:flex;gap:.35em;align-items:center;flex-wrap:wrap;justify-content:center}
.gx-ow-hot{position:relative;width:3em;height:3em;border-radius:var(--gx-radius);display:flex;align-items:center;justify-content:center;
  background:var(--gx-chip-bg);border:var(--gx-panel-border);box-shadow:0 2px 6px rgba(0,0,0,.3)}
.gx-ow-hot .gx-img,.gx-ow-hot .gx-icon{width:2em;height:2em}
.gx-ow-hot.is-on{box-shadow:0 0 0 3px var(--gx-accent),0 2px 6px rgba(0,0,0,.3);transform:translateY(-.15em)}
.gx-ow-hot-n{position:absolute;right:.1em;bottom:0;font-size:.72em;font-weight:900;color:var(--gx-ink)}
.gx-ow-leave{min-height:2.4em!important;padding:.3em .8em!important}

/* shared screen pieces */
.gx-ow-badge{display:inline-flex;align-items:center;justify-content:center;width:1.6em;height:1.6em;border-radius:50%;flex:none;
  box-shadow:0 0 0 1.5px rgba(255,255,255,.9),0 1px 3px rgba(0,0,0,.4)}
.gx-ow-badge svg{width:62%;height:62%}
.gx-ow-primary{font-size:1.08em}
.gx-ow-actions{display:flex;gap:.7em;flex-wrap:wrap}
.gx-ow-actions .gx-btn{flex:1;min-width:9em}
.gx-ow-empty{color:var(--gx-ink-dim);font-style:italic;padding:1em .5em}

/* offer */
.gx-ow-offer{width:min(34em,94cqw)}
.gx-ow-offer-top{display:flex;align-items:center;gap:.55em}
.gx-ow-offer-top .gx-card-k{font-size:.78em}
.gx-ow-offer.kind-finale .gx-card-k{color:var(--gx-ow-finale)}
.gx-ow-offer.kind-side .gx-card-k{color:var(--gx-ow-side)}
.gx-ow-offer.kind-activity .gx-card-k{color:var(--gx-ow-activity)}
.gx-ow-from{margin-left:auto;color:var(--gx-ink-dim);font-weight:700;font-size:.9em}
.gx-ow-desc{font-size:1.02em;line-height:1.45;text-wrap:pretty}
.gx-ow-first{font-size:1.05em;font-weight:700}
.gx-ow-reward{display:flex;align-items:baseline;gap:.6em;flex-wrap:wrap}
.gx-ow-reward>b{flex:none;font-size:.72em;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-accent)}
.gx-ow-reward-list{display:flex;flex-wrap:wrap;gap:.35em}
.gx-ow-rchip{display:inline-flex;align-items:center;gap:.3em;padding:.15em .6em;border-radius:99px;background:var(--gx-accent-soft);font-weight:800}
.gx-ow-rchip.is-money{color:var(--gx-ink)}
.gx-ow-rchip .gx-img,.gx-ow-rchip .gx-icon{width:1.2em;height:1.2em}

/* failed */
.gx-ow-failwrap{background:radial-gradient(ellipse at center,rgba(70,0,12,.5),rgba(10,0,4,.86))}
.gx-ow-failed{width:min(32em,94cqw)}
.gx-ow-failk{color:var(--gx-bad)!important}
.gx-ow-why{display:flex;align-items:flex-start;gap:.5em;font-size:1.25em;font-weight:800;line-height:1.3}
.gx-ow-why .gx-icon{color:var(--gx-bad);flex:none;margin-top:.12em}
.gx-ow-choices{display:flex;flex-direction:column;gap:.5em}
.gx-ow-choice,.gx-ow-tbtn,.gx-ow-entry{flex-direction:column;align-items:flex-start!important;justify-content:center!important;text-align:left!important;gap:.1em!important}
.gx-ow-choice-t,.gx-ow-tbtn-t{display:inline-flex;align-items:center;gap:.45em;font-size:1.08em}
.gx-ow-choice-d,.gx-ow-tbtn-d{font-family:${BODY};text-transform:none;letter-spacing:0;font-weight:500;font-size:.85em;opacity:.85}

/* sleep */
.gx-ow-sleep{flex-direction:column;gap:.5em;background:radial-gradient(ellipse at 50% 40%,rgba(18,24,60,.88),rgba(2,4,14,.97));color:#eef2ff;text-align:center}
.gx-ow-zzz{width:3.4em!important;height:3.4em!important;color:#c7d2fe;animation:gx-bob 1.6s ease-in-out infinite}
.gx-ow-sleep-t{font-size:1.8em}
.gx-ow-sleep-c{font-size:1.2em;font-weight:800;font-variant-numeric:tabular-nums}
.gx-ow-sleep-s{opacity:.75}

/* map and bag */
.gx-ow-map,.gx-ow-bag{max-width:none!important}
.gx-ow-map{width:min(78em,98cqw);height:min(48em,96cqh);padding:.8em .9em .9em!important;gap:.6em!important;overflow:hidden!important}
.gx-ow-bag{width:min(50em,96cqw);height:min(42em,94cqh);padding:.8em .9em .9em!important;gap:.6em!important;overflow:hidden!important}
.gx-ow-mapbar{display:flex;align-items:center;gap:.8em;flex:none}
.gx-ow-tabs{display:flex;gap:.3em}
.gx-ow-tab{min-height:2.3em!important;padding:.3em .8em!important;gap:.4em!important;font-size:.92em}
.gx-ow-tab.is-on{background:var(--gx-btn-on-bg)!important;color:var(--gx-btn-on-ink)!important}
.gx-ow-where{flex:1;min-width:0;display:flex;flex-direction:column;font-size:.82em;line-height:1.25}
.gx-ow-where span{display:inline-flex;align-items:center;gap:.35em;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gx-ow-where-goal{color:var(--gx-ink-dim);font-weight:600!important}
.gx-ow-close{min-height:2.3em!important;padding:.3em .8em!important;gap:.4em!important;font-size:.92em}
.gx-ow-mapbody{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 17em;gap:.8em}
.gx-ow-mapview{position:relative;min-height:0;border-radius:calc(var(--gx-radius) * .8);overflow:hidden;box-shadow:inset 0 0 0 1px rgba(127,127,127,.35);background:#000}
.gx-ow-mapcanvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}
.gx-ow-nomap{padding:2em;color:#fff}
.gx-ow-zoom{position:absolute;right:.5em;top:.5em;display:flex;flex-direction:column;gap:.3em}
.gx-ow-zbtn{width:2.3em;min-height:2.3em!important;padding:0!important;border-radius:50%!important}
.gx-ow-howto{position:absolute;left:.5em;bottom:.5em;right:3.5em;font-size:.76em;font-weight:600;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none}
.gx-ow-side{display:flex;flex-direction:column;gap:.6em;min-height:0}
.gx-ow-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:.35em;padding:.15em;margin:-.15em;touch-action:pan-y;overscroll-behavior:contain}
.gx-ow-entry{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:.6em!important;min-height:2.6em!important;padding:.35em .6em!important;
  font-family:${BODY}!important;text-transform:none!important;letter-spacing:0!important;flex:none}
.gx-ow-entry>span:last-child{display:flex;flex-direction:column;min-width:0}
.gx-ow-entry b{font-weight:800;line-height:1.2;overflow:hidden;text-overflow:ellipsis}
.gx-ow-entry small{font-size:.78em;opacity:.8;line-height:1.2}
.gx-ow-entry.is-goal{box-shadow:inset 3px 0 0 #ffd23f}
.gx-ow-legend{flex:none;display:flex;flex-wrap:wrap;gap:.25em .7em;font-size:.74em;font-weight:600;color:var(--gx-ink-dim);
  padding-top:.5em;border-top:1px solid rgba(127,127,127,.3)}
.gx-ow-leg{display:inline-flex;align-items:center;gap:.35em}
.gx-ow-leg .gx-ow-badge{width:1.35em;height:1.35em}
.gx-ow-line{display:inline-block;width:1.4em;height:.32em;border-radius:99px;box-shadow:0 0 0 1px rgba(0,0,0,.4)}
.gx-ow-craft{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:.8em;padding:.15em;margin:-.15em;touch-action:pan-y;overscroll-behavior:contain}
.gx-ow-group{display:flex;flex-direction:column;gap:.35em}
.gx-ow-gtitle{display:flex;align-items:center;gap:.45em;margin:0;font-size:.8em;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--gx-ink-dim)}
.gx-ow-near{margin-left:auto;letter-spacing:.04em;font-size:.95em;color:var(--gx-bad)}
.gx-ow-near.is-on{color:var(--gx-good)}
.gx-root[data-theme="parchment"] .gx-ow-near.is-on,.gx-root[data-theme="cozy"] .gx-ow-near.is-on{color:#2f7a3c}
.gx-ow-recipe{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.7em;padding:.45em .55em;border-radius:var(--gx-radius);
  background:rgba(127,127,127,.12);border-left:3px solid transparent}
.gx-ow-recipe.is-ready{border-left-color:var(--gx-good);background:var(--gx-accent-soft)}
.gx-ow-rbody{display:flex;flex-direction:column;gap:.2em;min-width:0}
.gx-ow-rbody small{opacity:.7}
.gx-ow-inputs{display:flex;flex-wrap:wrap;gap:.3em}
.gx-ow-in{display:inline-flex;align-items:center;gap:.25em;padding:.05em .5em .05em .25em;border-radius:99px;background:rgba(0,0,0,.14);font-size:.8em;font-weight:600}
.gx-ow-in .gx-img,.gx-ow-in .gx-icon{width:1.15em;height:1.15em}
.gx-ow-in b{font-variant-numeric:tabular-nums}
.gx-ow-in small{opacity:.7;font-weight:600;margin-left:.15em}
.gx-ow-in.is-short small{color:var(--gx-bad);opacity:1;font-weight:800}
.gx-ow-rstatus{font-size:.82em;font-style:italic;color:var(--gx-ink-dim)}
.gx-ow-rstatus.is-ok{color:var(--gx-good);font-style:normal;font-weight:700}
.gx-root[data-theme="parchment"] .gx-ow-rstatus.is-ok,.gx-root[data-theme="cozy"] .gx-ow-rstatus.is-ok{color:#2f7a3c}
.gx-ow-make{display:flex;flex-direction:column;gap:.3em}
.gx-ow-mk{min-height:2em!important;padding:.2em .7em!important;font-size:.85em}
.gx-ow-items{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 15em;gap:.8em}
.gx-ow-grid{min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(5.6em,1fr));gap:.45em;align-content:start;padding:.2em;margin:-.2em;touch-action:pan-y}
.gx-ow-cell{position:relative;aspect-ratio:1;padding:0!important;min-height:0!important;border-radius:var(--gx-radius)!important}
.gx-ow-cell .gx-img,.gx-ow-cell .gx-icon{width:58%;height:58%}
.gx-ow-cell.is-sel{box-shadow:0 0 0 3px var(--gx-accent)}
.gx-ow-cell{flex-direction:column;gap:.15em!important;aspect-ratio:auto!important;padding:.45em .3em .35em!important;text-transform:none!important;letter-spacing:0!important;
  font-family:${BODY}!important}
.gx-ow-cell .gx-img,.gx-ow-cell .gx-icon{width:2.2em!important;height:2.2em!important}
.gx-ow-cell-name{font-size:.72em;font-weight:700;line-height:1.1;text-align:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gx-ow-cell-n{position:absolute;right:.35em;top:.25em;font-size:.8em;font-weight:900;font-variant-numeric:tabular-nums}
.gx-ow-detail{display:flex;flex-direction:column;gap:.5em;padding:.7em;border-radius:var(--gx-radius);background:rgba(127,127,127,.12);align-self:start}

/* weapon wheel */
.gx-ow-wheelwrap{background:radial-gradient(circle at center,rgba(0,0,0,.35),rgba(0,0,0,.75))}
.gx-ow-wheel{position:relative;width:min(27em,86cqmin);height:min(27em,86cqmin)}
.gx-ow-wheel-ring{position:absolute;inset:8%;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:radial-gradient(circle,rgba(0,0,0,.55) 0 38%,rgba(0,0,0,.25) 39% 100%)}
.gx-ow-wslot{position:absolute;width:5.2em;height:5.2em;min-height:0!important;padding:.3em!important;border-radius:50%!important;transform:translate(-50%,-50%);
  flex-direction:column;gap:.15em!important;font-size:.9em}
.gx-ow-wslot .gx-img,.gx-ow-wslot .gx-icon{width:2em;height:2em}
.gx-ow-wslot.is-cur{box-shadow:0 0 0 3px var(--gx-accent)}
.gx-ow-wname{font-size:.62em;line-height:1.05;text-align:center;max-width:7em}
.gx-ow-wheel-mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:42%;display:flex;flex-direction:column;align-items:center;text-align:center;gap:.25em;color:#fff;text-shadow:0 1px 3px #000}
.gx-ow-wheel-mid b{font-size:1.15em}
.gx-ow-wheel-mid span{font-size:.85em;font-variant-numeric:tabular-nums}
.gx-ow-wheel-mid small{font-size:.75em;opacity:.85;display:inline-flex;align-items:center;gap:.25em;flex-wrap:wrap;justify-content:center}

/* title */
.gx-ow-titlemenu{display:flex;flex-direction:column;gap:.5em;width:min(28em,90cqw);max-width:100%;margin-top:.6em;animation:gx-rise .5s ease both;text-shadow:none}
.gx-ow-tbtn{min-height:3em!important;padding:.45em 1em!important;width:100%}
.gx-ow-titlenote{font-size:.95em;font-weight:600;line-height:1.35;padding:.45em .8em;border-radius:.5em;background:rgba(0,0,0,.5);text-shadow:none}

.gx-ow-tbtn-next .gx-icon{transform:rotate(-90deg)}
.gx-ow-tbtn-prev .gx-icon{transform:rotate(90deg)}
/* On touch the layout's own Done button leaves build mode. */
.gx-ow[data-kind="touch"] .gx-ow-leave{display:none}
.gx-ow-taplayer{position:absolute;left:50%;right:0;top:22cqh;bottom:0;pointer-events:auto;touch-action:none}
.gx-ow-controls{max-height:62cqh;overflow:auto}
.gx-ow-cgroup{display:flex;flex-direction:column;margin-top:.35em}
.gx-ow-ctitle{display:flex;align-items:center;gap:.5em;font-size:.74em;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--gx-ink-dim);margin:.2em 0}
.gx-ow-cgroup.is-now .gx-ow-ctitle{color:var(--gx-accent)}
.gx-ow-ctitle small{padding:0 .5em;border-radius:99px;background:var(--gx-accent);color:var(--gx-accent-ink);letter-spacing:.06em}
.gx-ow-tchip{color:inherit;background:var(--gx-accent-soft)}
/* touch: the minimap goes top-left (thumbs cover the bottom corners), gauges beside it */
.gx-ow[data-kind="touch"] .gx-ow-cluster{bottom:auto;top:calc(var(--gx-et) + 2.4em);width:auto;max-width:44cqw}
.gx-ow[data-kind="touch"] .gx-ow-mini{width:8em;height:8em}
/* Right edge, above the touch buttons and below the mission panel. */
.gx-ow[data-kind="touch"] .gx-ow-right{bottom:auto;top:30cqh}
/* #140: on touch the way-out line sits under the minimap it points at, not under the mission panel,
   where the weapon chip and the buttons leave it no room; no wider than the menu row. */
.gx-ow-cluster>.gx-ow-wayout{max-width:16em;margin-top:.2em}
.gx-ow[data-kind="touch"] .gx-ow-speed{display:none}
.gx-ow[data-kind="touch"] .gx-ow-build{bottom:auto;top:30cqh}

@container (max-height:520px){
  .gx-ow-mini{width:8.4em;height:8.4em}
  .gx-ow-cluster{width:15em;gap:.3em}
  .gx-ow-panel{width:min(18em,40cqw)}
  .gx-ow-instr{font-size:.95em!important}
  .gx-ow-fails li{font-size:.78em}
  .gx-ow-right{bottom:calc(var(--gx-eb) + 4.4em)}
  .gx-ow-car{width:10.5em}
  .gx-ow-mapbody{grid-template-columns:minmax(0,1fr) 13.5em}
  .gx-ow-legend{display:none}
  .gx-ow-entry{min-height:2.3em!important;padding:.25em .5em!important}
  .gx-ow-entry small{display:none}
  .gx-ow-items{grid-template-columns:minmax(0,1fr) 11em}
  .gx-ow-wanted-tip{font-size:.7em}
  /* A phone held sideways: the build bar sits in the top band between the minimap and the mission
     card, clear of the player, the ghost and the thumbs. */
  .gx-ow[data-kind="touch"] .gx-ow-build{top:var(--gx-et);max-width:min(46cqw,26em);font-size:.86em}
  /* The next-step card keeps its instruction, how and then lines; the map tip goes, and the weapon
     chip moves down so the card never runs under it. */
  .gx-ow-tipline{display:none}
  .gx-ow[data-kind="touch"] .gx-ow-right{top:36cqh}
}
.gx-ow-bag .gx-ow-close{margin-left:auto}
@container (max-width:480px){
  .gx-ow-bag{height:auto;max-height:94cqh}
  .gx-ow-items{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,auto) auto}
  .gx-ow-detail{align-self:stretch}
}
@container (max-aspect-ratio:3/4){
  .gx-ow[data-kind="touch"] .gx-ow-build{top:auto;bottom:calc(var(--gx-eb) + min(47cqw,18em));max-width:92cqw}
  .gx-ui:has(.gx-ow[data-kind="touch"]) .gx-center{left:4cqw;right:4cqw;top:54cqh}
}
@container (max-height:400px){
  .gx-ow-bag{height:auto;max-height:94cqh}
  .gx-ow[data-kind="touch"] .gx-ow-build{top:calc(var(--gx-et) + 5.6em)}
  .gx-ui:has(.gx-ow[data-kind="touch"]) .gx-center{left:26cqw;right:26cqw;top:33cqh}
  .gx-ui:has(.gx-ow[data-kind="touch"]) .gx-banner{padding-inline:.6em}
  .gx-ui:has(.gx-ow[data-kind="touch"]) .gx-banner-title{font-size:1.5em}
  .gx-ow[data-kind="touch"] .gx-ow-cluster{font-size:.86em}
  .gx-ow[data-kind="touch"] .gx-ow-wanted-tip,.gx-ow[data-kind="touch"] .gx-ow-clock{display:none}
  .gx-ow[data-kind="touch"] .gx-ow-right{top:27cqh;flex-direction:row-reverse;font-size:.86em}
  .gx-ui:has(.gx-ow[data-kind="touch"]) .gx-tc .gx-hint{margin-top:7.4em}
  .gx-ow[data-kind="touch"] .gx-fl-top{right:44cqw}
}
@container (max-aspect-ratio:3/4){
  .gx-ow[data-kind="touch"] .gx-ow-panel{top:calc(var(--gx-et) + 2.2em);width:min(21em,46cqw)}
  .gx-ow[data-kind="touch"] .gx-ow-right{top:max(30cqh,16em)}
  .gx-ow[data-kind="touch"] .gx-ow-wanted-tip{display:none}
}
@container (max-width:700px){
  .gx-ow-mapbody{grid-template-columns:minmax(0,1fr) 12.5em}
  .gx-ow-where{display:none}
}
@container (max-width:480px){
  .gx-ow-mapbar{flex-wrap:wrap;gap:.4em}
  .gx-ow-mapbar .gx-ow-close{margin-left:auto}
  .gx-ow-mapbody{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1.1fr) minmax(0,1fr)}
  .gx-ow-howto{display:none}
  .gx-ow-legend{display:none}
}
`;

const STYLE_ID = "gx-open-styles";

export function injectOpenStyles(doc: Document | undefined = typeof document === "undefined" ? undefined : document): void {
  if (!doc) return;
  injectStyles(doc);
  const existing = doc.getElementById(STYLE_ID);
  if (existing) {
    if (existing.textContent !== OPEN_CSS) existing.textContent = OPEN_CSS;
    return;
  }
  const el = doc.createElement("style");
  el.id = STYLE_ID;
  el.textContent = OPEN_CSS;
  doc.head.appendChild(el);
}

export { OPEN_CSS, DISPLAY as OPEN_DISPLAY_FONT };
