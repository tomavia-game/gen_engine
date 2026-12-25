const css = String.raw;

export const DIEGETIC_CSS = css`
&{--gx-ink:#e9f1f5;--gx-ink-dim:rgba(233,241,245,.6);--gx-accent:var(--gk-game);--gx-accent-ink:#071015;--gx-accent-soft:rgba(160,220,255,.16);
  --gx-panel-bg:rgba(12,17,23,.62);--gx-panel-border:1px solid rgba(255,255,255,.2);--gx-panel-outline:inset 0 1px 0 rgba(255,255,255,.08);--gx-panel-shadow:0 1em 3em rgba(0,0,0,.45);--gx-panel-filter:blur(18px) saturate(1.1);--gx-radius:.9em;
  --gx-chip-bg:rgba(12,17,23,.42);--gx-btn-bg:rgba(255,255,255,.06);--gx-btn-border:1px solid rgba(255,255,255,.2);--gx-btn-ink:#e9f1f5;--gx-btn-on-bg:rgba(255,255,255,.92);--gx-btn-on-ink:#0b1116;--gx-btn-radius:.7em;
  --gx-key-bg:rgba(255,255,255,.12);--gx-key-ink:#fff;--gx-key-border:rgba(255,255,255,.4);--gx-float-ink:#e9f1f5;--gx-hp:var(--gk-game);--gx-boss:#ff6b57;--gx-bar-back:rgba(255,255,255,.14);
  --gx-t-display-weight:500;--gx-t-display-track:.14em;--gx-t-display-case:uppercase;--gx-t-body-weight:400;--gx-scrim:rgba(6,9,13,.5)}
& .gx-ui{--gk-display:"Oxanium","Eurostile","Trebuchet MS",system-ui,sans-serif;--gk-body:"Oxanium","Trebuchet MS",system-ui,sans-serif;--gk-numf:"Oxanium",ui-monospace,Menlo,monospace;
  --gk-ink:#e9f1f5;--gk-dim:rgba(233,241,245,.84);--gk-label:.66em;--gk-value:1.5em;--gk-track:.18em;--gk-fade:.7s;--gk-back:rgba(255,255,255,.16);
  --gk-accent:var(--gk-game);--gk-accent:color-mix(in srgb,var(--gk-game) 60%,#dff6ff);--gk-map:9.6em;--gk-unit-mask:none;--gk-fl-top:8em;font-size:clamp(12px,2.05cqmin,19px)}
& .gk-hud{text-shadow:0 0 2px rgba(0,0,0,.9),0 1px 3px rgba(0,0,0,.9),0 0 14px rgba(0,0,0,.7)}
& .gk-hud{background:linear-gradient(180deg,rgba(0,0,0,.5) 0,rgba(0,0,0,0) 26%,rgba(0,0,0,0) 82%,rgba(0,0,0,.28) 100%)}
& .gk-objective{gap:.15em;padding-left:1em}
& .gk-objective::before{content:"";position:absolute;left:0;top:.42em;width:.5em;height:.5em;transform:rotate(45deg);background:var(--gk-accent);box-shadow:0 0 .6em var(--gk-accent)}
& .gk-objective.is-idle{opacity:.78}
& .gk-obj-kind{display:none}
& .gk-obj-line{font-size:.98em;letter-spacing:.02em}
& .gk-obj-timer{margin:0;font-size:1.3em}
& .gk-obj-prog .gk-track{height:2px;flex:none;width:8em}
& .gk-weapon-btn{display:grid;grid-template-columns:auto;gap:.15em;justify-items:start}
& .gk-weapon-ico,& .gk-weapon-name,& .gk-weapon-key{display:none}
& .gk-ammo{display:grid;grid-template-columns:auto auto;align-items:baseline;gap:.1em .35em}
& .gk-mag{font-size:1.45em;font-weight:600;color:var(--gk-accent);text-shadow:0 0 .5em color-mix(in srgb,var(--gk-accent) 60%,transparent),0 1px 2px #000;min-width:0}
& .gk-reserve{font-size:.8em;opacity:.7}
& .gk-rounds{grid-column:1/-1;display:flex;gap:2px;max-width:8em;flex-wrap:wrap}
& .gk-rounds i{width:2px;height:.55em;background:rgba(255,255,255,.22);box-shadow:0 0 1px #000}
& .gk-rounds i.is-on{background:var(--gk-accent)}
& .gk-ammo em{grid-column:1/-1}
& .gk-weapon.is-reload .gk-rounds,& .gk-weapon.is-swap .gk-rounds{-webkit-mask-image:linear-gradient(to right,#000 calc(var(--gk-busy,1)*100%),rgba(0,0,0,.25) 0);mask-image:linear-gradient(to right,#000 calc(var(--gk-busy,1)*100%),rgba(0,0,0,.25) 0)}
& .gk-weapon.is-swap .gk-mag{opacity:.35;text-shadow:none}
& .gk-map{gap:.5em}
& .gk-mini{border-radius:1em;border:1px solid rgba(255,255,255,.35);box-shadow:0 0 0 .3em rgba(8,12,16,.55),0 0 1.6em color-mix(in srgb,var(--gk-accent) 35%,transparent);
  transform:perspective(28em) rotateX(34deg) rotateZ(-5deg);transform-origin:50% 100%}
& .gk-mini::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(255,255,255,.12),transparent 40%),repeating-linear-gradient(180deg,rgba(255,255,255,.04) 0 1px,transparent 1px 3px)}
& .gk-place{font-size:.66em;letter-spacing:.18em;opacity:.8}
& .gk-route{font-size:.8em}
& .gk-money,& .gk-clock{font-size:.9em;letter-spacing:.06em}
& .gk-money .gk-ico{width:.9em;height:.9em}
& .gk-edge{box-shadow:inset 0 0 0 .22em rgba(255,60,60,.0);animation:gk-siren 1s steps(1) infinite}
& .gk-wanted.is-searching .gk-edge{animation-duration:2.2s;opacity:.5}
& .gk-wanted[data-form="edge"]{position:absolute;right:var(--gx-er);top:var(--gx-et);align-items:flex-end;text-align:right}
& .gk-mark{width:.45em;height:1em;-webkit-mask:none;mask:none;border-radius:.2em;background:rgba(255,255,255,.2)}
& .gk-mark.is-on{background:#ff5a5a;box-shadow:0 0 .6em #ff5a5a}
& .gk-wanted-tip{font-size:.78em;opacity:.85}
& .gk-escape{height:1px;width:6em}
& .gk-vehicle{flex-direction:column;align-items:center;gap:.2em}
& .gk-speed{display:grid;place-items:center;width:10em;height:5.2em;align-content:end}
& .gk-speed-arc{display:block;position:absolute;left:0;top:0;width:10em;height:10em;border-radius:50%;
  background:conic-gradient(from 270deg,var(--gk-accent) calc(var(--gk-sp)*180deg),rgba(255,255,255,.18) 0 180deg,transparent 0);
  -webkit-mask:radial-gradient(circle,transparent 4.55em,#000 4.6em,#000 4.95em,transparent 5em);mask:radial-gradient(circle,transparent 4.55em,#000 4.6em,#000 4.95em,transparent 5em);
  clip-path:inset(0 0 50% 0);filter:drop-shadow(0 0 .4em color-mix(in srgb,var(--gk-accent) 60%,transparent))}
& .gk-speed-n{font-size:2.2em;font-weight:500;text-align:center;min-width:0}
& .gk-speed .gk-k{margin-top:-.2em}
& .gk-vehicle-info{align-items:center;min-width:8em}
& .gk-cond{height:2px}
& .gk-ibtn{border-radius:.7em;border:1px solid rgba(255,255,255,.3);background:rgba(12,17,23,.45);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
& .gk-health[data-form="pips"] .gk-unit{width:.42em;height:.9em;border-radius:.2em;background:linear-gradient(0deg,var(--gk-accent) calc(var(--gk-f)*100%),rgba(255,255,255,.25) 0);box-shadow:0 0 0 1px rgba(0,0,0,.55),0 0 .5em color-mix(in srgb,var(--gk-accent) 50%,transparent)}
& .gk-health[data-form="pips"] .gk-units{gap:.16em;flex-wrap:nowrap;max-width:none}

& .gk-r .gx-chip{background:none;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;padding:0}
& .gk-r .gx-toast{font-size:.86em;letter-spacing:.04em;opacity:.92}
& .gk-r .gx-toast::after{content:"";width:1.4em;height:1px;background:var(--gk-accent);margin-left:.3em}
& .gk-r .gx-hint{font-size:.92em;letter-spacing:.03em}
& .gk-r .gx-interact{background:rgba(12,17,23,.5);border:1px solid rgba(255,255,255,.28);border-radius:2em;padding:.25em .9em .25em .4em;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-weight:500}
& .gk-r .gx-banner{background:none;padding:.3em 0}
& .gk-r .gx-banner-title{font-size:1.7em;letter-spacing:.3em;font-weight:500;margin-right:-.3em}
& .gk-r .gx-banner-sub{font-size:.66em;letter-spacing:.3em;color:var(--gk-accent)}
& .gk-r .gx-banner-body{font-style:normal;font-size:.9em;opacity:.85}
& .gk-r .gx-brief,& .gk-r .gx-objcard{border-radius:.9em}
& .gk-r .gx-boss .gx-bar{height:.3em;box-shadow:none}
& .gk-r .gx-boss-name{letter-spacing:.24em;font-size:.86em}
& .gk-r .gx-slot-ring::before{background:rgba(12,17,23,.4);border:1px solid rgba(255,255,255,.35)}
& .gk-caption{letter-spacing:.06em;font-size:1.1em}

& .gx-modal-title{letter-spacing:.2em;font-size:1.3em}
& .gx-btn{font-weight:500;letter-spacing:.1em}
& .gx-btn:focus,& .gx-btn:hover,& .gx-btn[data-on]{box-shadow:0 0 1.2em rgba(255,255,255,.25)}
& .gx-tbtn{background:rgba(12,17,23,.35);border:1px solid rgba(255,255,255,.35);box-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
& .gx-stick-base{background:rgba(12,17,23,.2);border:1px solid rgba(255,255,255,.3)}
@keyframes gk-siren{0%{box-shadow:inset 0 0 3em .2em rgba(255,50,50,.55)}50%{box-shadow:inset 0 0 3em .2em rgba(60,110,255,.55)}}
& .gx-wp-label{background:rgba(12,17,23,.4);border:1px solid rgba(255,255,255,.25);box-shadow:none;letter-spacing:.06em;font-size:.86em}
& .gx-wp-arrow circle{fill:rgba(12,17,23,.4);stroke-width:1.2}
& .gx-ui[data-kind="touch"] .gk-wanted[data-form="edge"]{top:calc(var(--gx-et) + 3.6em)}
&~[data-gx-crosshair]>[data-part="ring"]{width:calc(30px + var(--gx-gap,0px)*2)!important;height:calc(30px + var(--gx-gap,0px)*2)!important;margin:calc(-15px - var(--gx-gap,0px)) 0 0 calc(-15px - var(--gx-gap,0px))!important;transform:none!important;border:1px solid rgba(233,241,245,.28)!important;box-shadow:none!important}
&~[data-gx-crosshair]>[data-part="dot"]{width:3px!important;height:3px!important;margin:-1.5px 0 0 -1.5px!important;background:#e9f1f5!important;box-shadow:0 0 6px rgba(233,241,245,.9)!important}
&~[data-gx-crosshair][data-sights]>[data-part="ring"]{opacity:0}
&~[data-gx-crosshair][data-busy]>[data-part="ring"]{border-style:dashed!important;border-color:rgba(233,241,245,.6)!important;animation:gk-halo 1.6s linear infinite}
&~[data-gx-crosshair][data-busy]>[data-part="dot"]{opacity:.25}
@keyframes gk-halo{to{rotate:360deg}}
`;
