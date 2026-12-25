const css = String.raw;

export const STAR_MASK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 18l-6.3 3.4L7 14.3l-5.2-5 7.1-.9z'/%3E%3C/svg%3E")`;
export const HEART_MASK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 22'%3E%3Cpath d='M12 21s-1.2-.8-2.9-2.1C5.6 16.1 2 12.8 2 8.6 2 5.5 4.4 3 7.4 3c1.9 0 3.6 1 4.6 2.5C13 4 14.7 3 16.6 3 19.6 3 22 5.5 22 8.6c0 4.2-3.6 7.5-7.1 10.3C13.2 20.2 12 21 12 21z'/%3E%3C/svg%3E")`;
export const PIXEL_HEART_MASK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 9 8' shape-rendering='crispEdges'%3E%3Cpath d='M1 0h3v1h1V0h3v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z'/%3E%3C/svg%3E")`;

export const BASE_CSS = css`
& .gx-ui{font-family:var(--gk-body);color:var(--gk-ink);--gx-font-display:var(--gk-display);--gx-font-body:var(--gk-body);
  --gk-accent:var(--gk-game);--gk-fade:.5s;--gk-bar-h:0em;--gk-back:rgba(0,0,0,.45);--gk-hp:var(--gk-accent);--gk-good:#62d88f;--gk-bad:#ff5a5a;--gk-warn:#ffbf47;
  --gk-shadow:0 1px 2px rgba(0,0,0,.9),0 0 10px rgba(0,0,0,.55);--gk-label:.7em;--gk-value:1.6em;--gk-track:.1em;--gk-caps:uppercase}
& .gk-hud{position:absolute;inset:0;pointer-events:none}
& .gx-wp{--gx-wp:var(--gk-accent)}
& .gx-wp-label{font-family:var(--gk-body)}
& .gk-r{position:absolute;display:flex;flex-direction:column;gap:.55em;pointer-events:none;max-width:36cqw;min-width:0}
& .gk-tl{left:var(--gx-el);top:calc(var(--gx-et) + var(--gk-top-h,0em));align-items:flex-start}
& .gk-tc{left:50%;top:calc(var(--gx-et) + var(--gk-top-h,0em));transform:translateX(-50%);align-items:center;text-align:center;width:min(38em,44cqw);max-width:none}
& .gk-tr{right:var(--gx-er);top:calc(var(--gx-et) + var(--gk-top-h,0em));align-items:flex-end;text-align:right}
& .gk-ml{left:var(--gx-el);top:36cqh;align-items:flex-start;max-width:26cqw}
& .gk-mr{right:var(--gx-er);top:36cqh;align-items:flex-end;text-align:right;max-width:26cqw}
& .gk-bl{left:var(--gx-el);bottom:calc(var(--gx-eb) + var(--gk-bottom-h,0em));align-items:flex-start}
& .gk-bc{left:50%;bottom:calc(var(--gx-eb) + var(--gk-bottom-h,0em));transform:translateX(-50%);align-items:center;text-align:center;width:min(34em,40cqw);max-width:none}
& .gk-br{right:var(--gx-er);bottom:calc(var(--gx-eb) + var(--gk-bottom-h,0em));align-items:flex-end;text-align:right}
& .gk-top,& .gk-bottom{left:0;right:0;max-width:none;flex-direction:row;align-items:center;justify-content:center;gap:1.2em;
  padding:0 max(var(--gx-er),.8em) 0 max(var(--gx-el),.8em);height:var(--gk-bar-h)}
& .gk-top{top:0;padding-top:env(safe-area-inset-top);box-sizing:content-box}
& .gk-bottom{bottom:0;padding-bottom:env(safe-area-inset-bottom);box-sizing:content-box}
& .gk-hud[data-bar="top"]{--gk-top-h:var(--gk-bar-h)}
& .gk-hud[data-bar="bottom"]{--gk-bottom-h:var(--gk-bar-h)}
& .gk-fx{inset:0;max-width:none;display:block}
& .gk-aim{width:0;height:0;max-width:none;overflow:visible;display:block}
& .gk-hero{width:0;height:0;max-width:none;overflow:visible;align-items:center;justify-content:flex-end;gap:.3em;padding-bottom:.6em;box-sizing:content-box}
& .gk-aim>*{position:absolute;left:2.6em;top:1.5em;white-space:nowrap}
& .gk-aim[data-at="hero"]>*{left:1.6em;top:-3.2em}
& .gx-ui[data-kind="touch"] .gk-aim:not([data-at="hero"])>*{left:auto;right:2.6em}
& .gk-hero>*{flex:none;white-space:nowrap;max-width:none}

& .gk-el{position:relative;pointer-events:none;transition:opacity var(--gk-fade) ease;min-width:0;max-width:100%}
& .gk-el.is-idle{opacity:0}
& .gk-r>.gk-el:empty{display:none!important}
& .gk-k{font-size:var(--gk-label);letter-spacing:var(--gk-track);text-transform:var(--gk-caps);color:var(--gk-dim);font-weight:600;white-space:nowrap}
& .gk-num{font-family:var(--gk-numf);font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
& .gk-track{position:relative;display:block;height:.45em;background:var(--gk-back);overflow:hidden}
& .gk-fill,& .gk-trail{position:absolute;inset:0 auto 0 0;display:block}
& .gk-fill{background:var(--gk-accent);transition:width .2s ease}
& .gk-trail{background:#fff;opacity:.55;transition:width .6s ease .3s}
& .gk-ico{display:inline-flex;width:1.25em;height:1.25em;flex:none;align-items:center;justify-content:center}
& .gk-ico>*{width:100%;height:100%}
& .gk-el svg{width:1.1em;height:1.1em;flex:none}

& .gk-health{display:flex;align-items:center;gap:.6em}
& .gk-health .gk-track{width:12em;--gk-accent:var(--gk-hp)}
& .gk-health.is-low .gk-fill,& .gk-health.is-low .gk-cell.is-on{background:var(--gk-bad)}
& .gk-health.is-low{animation:gk-throb .9s ease-in-out infinite}
& .gk-health.is-hurt{animation:gk-jolt .3s ease}
& .gk-hp-num{min-width:3ch;text-align:left}
& .gk-cells{display:flex;gap:2px}
& .gk-cell{width:.62em;height:1.05em;background:var(--gk-back)}
& .gk-cell.is-on{background:var(--gk-hp)}
& .gk-units{display:flex;flex-wrap:wrap;gap:.22em;max-width:11em}
& .gk-unit{width:1.3em;height:1.2em;background:linear-gradient(90deg,var(--gk-hp) calc(var(--gk-f)*100%),var(--gk-back) 0);
  -webkit-mask:var(--gk-unit-mask) center/contain no-repeat;mask:var(--gk-unit-mask) center/contain no-repeat;filter:drop-shadow(0 1px 0 rgba(0,0,0,.6))}
& .gk-health[data-form="pips"] .gk-unit{width:.7em;height:.7em;border-radius:50%;-webkit-mask:none;mask:none;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
& .gk-veil{position:absolute;inset:0;pointer-events:none;transition:box-shadow .35s ease;
  --gk-h:max(0,calc((var(--gk-harm) - .15)*1.18));box-shadow:inset 0 0 calc(3em + var(--gk-h)*14em) calc(var(--gk-h)*4.5em) rgba(150,6,16,calc(var(--gk-h)*.9))}
& .gk-veil.is-hurt{animation:gk-flash .45s ease}
& .gk-veil.is-low{animation:gk-pulse 1s ease-in-out infinite}

& .gk-objective{display:flex;flex-direction:column;gap:.22em;width:max-content;max-width:min(24em,100%);text-align:left}
& .gk-obj-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:.15em .6em}
& .gk-obj-head:empty{display:none}
& .gk-obj-next .gk-k{color:var(--gk-accent);margin-right:.4em}
& .gk-obj-title{font-size:1.2em;line-height:1.1;min-width:0;overflow-wrap:anywhere}
& .gk-obj-timer{margin-left:auto;font-size:1.15em;color:var(--gk-warn)}
& .gk-obj-timer.is-low{color:var(--gk-bad);animation:gk-throb .7s ease-in-out infinite}
& .gk-obj-line{display:flex;gap:.7em;align-items:baseline;line-height:1.3;text-wrap:pretty}
& .gk-obj-dist{color:var(--gk-accent);white-space:nowrap;font-weight:600}
& .gk-obj-why{font-size:.86em;color:var(--gk-dim);line-height:1.3}
& .gk-obj-prog{display:flex;align-items:center;gap:.6em;font-size:.88em}
& .gk-obj-prog .gk-track{flex:1;min-width:6em;height:.3em}
& .gk-obj-fails{list-style:none;margin:0;padding:0;font-size:.84em;color:var(--gk-warn);line-height:1.3}
& .gk-obj-sides{list-style:none;margin:.25em 0 0;padding:0;font-size:.86em;color:var(--gk-dim);display:flex;flex-direction:column;gap:.1em}
& .gk-obj-sides li{display:flex;gap:.6em;justify-content:space-between}
& .gk-obj-more{font-size:.86em}
& .gk-obj-more:empty{display:none}
& .gk-hud:not([data-density="full"]) .gk-obj-more .gx-cl-after{display:none}
& .gk-obj-more .gx-cl-how{font-size:1em}
& .gk-objective[data-form="line"] .gk-obj-title,& .gk-objective[data-form="line"] .gk-obj-step,& .gk-objective[data-form="line"] .gk-obj-more,
& .gk-objective[data-form="marquee"] .gk-obj-more{display:none}

& .gk-map{display:flex;flex-direction:column;gap:.3em;align-items:inherit}
& .gk-mini{position:relative;width:var(--gk-map,10.5em);height:var(--gk-map,10.5em);overflow:hidden;flex:none}
& .gk-mini canvas{position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:0}
& .gk-map[data-form="round"] .gk-mini{border-radius:50%}
& .gk-place{font-size:.82em;letter-spacing:var(--gk-track);text-transform:var(--gk-caps);max-width:15em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
& .gk-route{display:flex;gap:.5em;align-items:baseline;font-size:.86em;max-width:15em}
& .gk-route span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
& .gk-route b{color:#ffd23f}
& .gk-route.is-own b{color:#e879f9}

& .gk-compass{position:relative;width:min(32em,40cqw);height:1.9em}
& .gk-compass-window{position:absolute;inset:0;overflow:hidden;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent);mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent)}
& .gk-compass-track{position:relative;height:100%;will-change:transform}
& .gk-tick{position:absolute;top:0;width:1px;height:.35em;background:currentColor;opacity:.55}
& .gk-tick.is-major{height:.6em;opacity:1}
& .gk-tick b,& .gk-tick small{position:absolute;top:.75em;left:50%;transform:translateX(-50%);font-size:.72em;font-weight:600;letter-spacing:.08em;font-style:normal}
& .gk-tick small{font-size:.56em;opacity:.7;font-family:var(--gk-numf)}
& .gk-tick.is-north b{color:var(--gk-accent)}
& .gk-compass-needle{position:absolute;left:50%;top:-.25em;width:2px;height:.75em;margin-left:-1px;background:var(--gk-ink)}
& .gk-compass-mark{position:absolute;top:-.5em;width:.62em;height:.62em;margin-left:-.31em;transform:rotate(45deg);background:var(--gk-accent);opacity:0;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
& .gk-compass-foot{display:flex;justify-content:center;gap:.9em;align-items:baseline;font-size:.78em;margin-top:.15em}
& .gk-compass-read{opacity:.75}

& .gk-wanted{display:flex;flex-direction:column;gap:.25em;align-items:inherit}
& .gk-wanted-row{display:flex;align-items:center;gap:.6em}
& .gk-marks{display:inline-flex;gap:.18em}
& .gk-mark{width:1.15em;height:1.15em;background:var(--gk-back);-webkit-mask:var(--gk-mark-mask) center/contain no-repeat;mask:var(--gk-mark-mask) center/contain no-repeat}
& .gk-mark.is-on{background:var(--gk-warn)}
& .gk-wanted.is-chased .gk-mark.is-on{animation:gk-throb .8s ease-in-out infinite}
& .gk-escape{width:7.4em;height:.2em}
& .gk-escape .gk-fill{background:var(--gk-good)}
& .gk-wanted-tip{font-size:.82em;max-width:17em;line-height:1.25}
& .gk-edge{position:fixed;inset:0;pointer-events:none}

& .gk-clock{display:flex;flex-direction:column;gap:.1em;align-items:inherit}
& .gk-clock-row{display:inline-flex;align-items:center;gap:.45em}
& .gk-clock-warn{color:var(--gk-warn);font-size:.86em}

& .gk-money{display:flex;align-items:center;gap:.4em;position:relative}
& .gk-money-row{display:inline-flex;align-items:center;gap:.4em}
& .gk-money-n{min-width:2ch}
& .gk-rise{position:absolute;right:calc(100% + .6em);top:50%;translate:0 -50%;color:var(--gk-good);animation:gk-rise 1.7s ease both;white-space:nowrap;font-size:.9em}
& .gk-tl .gk-rise,& .gk-ml .gk-rise,& .gk-bl .gk-rise{right:auto;left:calc(100% + .6em)}
& .gk-rise.is-down{color:var(--gk-bad)}

& .gk-weapon-btn{pointer-events:auto;cursor:pointer;display:inline-flex;align-items:center;gap:.55em;color:inherit;text-align:left}
& .gk-weapon-name{font-size:.86em;max-width:11em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
& .gk-ammo{display:inline-flex;align-items:baseline;gap:.25em}
& .gk-mag{font-size:var(--gk-value);line-height:.9;min-width:2ch;text-align:right;font-weight:700}
& .gk-reserve{opacity:.8}
& .gk-reserve i{font-style:normal;opacity:.6;margin-right:.1em}
& .gk-rounds{display:none}
& .gk-weapon.is-low .gk-mag{color:var(--gk-warn)}
& .gk-weapon.is-empty .gk-mag{color:var(--gk-bad)}
& .gk-weapon.is-reload .gk-mag{opacity:.35}
& .gk-weapon.is-swap .gk-weapon-ico,& .gk-weapon.is-swap .gk-mag,& .gk-weapon.is-swap .gk-reserve{opacity:.35}
& .gk-weapon-key{font-size:.8em;opacity:.8}

& .gk-vehicle{display:flex;align-items:flex-end;gap:.7em}
& .gk-speed{display:inline-flex;align-items:baseline;gap:.3em;position:relative}
& .gk-speed-n{font-size:var(--gk-value);line-height:.9;min-width:3ch;text-align:right;font-weight:700}
& .gk-speed-arc{display:none}
& .gk-vehicle-info{display:flex;flex-direction:column;gap:.25em;align-items:flex-start;min-width:6em}
& .gk-vehicle-name{font-size:.82em;white-space:nowrap}
& .gk-cond{width:100%;height:.22em}
& .gk-cond .gk-fill{background:var(--gk-good)}
& .gk-vehicle.is-low .gk-cond .gk-fill{background:var(--gk-bad)}

& .gk-buttons,& .gk-menu{display:flex;gap:.4em;pointer-events:auto}
& .gk-ibtn{width:2.2em;height:2.2em;display:grid;place-items:center;cursor:pointer;pointer-events:auto;color:var(--gk-ink);opacity:.8}
& .gk-ibtn:hover,& .gk-ibtn:focus{opacity:1}
& .gk-ibtn svg{width:1.15em;height:1.15em}
& .gx-ui[data-kind="touch"] .gk-ibtn{width:3.1em;height:3.1em;opacity:1}

& .gk-r .gx-center{position:static;inset:auto;transform:none;gap:.5em;align-items:inherit}
& .gk-r .gx-toasts{margin:0;align-items:inherit}
& .gk-r .gx-hint{margin:0!important;max-width:100%}
& .gk-r .gx-boss{position:static;width:min(30em,40cqw);max-width:100%}
& .gk-r .gx-banner{position:static;width:auto;max-width:100%}
& .gk-r .gx-brief,& .gk-r .gx-objcard{position:static;max-width:min(26em,100%)}
& .gk-r .gx-bark{position:static}
& .gk-r .gx-interact{position:static}
& .gk-r .gx-counters{display:flex;flex-wrap:wrap;gap:.4em;justify-content:inherit}
& .gk-r .gx-xp{position:static}
& .gk-tr .gx-counters,& .gk-br .gx-counters,& .gk-mr .gx-counters{justify-content:flex-end}
& .gk-hud [data-gx-ui]{pointer-events:auto}

& .gk-flesh .gx-fl-col{justify-content:flex-end;left:var(--gx-el);top:calc(var(--gx-et) + var(--gk-fl-coltop,11em));bottom:calc(var(--gx-eb) + var(--gk-fl-colbottom,15em));width:min(14em,26cqw)}
& .gk-flesh .gx-fl-top{top:calc(var(--gk-tc-end,calc(var(--gx-et) + var(--gk-fl-top,9em))) + .6em);left:30cqw;right:30cqw}
& .gk-flesh .gx-fl-bottom{bottom:calc(var(--gx-eb) + var(--gk-bottom-h,0em) + var(--gk-fl-bottom,8.5em));left:0;right:0;margin-inline:auto;width:min(28em,44cqw)}
& .gx-ui[data-kind="touch"] .gk-flesh .gx-fl-col{left:var(--gx-el);top:calc(var(--gx-et) + 13em);bottom:calc(var(--gx-eb) + 13em);width:min(12em,22cqw);font-size:.86em}
& .gx-ui[data-kind="touch"] .gk-flesh .gx-fl-top{left:26cqw;right:26cqw;font-size:.9em}
& .gx-ui[data-kind="touch"] .gk-flesh .gx-fl-bottom{bottom:calc(var(--gx-eb) + .6em);width:min(22em,36cqw);font-size:.9em}

& .gk-captions{position:absolute;left:50%;bottom:calc(var(--gx-eb) + var(--gk-bottom-h,0em) + 20cqh);transform:translateX(-50%);width:min(40em,64cqw);text-align:center;pointer-events:none}
& .gk-caption{font-size:1.15em;line-height:1.4;text-shadow:var(--gk-shadow);animation:gk-cap 3.4s ease both;text-wrap:balance}

& .gx-ow-failwrap{align-items:flex-end;justify-content:center;background:linear-gradient(180deg,transparent 55%,rgba(0,0,0,.6))}
& .gx-ow-failed{flex-direction:row;flex-wrap:wrap;align-items:center;gap:.6em 1.4em;width:min(60em,94cqw);max-width:none;margin-bottom:calc(var(--gx-eb) + 1em);padding:.9em 1.2em;animation:gk-up .18s ease both}
& .gx-ow-failed .gx-modal-title{font-size:1.3em}
& .gx-ow-failed .gx-ow-why{margin:0;flex:1 1 14em}
& .gx-ow-failed .gx-ow-choices{display:flex;gap:.6em;margin-left:auto}
& .gx-ow-failed .gx-ow-choice{min-height:2.6em;padding:.4em 1.1em}
& .gx-ow-failed .gx-ow-choice-d{display:none}

& .gx-screen,& .gx-modal,& .gx-scrim,& .gx-dead,& .gx-dlg{animation-duration:.09s!important}
& .gx-title-art{animation:none}

@keyframes gk-throb{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes gk-jolt{0%{transform:translateX(0)}30%{transform:translateX(-.25em)}60%{transform:translateX(.2em)}100%{transform:translateX(0)}}
@keyframes gk-flash{0%{background:rgba(190,10,24,.35)}100%{background:rgba(190,10,24,0)}}
@keyframes gk-pulse{0%,100%{opacity:1}50%{opacity:.72}}
@keyframes gk-rise{0%{opacity:0;transform:translateY(-.3em)}15%{opacity:1;transform:translateY(0)}75%{opacity:1}100%{opacity:0;transform:translateY(.6em)}}
@keyframes gk-cap{0%{opacity:0;transform:translateY(.4em)}9%{opacity:1;transform:translateY(0)}88%{opacity:1}100%{opacity:0}}
@keyframes gk-up{0%{opacity:0;transform:translateY(1em)}100%{opacity:1;transform:translateY(0)}}
@keyframes gk-pop{0%{transform:scale(1.5);opacity:0}60%{transform:scale(.94);opacity:1}100%{transform:scale(1)}}
& .gk-r .gx-toast,& .gk-r .gx-hint,& .gk-r .gx-banner,& .gk-r .gk-obj-line{animation:gk-in-drop var(--gk-ms,.22s) ease backwards}
&[data-enter="fade"] .gk-r .gx-toast,&[data-enter="fade"] .gk-r .gx-hint,&[data-enter="fade"] .gk-r .gx-banner,&[data-enter="fade"] .gk-r .gk-obj-line{animation-name:gk-in-fade}
&[data-enter="draw"] .gk-r .gx-toast,&[data-enter="draw"] .gk-r .gx-hint,&[data-enter="draw"] .gk-r .gx-banner,&[data-enter="draw"] .gk-r .gk-obj-line{animation-name:gk-in-draw;animation-timing-function:linear}
&[data-enter="pop"] .gk-r .gx-toast,&[data-enter="pop"] .gk-r .gx-hint,&[data-enter="pop"] .gk-r .gx-banner,&[data-enter="pop"] .gk-r .gk-obj-line{animation-name:gk-in-pop;animation-timing-function:cubic-bezier(.2,1.5,.4,1)}
&[data-enter="focus"] .gk-r .gx-toast,&[data-enter="focus"] .gk-r .gx-hint,&[data-enter="focus"] .gk-r .gx-banner,&[data-enter="focus"] .gk-r .gk-obj-line{animation-name:gk-in-focus}
&[data-enter="settle"] .gk-r .gx-toast,&[data-enter="settle"] .gk-r .gx-hint,&[data-enter="settle"] .gk-r .gx-banner,&[data-enter="settle"] .gk-r .gk-obj-line{animation-name:gk-in-settle}
&[data-enter="step"] .gk-r .gx-toast,&[data-enter="step"] .gk-r .gx-hint,&[data-enter="step"] .gk-r .gx-banner,&[data-enter="step"] .gk-r .gk-obj-line{animation-name:gk-in-fade;animation-timing-function:steps(2)}
@keyframes gk-in-drop{0%{opacity:0;transform:translateY(-.5em)}}
@keyframes gk-in-fade{0%{opacity:0}}
@keyframes gk-in-draw{0%{clip-path:inset(0 100% 0 0)}100%{clip-path:inset(0 0 0 0)}}
@keyframes gk-in-pop{0%{opacity:0;transform:scale(.7)}}
@keyframes gk-in-focus{0%{opacity:0;filter:blur(.5em)}}
@keyframes gk-in-settle{0%{opacity:0;transform:translateY(-.7em) rotate(-2.5deg)}}
@keyframes gk-blink{0%,69%{opacity:1}70%,100%{opacity:0}}
@keyframes gk-pulse{0%,100%{filter:none}50%{filter:brightness(1.7) drop-shadow(0 0 .45em currentColor)}}
& .gk-el.is-pulse .gk-compass-mark,& .gk-el.is-pulse .gk-route b,& .gk-el.is-pulse .gk-obj-dist{animation:gk-pulse .7s ease-in-out infinite}
@keyframes gk-slam{0%{transform:scale(2.6) rotate(-7deg);opacity:0}55%{transform:scale(.92) rotate(-4deg);opacity:1}100%{transform:scale(1) rotate(-4deg)}}

@media (prefers-reduced-motion:reduce){
  & .gk-el,& .gk-compass-mark,& .gk-route b,& .gk-obj-dist,& .gk-veil,& .gk-caption,& .gk-rise,& .gk-mark,& .gx-banner,& .gk-r .gx-toast,& .gk-r .gx-hint,& .gk-r .gk-obj-line,& .gx-dead-title,& .gx-prompt,& .gx-prompt>span{animation:none!important;transition:none!important}
}
& .gx-prompt .gx-key{background:transparent;color:inherit;border-color:currentColor}
& .gx-ui[data-now="dialogue"] .gk-bl,& .gx-ui[data-now="dialogue"] .gk-bc,& .gx-ui[data-now="dialogue"] .gk-br{opacity:0}
& .gx-ui[data-kind="touch"] .gk-hud{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto;align-items:start;column-gap:.7em;box-sizing:border-box;
  padding:calc(var(--gx-et) + var(--gk-top-h,0em)) var(--gx-er) 0 var(--gx-el);--gk-map:7.4em}
& .gx-ui[data-kind="touch"] .gk-tl,& .gx-ui[data-kind="touch"] .gk-tc,& .gx-ui[data-kind="touch"] .gk-tr{position:static;transform:none;grid-row:1;width:auto}
& .gx-ui[data-kind="touch"] .gk-tl{grid-column:1;max-width:34cqw}
& .gx-ui[data-kind="touch"] .gk-tc{grid-column:2;justify-self:center;max-width:100%}
& .gx-ui[data-kind="touch"] .gk-tr{grid-column:3;max-width:42cqw}
& .gx-ui[data-kind="touch"] .gk-bc{bottom:calc(var(--gx-eb) + .5em);width:min(20em,32cqw)}
& .gx-ui[data-kind="touch"] .gk-hud:has(.gk-bc>.gk-el:not(:empty))~.gk-flesh .gx-fl-bottom,& .gx-ui[data-kind="touch"] .gk-flesh:has(~.gk-hud .gk-bc>.gk-el:not(:empty)) .gx-fl-bottom{bottom:calc(var(--gx-eb) + 4.6em)}
& .gx-ui[data-kind="touch"] .gk-place{display:none}
& .gx-ui[data-kind="touch"] .gk-captions{left:42%;width:min(24em,38cqw);bottom:calc(var(--gx-eb) + 24cqh)}
& .gx-ui[data-kind="touch"]:has(.gk-flesh .gx-fl-top>*) .gk-tc .gk-toasts{display:none}
& .gx-ui[data-kind="touch"] .gk-compass{width:100%;max-width:26em}
& .gx-ui[data-kind="touch"] .gk-wanted-tip{display:none}
& .gx-ui[data-kind="touch"] .gk-tc .gx-toasts{align-items:center}
&~[data-gx-crosshair]>[data-part="hint"]{top:auto!important;bottom:27%!important;padding:.35em .9em!important;border-radius:999px!important;background:rgba(8,10,14,.5)!important;font-weight:500!important;letter-spacing:.02em!important}
`;
