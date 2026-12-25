const css = String.raw;

export const ITEMS = ".gk-health,.gk-power,.gk-objective,.gk-shape,.gk-weapon,.gk-vehicle,.gk-money,.gk-wanted,.gk-clock,.gk-counters,.gk-xp,.gk-boss,.gk-wave";
export const NOTES = ".gx-toast,.gx-hint,.gx-banner,.gx-bark,.gx-interact,.gx-brief,.gx-objcard";

export const MADE_BASE = css`
&{--gx-ink:var(--m-ink);--gx-ink-dim:var(--m-dim);--gx-accent:var(--m-acc);--gx-accent-ink:var(--m-paper);--gx-accent-soft:color-mix(in srgb,var(--m-acc) 22%,var(--m-paper));
  --gx-panel-bg:var(--m-paper);--gx-panel-border:1px solid var(--m-line);--gx-panel-outline:0 0 0 0 transparent;--gx-panel-shadow:0 0 0 0 transparent;--gx-panel-filter:none;--gx-radius:0px;
  --gx-chip-bg:var(--m-plate);--gx-btn-bg:var(--m-lift);--gx-btn-border:1px solid var(--m-line);--gx-btn-ink:var(--m-ink);--gx-btn-on-bg:var(--m-ink);--gx-btn-on-ink:var(--m-paper);--gx-btn-radius:0px;
  --gx-key-bg:var(--m-lift);--gx-key-ink:var(--m-ink);--gx-key-border:var(--m-line);--gx-float-ink:var(--m-ink);--gx-float-shadow:none;--gx-hp:var(--m-accent);--gx-boss:var(--m-bad);--gx-bar-back:color-mix(in srgb,var(--m-ink) 20%,transparent);
  --gx-good:var(--m-good);--gx-bad:var(--m-bad);--gx-warn:var(--m-warn);
  --gx-t-display-weight:var(--m-weight);--gx-t-display-track:var(--m-track);--gx-t-display-case:var(--m-case);--gx-t-body-weight:500;--gx-scrim:color-mix(in srgb,var(--m-sunk) 74%,transparent)}
& .gx-ui{--gk-display:var(--m-display);--gk-body:var(--m-body);--gk-numf:var(--m-num);--gk-ink:var(--m-ink);--gk-dim:var(--m-dim);--gk-accent:var(--m-acc);--gk-hp:var(--m-accent);
  --gk-good:var(--m-good);--gk-bad:var(--m-bad);--gk-warn:var(--m-warn);--gk-back:color-mix(in srgb,var(--m-ink) 20%,transparent);--gk-label:.76em;--gk-value:2em;--gk-track:0;--gk-caps:none;--gk-shadow:none;
  --gk-fade:.3s;--gk-map:10em;--gk-mark-mask:none;--gk-fl-top:10em;--gz-face:var(--m-sunk);--mp:.55em .8em;
  font-size:calc(clamp(12px,2.25cqmin,21px)*var(--m-size))}
& .gx-ui *{text-shadow:none}
& .gx-ui [data-gx-ui] button,& .gx-ui button{text-transform:none;letter-spacing:0}
& .md-dress{position:absolute;inset:0;pointer-events:none;display:block;z-index:0}
& .md-dress svg{overflow:visible}
& .gx-modal>.md-dress{border-radius:inherit}
& .gx-modal>*:not(.md-dress){position:relative;z-index:1}
& .gk-el .md-dress svg{width:auto;height:auto}
& .gk-gauge{position:relative;z-index:1;display:block}
& .gk-gauge .gz{--gz:var(--m-accent)}
& .gk-health.is-low .gz{--gz:var(--m-bad)}
& .gk-gauge .gz-track,& .gk-gauge .gz-cells,& .gk-gauge .gz-string{width:11em}
& .gk-gauge .gz-n{font-size:1.25em}
& .gk-gauge .gz-wave{width:11em!important;height:2.5em!important}
& .gk-gauge .gz-dial{width:6em!important;height:6em!important}
& .gk-gauge .gz-big{font-size:3.2em}
& .gz-face{stroke:var(--m-line)}
& .gk-health{flex-direction:column;align-items:flex-start;gap:.2em}
& .gk-k{color:var(--m-dim);font-weight:600}
& .gk-r :is(${ITEMS}):not(:empty){color:var(--m-ink);background:var(--m-plate);padding:var(--mp);box-sizing:border-box}
& .gk-r :is(.gk-xp,.gk-boss,.gk-wave,.gk-counters):not(:empty){background:none;padding:0}
& .gk-r .gk-wave>*{color:var(--m-ink);background:var(--m-plate)}
& .gk-power .gx-pw-head{gap:.45em}
& .gk-power .gx-pw-word{padding-left:.6em}
& .gk-shape{padding:0!important}
& .gk-shape .sh-open{background:none;padding:var(--mp)}
& .gk-shape .sh-strip{gap:0}
& .gx-ui[data-kind="touch"] .gk-shape .sh-strip{width:auto;min-width:min(13em,100%)}
& .gk-shape .sh-go{border-radius:0}
& .gk-shape .sh-day-mark{background:var(--m-paper)}
& .gk-power .gx-pw{max-width:none}
& .gk-obj-line{font-size:1.06em}
& .gk-obj-timer,& .gk-obj-dist{color:var(--m-acc)}
& .gk-obj-timer{color:var(--m-warn)}
& .gk-obj-fails{color:var(--m-warn)}
& .gk-route b,& .gk-route.is-own b{color:var(--m-acc)}
& .gk-place,& .gk-route{background:var(--m-plate);padding:.1em .5em;box-sizing:border-box}
& .gk-place{text-transform:none;letter-spacing:0}
& .gk-map{gap:0}
& .gk-mini{border:1px solid var(--m-line);background:var(--m-paper)}
& .gk-compass{background:var(--m-plate);height:2.1em;padding-top:.35em;box-sizing:content-box}
& .gk-mark{width:.6em;height:1em;background:var(--gk-back)}
& .gk-mark.is-on{background:var(--m-bad)}
& .gk-weapon{padding:0!important}
& .gk-weapon-btn{display:grid;grid-template-columns:auto auto;gap:.05em .7em;justify-items:end;align-items:center;padding:var(--mp);background:none;border:0;font:inherit}
& .gk-weapon-name{grid-column:1;font-size:.84em;color:var(--m-dim)}
& .gk-weapon-ico{grid-column:2;grid-row:1/3;width:2.1em;height:2.1em}
& .gk-ammo{grid-column:1}
& .gk-weapon-key{display:none}
& .gk-weapon.is-reload .gk-weapon-btn::after,& .gk-weapon.is-swap .gk-weapon-btn::after{content:"";grid-column:1/-1;justify-self:stretch;height:3px;background:linear-gradient(to right,var(--m-accent) calc(var(--gk-busy,1)*100%),var(--gk-back) 0)}
& .gk-ibtn,& .gk-menu .gx-iconbtn{background:var(--m-plate)!important;border:1px solid var(--m-line)!important;border-radius:var(--gx-radius)!important;opacity:1}
& .gk-r .gx-chip,& .gk-r .gx-counter{background:var(--m-plate);color:var(--m-ink);border:0;box-shadow:none;border-radius:0}
& .gk-r :is(${NOTES}){background:var(--m-plate);color:var(--m-ink);border:0;box-shadow:none;border-radius:0;padding:.45em .85em}
& .gx-banner-title{font-size:1.9em;line-height:1.02;color:var(--m-ink);-webkit-text-stroke:0}
& .gx-banner-sub{color:var(--m-acc);font-size:.92em;letter-spacing:0;text-transform:none;font-weight:600}
& .gx-banner-body{font-style:normal;color:var(--m-dim)}
& .gx-wp{--gx-wp:var(--m-accent)}
& .gx-wp-label{border-radius:0;background:var(--m-plate);color:var(--m-ink);border:0;box-shadow:none}
& .gk-caption{background:var(--m-plate);display:inline-block;padding:.35em 1em;text-shadow:none}
& .gx-tbtn{background:var(--m-plate);color:var(--m-ink);border:1px solid var(--m-line);box-shadow:none}
& .gx-tbtn-label{color:var(--m-ink);background:var(--m-plate);padding:.05em .4em;text-shadow:none;text-transform:none;letter-spacing:0;font-size:.68em;font-weight:600;z-index:2;bottom:-1.1em}
& .gx-tbtn .gx-icon{filter:none}
& .gx-tapicon{background:none!important;border:1px solid currentColor!important;color:inherit!important}
& .gx-tbtn.is-lit{background:var(--m-acc);color:var(--m-paper)}
& .gx-stick-base{background:color-mix(in srgb,var(--m-paper) 40%,transparent);border:1px solid var(--m-line);box-shadow:none}
& .gx-stick-knob{background:var(--m-plate);border:1px solid var(--m-ink);box-shadow:none}
& .gx-btn{box-shadow:none;font-weight:600}
& .gx-btn:focus,& .gx-btn:hover,& .gx-btn[data-on]{box-shadow:none;outline:0}
& .gx-btn:focus .gx-key,& .gx-btn:hover .gx-key{background:transparent;color:inherit;border-color:currentColor}
& .gx-key{border-radius:0;box-shadow:none;border-bottom-width:1px}
& .gx-bar{border-radius:0;box-shadow:none}
& .gx-portrait{border-radius:0;background-color:var(--m-lift);color:var(--m-ink)}
& .gx-modal{border-radius:0;box-shadow:0 1.2em 3em rgba(0,0,0,.4)}
& .gx-modal-title{font-size:calc(var(--m-title)*.8em);line-height:1}
& .gx-choice-n{border-radius:0}
& .gx-stat{background:none;border:0;border-top:1px solid var(--m-line);border-radius:0}
& .sb-board{--sb-card:var(--m-lift)}
& .sb-tab.is-on{background:var(--m-acc);border-color:var(--m-acc);color:var(--m-paper)}
& .sb-strings g:not(.is-clear){stroke:var(--m-acc);fill:var(--m-acc)}
& .gx-dlg-name{box-shadow:none}
& [data-at="board"]>:is(.md-clip,.md-bezel),& [data-at="talk"]>:is(.md-clip,.md-bezel),& .gx-shop .md-clip{display:none}

& .mb{width:100%;color:var(--m-ink)}
& .mb>*{position:relative;display:flex;flex-direction:column;gap:.3em;background:var(--m-plate);padding:.45em .9em;text-align:left}
& .gk-boss{width:min(30em,31cqw)}
& .mb .gz{--gz:var(--m-bad)}
& .mb .gz-track{height:.7em}
& .mb .gx-boss-name{font-size:1.3em;line-height:1;color:var(--m-ink)}
& .mb .gx-boss-title{font-size:.86em;color:var(--m-dim)}
& .mb-pips{display:inline-flex;gap:.3em;line-height:0}
& .mb-pips i{width:.6em;height:.6em;border:1px solid var(--m-ink)}
& .mb-pips i.is-on{background:var(--m-bad);border-color:var(--m-bad)}

& .gx-ui[data-title="made"] .gx-title{align-items:stretch;justify-content:stretch;padding:0;background:var(--m-paper);color:var(--m-ink)}
& .gx-ui[data-title="made"] .gx-title>.gx-title-shade{background:none}
& .mt-host{position:absolute;inset:0}
& .gx-title .gx-title-name,& .gx-title .gx-title-tag,& .gx-title .gx-title-goal,& .gx-title .gx-title-syn{margin:0;color:var(--m-ink);opacity:1;background:none;border:0;padding:0;-webkit-text-stroke:0;font-style:normal;transform:none;max-width:none;text-align:inherit;font-weight:500}
& .gx-title .gx-title-name{font-weight:var(--m-weight);font-size:clamp(2em,calc(var(--m-title)*3.1cqmin + 1em),6.4em);line-height:.95;overflow-wrap:break-word}
& .gx-title .gx-title-tag{color:var(--m-dim);font-size:1.06em;line-height:1.3}
& .gx-title .gx-title-goal{display:flex;flex-direction:column;align-items:inherit;gap:.15em;font-size:1.06em;line-height:1.4}
& .gx-title-goal-k{color:var(--m-acc)!important;font-size:.84em;font-weight:700;letter-spacing:0;text-transform:none}
& .gx-title .gx-title-syn{font-size:.95em;color:var(--m-dim)}
& .gx-title .gx-prompt{margin:0;align-self:flex-start;background:var(--m-acc);color:var(--m-paper);border:0;border-radius:0;box-shadow:none;padding:.7em 1.2em;font-weight:700;font-size:1em;letter-spacing:0;text-transform:none;animation:none}
& .gx-title .gx-prompt:hover,& .gx-title .gx-prompt:focus{background:var(--m-ink);color:var(--m-paper);outline:0}
& .gx-title .gx-ow-titlemenu{width:min(24em,100%);margin:0;align-items:stretch;text-align:left}
& .gx-title .gx-ow-tbtn{align-items:flex-start;text-align:left}
& .gx-title .gx-ow-primary{background:var(--m-acc)!important;color:var(--m-paper)!important}
& .gx-title .gx-ow-primary .gx-ow-tbtn-d{color:inherit;opacity:1}
& .gx-title .gx-ow-primary:focus,& .gx-title .gx-ow-primary:hover{background:var(--m-ink)!important}

& .gx-intro .gx-title-art{filter:grayscale(1) brightness(.4)!important}
& .gx-intro .gx-title-shade{background:color-mix(in srgb,var(--m-paper) 82%,transparent)!important}
& .gx-intro .gx-intro-line{color:var(--m-ink);font-size:1.5em;line-height:1.45;background:var(--m-paper);padding:.7em 1.1em;max-width:min(30em,84cqw)}
& .gx-intro-foot{color:var(--m-ink);background:var(--m-plate);padding:.4em .8em}

& .gx-dead{background:color-mix(in srgb,var(--m-paper) 60%,transparent)}
& .gx-dead>*{z-index:1}
& .gx-dead-title{animation:none;color:var(--m-ink);font-size:calc(var(--m-title)*1.25em);line-height:1;-webkit-text-stroke:0;margin:0}
& .gx-dead .gx-dead-sub{font-style:normal;color:var(--m-ink);opacity:1!important;margin:0}
& .gx-dead .gx-btn{background:var(--m-acc)!important;color:var(--m-paper)!important;border:0!important;padding:.7em 1.4em}
& .gx-dead .gx-btn:focus,& .gx-dead .gx-btn:hover{background:var(--m-ink)!important}

& .gx-end-made{background:var(--m-paper);color:var(--m-ink)}
& .gx-end-made .gx-title-art{opacity:.3}
& .gx-end-host{position:absolute;inset:0;overflow:auto;display:grid;place-items:safe center;padding:max(var(--gx-et),1em) max(var(--gx-er),1em) max(var(--gx-eb),1em) max(var(--gx-el),1em);box-sizing:border-box}
& .me{width:100%;display:grid;place-items:center;min-height:0}
& .me>*{position:relative;background:var(--m-paper);display:flex;flex-direction:column;gap:1em;padding:1.8em 2em;width:min(48em,100%);box-sizing:border-box}
& .me .gx-end-title{margin:0;font-size:calc(var(--m-title)*1.15em);line-height:1;color:var(--m-ink);font-weight:var(--m-weight);animation:none}
& .me .gx-end-text{margin:0;font-size:1.12em;line-height:1.45;color:var(--m-ink);max-width:34em}
& .en-stats{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(7em,1fr));gap:.5em 1.2em}
& .en-stats>div{display:flex;flex-direction:column-reverse;border-top:1px solid var(--m-line);padding-top:.3em}
& .en-stats dt{font-size:.86em;color:var(--m-dim)}
& .en-stats dd{margin:0;font-size:1.5em;font-weight:700;line-height:1.1}
& .en-why li{padding-left:1.1em;position:relative}
& .en-why li::before{content:"";position:absolute;left:0;top:.55em;width:.45em;height:.45em;background:var(--m-acc)}
& .en-others{color:var(--m-dim);opacity:1}
& .me .gx-btn{align-self:flex-start;background:var(--m-acc)!important;color:var(--m-paper)!important;border:0!important;padding:.75em 1.4em}
& .me .gx-btn:focus,& .me .gx-btn:hover{background:var(--m-ink)!important}

& .gx-ui[data-wheel="made"] .gx-ow-wheel{position:relative;width:min(60em,92cqw);height:auto;display:flex;flex-wrap:wrap;gap:1px;background:var(--m-line);border:1px solid var(--m-line);border-radius:0}
& .gx-ui[data-wheel="made"] .gx-ow-wheel-ring{display:none}
& .gx-ui[data-wheel="made"] .gx-ow-wslot{position:relative!important;left:auto!important;top:auto!important;transform:none!important;flex:1 1 7.5em;width:auto;height:auto;min-height:7em;border:0!important;border-radius:0!important;clip-path:none!important;background:var(--m-paper)!important;color:var(--m-ink)}
& .gx-ui[data-wheel="made"] .gx-ow-wslot.is-cur{box-shadow:inset 0 -.3em 0 var(--m-accent)}
& .gx-ui[data-wheel="made"] .gx-ow-wslot:focus,& .gx-ui[data-wheel="made"] .gx-ow-wslot:hover{background:var(--m-ink)!important;color:var(--m-paper)!important}
& .gx-ui[data-wheel="made"] .gx-ow-wheel-mid{position:static;transform:none;flex:1 0 100%;box-sizing:border-box;width:auto;height:auto;border-radius:0;background:var(--m-paper);color:var(--m-ink);padding:.7em 1em;border:0;flex-direction:row;gap:1em;align-items:baseline;flex-wrap:wrap;justify-content:flex-start}
& .gx-tokchip{color:inherit;background:color-mix(in srgb,var(--m-ink) 12%,transparent);border-radius:.2em}
& .gx-ow-near{color:var(--m-bad)!important}
& .gx-ow-near.is-on{color:var(--m-good)!important}
& .gx-ow-recipe{background:var(--m-lift)!important;border-radius:0}
& .gx-ow-recipe.is-ready{border-left-color:var(--m-good)}
& .gx-ow-failwrap{background:linear-gradient(180deg,transparent 55%,color-mix(in srgb,var(--m-paper) 70%,transparent))}

&[data-enter="flicker"] .gk-r :is(.gx-toast,.gx-hint,.gx-banner,.gk-obj-line){animation-name:md-flicker;animation-timing-function:steps(1)}
&[data-enter="clunk"] .gk-r :is(.gx-toast,.gx-hint,.gx-banner,.gk-obj-line){animation-name:md-clunk;animation-timing-function:cubic-bezier(.3,1.7,.5,1)}
&[data-motion="still"] .gk-r :is(.gx-toast,.gx-hint,.gx-banner,.gk-obj-line){animation:none}
&[data-motion="snap"] .gz-fill,&[data-motion="snap"] .gz-needle{transition:none}
@keyframes md-flicker{0%{opacity:0}18%{opacity:1}30%{opacity:.2}44%{opacity:1}58%{opacity:.5}70%{opacity:1}}
@keyframes md-clunk{0%{opacity:0;transform:translateY(-.4em)}60%{opacity:1;transform:translateY(.12em)}100%{transform:none}}
@media (prefers-reduced-motion:reduce){& .gk-r :is(.gx-toast,.gx-hint,.gx-banner,.gk-obj-line){animation:none!important}}
`;
