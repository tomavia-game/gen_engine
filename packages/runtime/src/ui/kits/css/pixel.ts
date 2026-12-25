const css = String.raw;

const FRAME = "background:#10142a;border:3px solid #fff;box-shadow:0 0 0 3px #000;border-radius:0";

export const PIXEL_CSS = css`
&{--gx-ink:#fff;--gx-ink-dim:#a9b3d6;--gx-accent:var(--gk-game);--gx-accent-ink:#000;--gx-accent-soft:rgba(255,255,255,.16);
  --gx-panel-bg:#10142a;--gx-panel-border:3px solid #fff;--gx-panel-outline:0 0 0 3px #000;--gx-panel-shadow:0 0 0 0 transparent;--gx-panel-filter:none;--gx-radius:0px;
  --gx-chip-bg:#10142a;--gx-btn-bg:#10142a;--gx-btn-border:3px solid #fff;--gx-btn-ink:#fff;--gx-btn-on-bg:#fff;--gx-btn-on-ink:#10142a;--gx-btn-radius:0px;
  --gx-key-bg:#fff;--gx-key-ink:#10142a;--gx-key-border:#000;--gx-float-ink:#fff;--gx-hp:#ff4f64;--gx-boss:#ff4f64;--gx-bar-back:#000;--gx-chip-trail:#fff;
  --gx-t-display-weight:400;--gx-t-display-track:0em;--gx-t-display-case:uppercase;--gx-t-body-weight:400;--gx-scrim:rgba(0,0,10,.7);--gx-image-rendering:pixelated}
& .gx-ui{--gk-display:"Press Start 2P","Courier New",ui-monospace,monospace;--gk-body:"Jersey 15","Courier New",ui-monospace,monospace;--gk-numf:"Press Start 2P","Courier New",ui-monospace,monospace;
  --gk-ink:#fff;--gk-dim:#a9b3d6;--gk-label:.56em;--gk-value:1em;--gk-track:0em;--gk-fade:0s;--gk-back:#000;
  --gk-accent:var(--gk-game);--gk-accent:color-mix(in srgb,var(--gk-game) 70%,#fff);--gk-hp:#ff4f64;--gk-bar-h:3.7em;--gk-map:9.4em;--gk-fl-top:9em;
  --gk-unit-mask:var(--gk-pheart);--gk-mark-mask:var(--gk-star);font-size:clamp(13px,2.55cqmin,24px);-webkit-font-smoothing:none;font-smooth:never;font-synthesis:none}
& .gx-display{font-size:.72em;line-height:1.5}
& .gk-k{font-family:var(--gk-display)}
& .gk-num{font-size:.7em}
& .gk-bottom,& .gk-top{background:#10142a;justify-content:flex-start;gap:0;padding-left:max(var(--gx-el) - .4em,.4em);padding-right:max(var(--gx-er) - .4em,.4em)}
& .gk-bottom{border-top:3px solid #fff;box-shadow:0 -3px 0 #000}
& .gk-top{border-bottom:3px solid #fff;box-shadow:0 3px 0 #000}
& .gk-bottom>.gk-el,& .gk-top>.gk-el{height:100%;display:flex;align-items:center;padding:0 .9em;border-right:3px solid rgba(255,255,255,.25);flex:none}
& .gk-bottom>.gk-el:last-child,& .gk-top>.gk-el:last-child{border-right:0;margin-left:auto}
& .gk-bottom>.gk-health,& .gk-top>.gk-health{padding-left:.4em}
& .gk-unit{width:1.45em;height:1.3em;image-rendering:pixelated;filter:none}
& .gk-units{max-width:13em;gap:.2em}
& .gk-health .gk-track{height:.9em;border:3px solid #fff;width:10em}
& .gk-weapon-btn{gap:.6em}
& .gk-weapon-ico{width:1.9em;height:1.9em;image-rendering:pixelated}
& .gk-weapon-name{font-size:1em;max-width:8em}
& .gk-mag{font-size:1.2em;font-weight:400;color:var(--gk-accent)}
& .gk-reserve{font-size:.62em}
& .gk-weapon-key{display:none}
& .gk-weapon.is-reload .gk-weapon-btn,& .gk-weapon.is-swap .gk-weapon-btn{background:linear-gradient(to right,var(--gk-accent) calc(var(--gk-busy-step,1)*100%),#3a3a3a 0) 0 100%/100% 3px no-repeat;padding-bottom:4px}
& .gk-weapon.is-swap .gk-weapon-ico{visibility:hidden}
& .gk-money{gap:.5em}
& .gk-money-n{font-size:.8em}
& .gk-money .gk-ico{image-rendering:pixelated}
& .gk-rise{top:-1.6em;right:.9em;left:auto;translate:none;font-size:.6em}
& .gk-wanted{flex-direction:row;align-items:center;gap:.6em}
& .gk-wanted .gk-k,& .gk-wanted-tip,& .gk-escape{display:none}
& .gk-mark{width:1.2em;height:1.2em;background:#39406a}
& .gk-mark.is-on{background:#ffd21f}
& .gk-clock-row .gk-k{font-size:.5em}
& .gk-bottom>.gk-clock,& .gk-top>.gk-clock{flex-direction:row}
& .gx-wp-label{border-radius:0;background:#10142a;border:2px solid #fff;box-shadow:0 0 0 2px #000}
& .gk-clock-warn{position:absolute;bottom:100%;right:0;${FRAME};padding:.1em .5em;white-space:nowrap;margin-bottom:.5em}
& .gk-objective{${FRAME};padding:0 0 .5em;min-width:14em;max-width:min(20em,100%);gap:.3em}
& .gk-obj-head{background:#fff;color:#10142a;padding:.3em .6em;gap:.2em .8em;align-items:center}
& .gk-obj-head .gk-k{color:#10142a}
& .gk-obj-step{margin-left:auto}
& .gk-obj-title{flex-basis:100%;font-size:.66em;line-height:1.5;order:3}
& .gk-obj-timer{font-size:.8em;color:#b0182e}
& .gk-obj-line,& .gk-obj-why,& .gk-obj-prog,& .gk-obj-fails,& .gk-obj-sides,& .gk-obj-more{padding:0 .7em}
& .gk-obj-line{font-size:1.08em;line-height:1.15}
& .gk-obj-line::before{content:"▶";color:var(--gk-accent);font-size:.7em;flex:none}
& .gk-obj-prog .gk-track{height:.6em;border:2px solid #fff}
& .gk-mini{border:3px solid #fff;box-shadow:0 0 0 3px #000}
& .gk-mini canvas{image-rendering:pixelated}
& .gk-place,& .gk-route{${FRAME};border-width:2px;padding:0 .5em;font-size:.9em;margin-top:.3em}
& .gk-vehicle{${FRAME};padding:.3em .8em;align-items:center}
& .gk-speed-n{font-size:1.3em}
& .gk-cond{height:.5em;border:2px solid #fff}
& .gk-ibtn{${FRAME};border-width:2px;opacity:1;width:2.3em;height:2.3em}
& .gk-menu{gap:.7em}

& .gk-r .gx-chip{box-shadow:0 0 0 3px #000;padding:.15em .6em}
& .gk-bottom .gx-chip,& .gk-top .gx-chip{border:0;box-shadow:none;padding:0;background:none}
& .gk-r .gx-toast{font-size:1em;animation:none}
& .gk-r .gx-hint{font-size:1.02em;animation:none}
& .gk-r .gx-banner{${FRAME};padding:.6em 1.6em .7em}
& .gk-r .gx-banner-title{font-size:1.25em;line-height:1.5;animation:gk-blink .5s steps(1) 2}
& .gk-r .gx-banner-sub{font-family:var(--gk-display);font-size:.5em;letter-spacing:0;color:var(--gk-accent)}
& .gk-r .gx-banner-body{font-style:normal}
& .gk-r .gx-boss .gx-bar{height:1em;border:3px solid #fff;box-shadow:0 0 0 3px #000;border-radius:0}
& .gk-r .gx-boss-name{font-size:.7em;text-shadow:2px 2px 0 #000}
& .gk-r .gx-slot-ring,& .gk-r .gx-slot-ring::before{border-radius:0}
& .gk-r .gx-slot-ring::before{border:2px solid #fff;background:#10142a}
& .gk-r .gx-counter{font-size:1.05em}
& .gk-r .gx-xp .gx-bar{height:.6em;border:2px solid #fff;border-radius:0;width:6em}
& .gk-r .gx-xp-lv{font-size:.55em}
& .gk-caption{${FRAME};display:inline-block;padding:.3em .9em;font-size:1.15em;text-shadow:none;animation:gk-cap 3.4s steps(8) both}

& .gx-modal-title{font-size:1.1em;line-height:1.5}
& .gx-btn{font-family:var(--gk-body)!important;font-size:1.1em;text-transform:none;font-weight:400;transition:none}
& .gx-btn:focus,& .gx-btn:hover,& .gx-btn[data-on]{box-shadow:4px 4px 0 #000}
& .gx-bar,& .gx-bar-fill{border-radius:0;box-shadow:none}
& .gx-key{border-radius:0;font-family:var(--gk-body);font-size:.9em;border-width:2px}
& .gx-tbtn{${FRAME};border-radius:18%;background:rgba(16,20,42,.7)}
& .gx-stick-base{background:rgba(16,20,42,.4);border:3px solid #fff;border-radius:22%}
& .gx-stick-knob{background:#fff;border-radius:22%}
& .gx-portrait{border-radius:0;image-rendering:pixelated}
& .gx-end-kicker,& .gx-card-k{font-family:var(--gk-display);font-size:.55em;letter-spacing:0}
& .gx-screen,& .gx-modal,& .gx-scrim,& .gx-dead,& .gx-dlg{animation:none!important}
& .gk-bottom .gx-slot,& .gk-top .gx-slot{flex-direction:row;gap:.25em;align-items:center}
& .gk-bottom .gx-slot-ring,& .gk-top .gx-slot-ring{width:2.2em;height:2.2em}
& .gk-bottom .gx-row,& .gk-top .gx-row{gap:.9em!important;align-items:center!important}
& .gx-ui[data-pause="window"] .gx-pause>*:not(.gx-modal-head):not(.gx-pause-cols){margin-inline:1em}
& .gx-ui[data-pause="window"] .gx-pause .gx-menu .gx-btn{border:0!important}
& .gx-ui[data-kind="touch"] .gk-top>.gk-el{padding:0 .55em}
& .gx-ui[data-kind="touch"] .gk-top .gk-weapon-name{display:none}
& .gx-ui[data-kind="touch"] .gk-top .gk-ibtn{width:2.7em;height:2.7em}
& .gx-ui[data-pause="window"] .gx-pause .gx-modal-head *{color:#10142a;border-color:#10142a}
&~[data-gx-crosshair]>[data-part="ring"]{width:calc(24px + var(--gx-gap-step,0px)*2)!important;height:calc(24px + var(--gx-gap-step,0px)*2)!important;margin:calc(-12px - var(--gx-gap-step,0px)) 0 0 calc(-12px - var(--gx-gap-step,0px))!important;transform:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:linear-gradient(#fff,#fff) 50% 0/3px 6px no-repeat,linear-gradient(#fff,#fff) 50% 100%/3px 6px no-repeat,linear-gradient(#fff,#fff) 0 50%/6px 3px no-repeat,linear-gradient(#fff,#fff) 100% 50%/6px 3px no-repeat;filter:drop-shadow(0 0 1px rgba(0,0,0,.9))}
&~[data-gx-crosshair]>[data-part="dot"]{width:3px!important;height:3px!important;margin:-1.5px 0 0 -1.5px!important;border-radius:0!important;box-shadow:0 0 0 1px #000!important}
&~[data-gx-crosshair]>[data-part="tick"]{height:3px!important;width:6px!important;border-radius:0;box-shadow:0 0 0 1px #000!important}
&~[data-gx-crosshair][data-busy]>[data-part="ring"]{background-size:3px 3px,3px 3px,3px 3px,3px 3px!important}
&~[data-gx-crosshair][data-busy]>[data-part="meter"]{display:block!important;width:27px;height:6px;margin:21px 0 0 -14px;background:linear-gradient(to right,#fff calc(var(--gx-busy-step,1)*100%),#3a3a3a 0);-webkit-mask:repeating-linear-gradient(to right,#000 0 6px,transparent 6px 7px);mask:repeating-linear-gradient(to right,#000 0 6px,transparent 6px 7px);filter:drop-shadow(1px 0 0 #000) drop-shadow(-1px 0 0 #000) drop-shadow(0 1px 0 #000) drop-shadow(0 -1px 0 #000)}
`;
