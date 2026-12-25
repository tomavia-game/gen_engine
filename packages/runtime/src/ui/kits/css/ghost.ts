const css = String.raw;

export const GHOST_CSS = css`
&{--gx-ink:#f4f6f8;--gx-ink-dim:rgba(244,246,248,.62);--gx-accent:var(--gk-game);--gx-accent-ink:#0b0d10;--gx-accent-soft:rgba(255,255,255,.14);
  --gx-panel-bg:rgba(10,12,16,.6);--gx-panel-border:0 solid transparent;--gx-panel-outline:0 0 0 0 transparent;--gx-panel-shadow:0 0 0 0 transparent;--gx-panel-filter:blur(16px) saturate(.8);--gx-radius:2px;
  --gx-chip-bg:transparent;--gx-btn-bg:rgba(255,255,255,.05);--gx-btn-border:1px solid rgba(255,255,255,.22);--gx-btn-ink:#f4f6f8;--gx-btn-on-bg:#f4f6f8;--gx-btn-on-ink:#0b0d10;--gx-btn-radius:2px;
  --gx-key-bg:transparent;--gx-key-ink:#fff;--gx-key-border:rgba(255,255,255,.6);--gx-float-ink:#fff;--gx-hp:#f4f6f8;--gx-boss:#f4f6f8;--gx-bar-back:rgba(255,255,255,.18);--gx-chip-trail:rgba(255,255,255,.5);
  --gx-t-display-weight:300;--gx-t-display-track:.08em;--gx-t-display-case:none;--gx-t-body-weight:400;--gx-scrim:rgba(6,8,12,.72);--gx-banner-band:none}
& .gx-ui{--gk-display:"Jost",system-ui,-apple-system,"Segoe UI",sans-serif;--gk-body:"Jost",system-ui,-apple-system,"Segoe UI",sans-serif;--gk-numf:"Jost",system-ui,sans-serif;
  --gk-ink:#f4f6f8;--gk-dim:rgba(244,246,248,.84);--gk-label:.64em;--gk-value:2em;--gk-track:.24em;--gk-fade:.9s;--gk-back:rgba(255,255,255,.2);--gk-hp:#f4f6f8;
  --gk-accent:var(--gk-game);--gk-accent:color-mix(in srgb,var(--gk-game) 62%,#fff);--gk-unit-mask:none;--gk-map:8.6em;--gk-fl-top:8em}
& .gk-hud{text-shadow:0 0 2px rgba(0,0,0,.9),0 1px 3px rgba(0,0,0,.9),0 0 16px rgba(0,0,0,.7);background:linear-gradient(180deg,rgba(0,0,0,.5) 0,rgba(0,0,0,0) 26%,rgba(0,0,0,0) 80%,rgba(0,0,0,.3) 100%)}
& .gk-hud .gk-fill,& .gk-hud .gk-unit,& .gk-hud .gk-mark{filter:drop-shadow(0 0 2px rgba(0,0,0,.8))}
& .gk-tc{gap:.3em}
& .gk-bc{gap:.7em}
& .gk-objective{align-items:center;text-align:center;max-width:100%}
& .gk-objective.is-idle{opacity:.82}
& .gk-obj-head{justify-content:center}
& .gk-obj-kind{display:none}
& .gk-obj-line{font-size:1.02em;font-weight:400;letter-spacing:.02em;justify-content:center}
& .gk-obj-dist{font-weight:500}
& .gk-obj-timer{margin:0;font-weight:300;font-size:1.5em}
& .gk-obj-prog{justify-content:center}
& .gk-obj-prog .gk-track{flex:none;width:8em;height:2px}
& .gk-health .gk-track{width:13em;height:2px;background:rgba(255,255,255,.22)}
& .gk-health .gk-fill{background:#fff}
& .gk-health[data-form="line"] .gk-hp-num{display:none}
& .gk-health.is-low .gk-track{height:3px}
& .gk-health[data-form="pips"] .gk-unit{width:.62em;height:.62em;background:linear-gradient(90deg,#fff calc(var(--gk-f)*100%),rgba(255,255,255,.22) 0)}
& .gk-weapon-btn{display:grid;grid-template-columns:auto;justify-items:end;gap:0}
& .gk-weapon-ico,& .gk-weapon-key{display:none}
& .gk-weapon-name{font-size:.64em;letter-spacing:.24em;text-transform:uppercase;opacity:.7;max-width:none}
& .gk-mag{font-weight:200;font-size:3em}
& .gk-weapon.is-reload .gk-mag,& .gk-weapon.is-swap .gk-mag{opacity:1;color:transparent;background:linear-gradient(to top,#fff calc(var(--gk-busy,1)*100%),rgba(255,255,255,.28) 0);-webkit-background-clip:text;background-clip:text}
& .gk-reserve{font-weight:300;font-size:1em}
& .gk-money{font-weight:300;font-size:1.25em;justify-content:flex-end}
& .gk-money .gk-ico{width:.85em;height:.85em;opacity:.8}
& .gk-mark{width:.5em;height:.5em;border-radius:50%;-webkit-mask:none;mask:none;background:rgba(255,255,255,.25)}
& .gk-mark.is-on{background:#fff}
& .gk-wanted .gk-k,& .gk-wanted-tip{font-size:.72em;letter-spacing:.06em}
& .gk-escape{width:5em;height:1px}
& .gk-vehicle{align-items:baseline;justify-content:center}
& .gk-speed-n{font-weight:200;font-size:2.6em}
& .gk-vehicle-info{display:none}
& .gk-mini{opacity:.86;box-shadow:0 0 0 1px rgba(255,255,255,.4)}
& .gk-place{font-size:.64em;letter-spacing:.24em}
& .gk-route:not(.is-own){display:none}
& .gk-compass{height:1.7em}
& .gk-tick b{font-weight:400;letter-spacing:.2em}
& .gk-compass-foot{font-size:.64em;letter-spacing:.24em;text-transform:uppercase;opacity:.75}
& .gk-compass-read{display:none}
& .gk-ibtn{border:1px solid rgba(255,255,255,.45);border-radius:50%;background:rgba(0,0,0,.2)}

& .gk-r .gx-chip{background:none;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;padding:0;color:#fff}
& .gk-r .gx-toast{font-size:.92em;font-weight:400;border-left:1px solid rgba(255,255,255,.6);padding-left:.7em;border-radius:0}
& .gk-r .gx-hint{font-size:.95em;font-weight:400;letter-spacing:.02em;justify-content:center}
& .gk-r .gx-interact{font-weight:400;letter-spacing:.06em;font-size:1em}
& .gk-r .gx-banner{background:none;padding:.4em 0;border:0}
& .gk-r .gx-banner-title{font-weight:200;font-size:2.4em;letter-spacing:.14em}
& .gk-r .gx-banner-sub{font-size:.66em;letter-spacing:.34em;font-weight:500;border-bottom:1px solid rgba(255,255,255,.5);padding-bottom:.4em;margin-bottom:.3em}
& .gk-r .gx-banner-body{font-style:normal;font-weight:300}
& .gk-r .gx-brief,& .gk-r .gx-objcard{background:none;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;padding:.2em 0}
& .gk-r .gx-brief-goal,& .gk-r .gx-objcard-text{font-weight:300;font-size:1.3em}
& .gk-r .gx-brief-first{background:none;padding:0}
& .gk-r .gx-questnote{background:none;border:0;box-shadow:none}
& .gk-r .gx-boss .gx-bar{height:3px;box-shadow:none;border-radius:0}
& .gk-r .gx-boss-name{font-weight:300;letter-spacing:.2em;text-transform:uppercase;font-size:.9em}
& .gk-r .gx-slot-ring{width:2.5em;height:2.5em}
& .gk-r .gx-slot-ring::before{background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.5)}
& .gk-r .gx-counter{font-weight:300;font-size:1.15em}
& .gk-r .gx-xp .gx-bar{height:2px;border-radius:0;box-shadow:none}
& .gk-caption{font-weight:300;font-size:1.3em;letter-spacing:.03em}

& .gx-modal{border-radius:2px}
& .gx-modal-title{font-weight:200;letter-spacing:.12em}
& .gx-btn{font-weight:400;letter-spacing:.08em}
& .gx-btn:focus,& .gx-btn:hover,& .gx-btn[data-on]{box-shadow:none}
& .gx-bar{border-radius:0;box-shadow:none}
& .gx-tbtn{background:rgba(0,0,0,.18);border:1px solid rgba(255,255,255,.5);box-shadow:none}
& .gx-stick-base{background:rgba(0,0,0,.12);border:1px solid rgba(255,255,255,.4)}
& .gx-end-kicker,& .gx-card-k{letter-spacing:.3em;font-weight:500}
& .gx-ow-failed{background:rgba(8,10,14,.78)}
& .gx-wp-label{background:none;border:0;box-shadow:none;text-shadow:var(--gk-shadow);font-weight:400;letter-spacing:.06em}
& .gx-wp-arrow circle{fill:rgba(0,0,0,.25);stroke-width:1.2}
& .gx-ui[data-pause="veil"] .gx-pause{-webkit-backdrop-filter:none;backdrop-filter:none}
& .gx-ui[data-pause="veil"] .gx-pause .gx-menu .gx-btn{border:0!important;border-bottom:1px solid rgba(255,255,255,.16)!important;border-radius:0!important}
& .gx-ui[data-pause="veil"] .gx-pause .gx-menu .gx-btn:focus,& .gx-ui[data-pause="veil"] .gx-pause .gx-menu .gx-btn:hover{border-bottom-color:var(--gk-accent)!important}
& .gx-ui[data-dead="fade"] .gx-dead .gx-btn{border:0!important;border-top:1px solid rgba(255,255,255,.5)!important;border-radius:0!important}
&~[data-gx-crosshair]>[data-part="ring"]{display:none}
&~[data-gx-crosshair]>[data-part="dot"]{width:3px!important;height:3px!important;margin:-1.5px 0 0 -1.5px!important;box-shadow:0 0 3px rgba(0,0,0,.9)!important}
&~[data-gx-crosshair]>[data-part="tick"]{height:1px!important;width:8px!important;box-shadow:0 0 2px rgba(0,0,0,.8)!important}
&~[data-gx-crosshair][data-open]>[data-part="ring"]{display:block;width:calc(12px + var(--gx-gap,0px)*2)!important;height:calc(12px + var(--gx-gap,0px)*2)!important;margin:calc(-6px - var(--gx-gap,0px)) 0 0 calc(-6px - var(--gx-gap,0px))!important;border:1px solid rgba(255,255,255,.55)!important;box-shadow:0 0 2px rgba(0,0,0,.6)!important;transform:none!important}
&~[data-gx-crosshair][data-busy]>[data-part="dot"]{opacity:.3}
&~[data-gx-crosshair][data-busy]>[data-part="meter"]{display:block!important;width:26px;height:1px;margin:14px 0 0 -13px;background:linear-gradient(to right,#fff calc(var(--gx-busy,1)*100%),rgba(255,255,255,.25) 0);box-shadow:0 0 2px rgba(0,0,0,.8)}
`;
