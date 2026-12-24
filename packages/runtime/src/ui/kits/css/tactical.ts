const css = String.raw;

const BRACKETS = (c: string, s = "1em") => `
  linear-gradient(${c},${c}) left top/${s} 1px no-repeat,linear-gradient(${c},${c}) left top/1px ${s} no-repeat,
  linear-gradient(${c},${c}) right top/${s} 1px no-repeat,linear-gradient(${c},${c}) right top/1px ${s} no-repeat,
  linear-gradient(${c},${c}) left bottom/${s} 1px no-repeat,linear-gradient(${c},${c}) left bottom/1px ${s} no-repeat,
  linear-gradient(${c},${c}) right bottom/${s} 1px no-repeat,linear-gradient(${c},${c}) right bottom/1px ${s} no-repeat`;

export const TACTICAL_CSS = css`
&{--gx-ink:#e6f0f2;--gx-ink-dim:rgba(214,230,234,.62);--gx-accent:var(--gk-game);--gx-accent-ink:#06090c;--gx-accent-soft:rgba(140,220,235,.16);
  --gx-panel-bg:rgba(8,13,18,.86);--gx-panel-border:1px solid rgba(190,225,232,.28);--gx-panel-outline:0 0 0 0 transparent;--gx-panel-shadow:0 0 0 0 transparent;--gx-panel-filter:none;--gx-radius:0px;
  --gx-chip-bg:rgba(8,13,18,.72);--gx-btn-bg:rgba(190,225,232,.05);--gx-btn-border:1px solid rgba(190,225,232,.3);--gx-btn-ink:#e6f0f2;--gx-btn-on-bg:var(--gk-game);--gx-btn-on-ink:#06090c;--gx-btn-radius:0px;
  --gx-key-bg:rgba(190,225,232,.1);--gx-key-ink:#e6f0f2;--gx-key-border:rgba(190,225,232,.5);--gx-float-ink:#e6f0f2;--gx-hp:var(--gk-game);--gx-boss:#ff6b57;--gx-bar-back:rgba(190,225,232,.14);
  --gx-t-display-weight:700;--gx-t-display-track:.06em;--gx-t-display-case:uppercase;--gx-t-body-weight:500;--gx-scrim:rgba(4,8,12,.8)}
& .gx-ui{--gk-display:"Barlow Condensed","Arial Narrow",system-ui,sans-serif;--gk-body:"Barlow Condensed","Arial Narrow",system-ui,sans-serif;
  --gk-numf:"JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace;
  --gk-ink:#e6f0f2;--gk-dim:rgba(214,230,234,.66);--gk-label:.74em;--gk-value:2.3em;--gk-track:.14em;--gk-fade:.2s;--gk-back:rgba(190,225,232,.16);
  --gk-accent:var(--gk-game);--gk-accent:color-mix(in srgb,var(--gk-game) 72%,#fff);--gk-hp:var(--gk-accent);--gk-bar-h:3.1em;--gk-map:10.5em;--gk-mark-mask:none;--gk-fl-top:10em;
  font-size:clamp(12px,2.35cqmin,22px);letter-spacing:.02em}
& .gk-hud{text-shadow:0 1px 2px rgba(0,0,0,.9)}
& .gk-top{background:linear-gradient(180deg,rgba(4,8,12,.78),rgba(4,8,12,0));align-items:flex-start;padding-top:calc(env(safe-area-inset-top) + .55em)}
& .gk-compass{width:min(46em,56cqw);height:1.9em}
& .gk-compass-foot{position:absolute;left:100%;top:0;margin:0 0 0 1em;white-space:nowrap;gap:.7em;text-transform:uppercase;letter-spacing:.14em}
& .gk-compass-read{opacity:1;color:var(--gk-accent);font-size:1.05em}
& .gk-compass-needle{height:1.9em;top:0;width:1px;background:var(--gk-accent)}
& .gk-compass-mark{border-radius:0}
& .gk-objective{padding:.55em .8em .6em .9em;background:${BRACKETS("var(--gk-accent)", ".8em")},rgba(8,13,18,.66);min-width:15em}
& .gk-obj-head{gap:.25em .5em;align-items:center}
& .gk-obj-kind{background:var(--gk-accent);color:#06090c;padding:.05em .5em;font-weight:700;text-shadow:none}
& .gk-obj-step{font-family:var(--gk-numf);font-size:.62em;letter-spacing:0}
& .gk-obj-title{flex-basis:100%;font-size:1.3em;text-transform:uppercase;font-weight:700;letter-spacing:.04em}
& .gk-obj-timer{font-size:1.2em;order:-1;margin-left:auto}
& .gk-obj-line{font-size:1.06em;line-height:1.2}
& .gk-obj-line::before{content:">";color:var(--gk-accent);font-family:var(--gk-numf);font-size:.8em}
& .gk-obj-prog .gk-track{height:.35em}
& .gk-health{gap:.7em;padding:.4em .9em;background:rgba(8,13,18,.6);border-top:1px solid rgba(190,225,232,.35)}
& .gk-cell{width:.7em;height:1.1em;transform:skewX(-14deg)}
& .gx-ui[data-kind="touch"] .gx-ow-failed{margin-bottom:calc(var(--gx-eb) + 4.2em)}
@container (max-aspect-ratio:1/1){& .gx-ui[data-kind="touch"] .gx-ow-failed{margin-bottom:calc(var(--gx-eb) + min(47cqw,18em) + 3.8em)}}
& .gk-hp-num{font-size:1.15em;font-weight:600}
& .gk-weapon-btn{display:grid;grid-template-columns:auto auto;grid-template-areas:"name name" "ammo ico" "rounds rounds";gap:.1em .6em;justify-items:end;align-items:end;
  padding:.5em .8em .6em;background:${BRACKETS("rgba(190,225,232,.6)", ".7em")},rgba(8,13,18,.66)}
& .gk-weapon-name{grid-area:name;text-transform:uppercase;letter-spacing:.14em;font-size:.74em;color:var(--gk-dim);max-width:14em}
& .gk-weapon-ico{grid-area:ico;width:2.2em;height:2.2em;opacity:.9}
& .gk-ammo{grid-area:ammo;display:grid;grid-template-columns:auto auto;align-items:baseline;gap:0 .3em}
& .gk-mag{font-size:2.5em;font-weight:700;letter-spacing:-.04em}
& .gk-reserve{font-size:.95em}
& .gk-rounds{grid-column:1/-1;display:flex;gap:1px;justify-content:flex-end;margin-top:.25em}
& .gk-rounds i{width:3px;height:.5em;background:rgba(190,225,232,.2)}
& .gk-rounds i.is-on{background:var(--gk-accent)}
& .gk-weapon-key{display:none}
& .gk-weapon.is-reload .gk-weapon-btn::after,& .gk-weapon.is-swap .gk-weapon-btn::after{content:"";grid-column:1/-1;justify-self:stretch;height:2px;margin-top:.3em;background:linear-gradient(to right,var(--gk-accent) calc(var(--gk-busy,1)*100%),rgba(190,225,232,.2) 0)}
& .gk-weapon.is-swap .gk-weapon-btn::after{background-image:linear-gradient(to right,var(--gk-warn) calc(var(--gk-busy,1)*100%),rgba(190,225,232,.2) 0)}
& .gk-vehicle{padding:.4em .8em;background:rgba(8,13,18,.66);border-right:2px solid var(--gk-accent)}
& .gk-vehicle-name{text-transform:uppercase;letter-spacing:.14em;font-size:.74em;color:var(--gk-dim)}
& .gk-mini{border:1px solid rgba(190,225,232,.5);background:${BRACKETS("var(--gk-accent)", "1em")}}
& .gk-mini::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(rgba(190,225,232,.08) 1px,transparent 1px) 0 0/100% 25%,linear-gradient(90deg,rgba(190,225,232,.08) 1px,transparent 1px) 0 0/25% 100%}
& .gk-place,& .gk-route{text-transform:uppercase;letter-spacing:.12em;font-size:.78em}
& .gk-mark{width:.55em;height:1.05em;transform:skewX(-14deg);background:rgba(190,225,232,.18)}
& .gk-mark.is-on{background:var(--gk-bad)}
& .gk-wanted-tip{font-size:.84em;text-transform:uppercase;letter-spacing:.06em}
& .gk-money,& .gk-clock{font-size:1.02em}
& .gk-money .gk-ico{width:1em;height:1em}
& .gk-tr{gap:.35em}
& .gk-ibtn{border:1px solid rgba(190,225,232,.45);background:rgba(8,13,18,.6)}

& .gk-r .gx-chip{border:0;border-left:2px solid var(--gk-accent);box-shadow:none;background:rgba(8,13,18,.66);padding:.25em .7em}
& .gk-r .gx-toast{font-size:.98em;text-transform:uppercase;letter-spacing:.05em}
& .gk-r .gx-hint{border-left:0;border-top:1px solid var(--gk-accent);text-transform:none;font-size:1.02em}
& .gk-r .gx-banner{background:${BRACKETS("var(--gk-accent)", "1em")},rgba(8,13,18,.74);padding:.5em 2.2em .6em}
& .gk-r .gx-banner-title{font-size:2em;text-transform:uppercase;letter-spacing:.08em}
& .gk-r .gx-banner-sub{font-family:var(--gk-numf);font-size:.66em;letter-spacing:.2em;color:var(--gk-accent)}
& .gk-r .gx-banner-body{font-style:normal}
& .gk-r .gx-brief,& .gk-r .gx-objcard{background:${BRACKETS("var(--gk-accent)", "1em")},rgba(8,13,18,.8);border:0}
& .gk-r .gx-boss .gx-bar{border-radius:0;height:.7em;box-shadow:0 0 0 1px rgba(190,225,232,.45)}
& .gk-r .gx-slot-ring,& .gk-r .gx-slot-ring::before{border-radius:0}
& .gk-r .gx-counter{font-family:var(--gk-numf);font-size:.9em}
& .gk-caption{text-transform:uppercase;letter-spacing:.08em;font-size:1.2em;background:rgba(8,13,18,.6);display:inline-block;padding:.2em .9em;border-left:2px solid var(--gk-accent)}

& .gx-modal{background:${BRACKETS("var(--gk-accent)", "1.2em")},rgba(8,13,18,.92)}
& .gx-modal-title{letter-spacing:.06em}
& .gx-btn{font-weight:600;letter-spacing:.12em;clip-path:polygon(.6em 0,100% 0,100% calc(100% - .6em),calc(100% - .6em) 100%,0 100%,0 .6em)}
& .gx-btn:focus,& .gx-btn:hover,& .gx-btn[data-on]{box-shadow:none}
& .gx-bar{border-radius:0;box-shadow:none}
& .gx-key{border-radius:0;border-bottom-width:1px;font-family:var(--gk-numf)}
& .gx-tbtn{border-radius:18%;background:rgba(8,13,18,.5);border:1px solid rgba(190,225,232,.55);box-shadow:none}
& .gx-stick-base{background:rgba(8,13,18,.3);border:1px dashed rgba(190,225,232,.5)}
& .gx-portrait{border-radius:0}
& .gx-wp-label{border-radius:0;background:rgba(8,13,18,.78);border:0;border-left:2px solid var(--gk-accent);box-shadow:none;text-transform:uppercase;letter-spacing:.08em}
& .gx-wp-arrow circle{stroke-width:1.4}
& .gk-r .gx-boss{width:min(24em,32cqw)}
& .gx-ui[data-kind="touch"] .gk-compass-foot{display:none}
&~[data-gx-crosshair]>[data-part="ring"]{width:calc(22px + var(--gx-gap,0px)*2)!important;height:calc(22px + var(--gx-gap,0px)*2)!important;margin:calc(-11px - var(--gx-gap,0px)) 0 0 calc(-11px - var(--gx-gap,0px))!important;transform:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:linear-gradient(#e6f0f2,#e6f0f2) 50% 0/1px 6px no-repeat,linear-gradient(#e6f0f2,#e6f0f2) 50% 100%/1px 6px no-repeat,linear-gradient(#e6f0f2,#e6f0f2) 0 50%/6px 1px no-repeat,linear-gradient(#e6f0f2,#e6f0f2) 100% 50%/6px 1px no-repeat;filter:drop-shadow(0 0 1px rgba(0,0,0,.9))}
&~[data-gx-crosshair]>[data-part="dot"]{width:2px!important;height:2px!important;margin:-1px 0 0 -1px!important;border-radius:0!important}
&~[data-gx-crosshair]>[data-part="tick"]{height:1px!important;width:9px!important}
&~[data-gx-crosshair][data-sights]>[data-part="ring"]{opacity:.3}
&~[data-gx-crosshair][data-busy]>[data-part="ring"]{opacity:.35}
&~[data-gx-crosshair][data-busy]>[data-part="meter"]{display:block!important;width:34px;height:5px;margin:22px 0 0 -17px;border:1px solid #e6f0f2;border-top:0;background:linear-gradient(to right,#e6f0f2 calc(var(--gx-busy,1)*100%),transparent 0) 2px 0/calc(100% - 4px) 2px no-repeat;filter:drop-shadow(0 0 1px rgba(0,0,0,.9))}
&~[data-gx-crosshair][data-busy="swap"]>[data-part="meter"]{background-image:linear-gradient(to right,#ffbf47 calc(var(--gx-busy,1)*100%),transparent 0)}
`;
