const css = String.raw;

export const ARCADE_CSS = css`
&{--gx-ink:#fff;--gx-ink-dim:rgba(255,255,255,.74);--gx-accent:var(--gk-game);--gx-accent-ink:#111;--gx-accent-soft:rgba(255,255,255,.2);
  --gx-panel-bg:#17171d;--gx-panel-border:.18em solid #0b0b0e;--gx-panel-outline:0 0 0 0 transparent;--gx-panel-shadow:.3em .3em 0 rgba(0,0,0,.55);--gx-panel-filter:none;--gx-radius:.35em;
  --gx-chip-bg:#17171d;--gx-btn-bg:#24242c;--gx-btn-border:.18em solid #0b0b0e;--gx-btn-ink:#fff;--gx-btn-on-bg:var(--gk-game);--gx-btn-on-ink:#111;--gx-btn-radius:.35em;
  --gx-key-bg:#fff;--gx-key-ink:#111;--gx-key-border:#0b0b0e;--gx-float-ink:#fff;--gx-hp:var(--gk-game);--gx-boss:#ff4b4b;--gx-bar-back:#0b0b0e;
  --gx-t-display-weight:900;--gx-t-display-track:0em;--gx-t-display-case:uppercase;--gx-t-body-weight:500;--gx-scrim:rgba(10,10,14,.76)}
& .gx-ui{--gk-display:"Kanit","Arial Black",Impact,system-ui,sans-serif;--gk-body:"Kanit","Trebuchet MS",system-ui,sans-serif;--gk-numf:"Kanit","Arial Black",Impact,system-ui,sans-serif;
  --gk-ink:#fff;--gk-dim:rgba(255,255,255,.78);--gk-label:.78em;--gk-value:2.6em;--gk-track:.04em;--gk-fade:.15s;--gk-back:#0b0b0e;
  --gk-card-l:31cqw;--gk-card-r:36cqw;--gk-accent:var(--gk-game);--gk-accent:color-mix(in srgb,var(--gk-game) 82%,#fff);--gk-hp:var(--gk-accent);--gk-map:11em;--gk-fl-top:9.5em;
  --gk-thin:-1px -1px 0 #0b0b0e,1px -1px 0 #0b0b0e,-1px 1px 0 #0b0b0e,1px 1px 0 #0b0b0e,0 2px 0 #0b0b0e;
  --gk-out:-.06em -.06em 0 #0b0b0e,.06em -.06em 0 #0b0b0e,-.06em .06em 0 #0b0b0e,.06em .06em 0 #0b0b0e,.14em .14em 0 #0b0b0e}
& .gk-display,& .gx-display{font-style:italic}
& .gk-health{gap:0;transform:skewX(-9deg);filter:drop-shadow(.22em .22em 0 rgba(0,0,0,.55))}
& .gk-health .gk-track{width:14em;height:1.5em;border:.18em solid #0b0b0e;border-radius:.3em;background:#26262e}
& .gk-health .gk-fill{background:repeating-linear-gradient(115deg,var(--gk-hp) 0 .7em,color-mix(in srgb,var(--gk-hp) 80%,#000) .7em 1.4em)}
& .gk-health .gk-hp-num{position:absolute;right:.5em;top:50%;transform:translateY(-50%);font-style:italic;font-weight:900;font-size:1.15em;text-shadow:var(--gk-out);min-width:0}
& .gk-objective{align-items:center;text-align:center;max-width:100%;gap:.3em}
& .gk-obj-head{justify-content:center;align-items:stretch;gap:0;background:#17171d;border:.18em solid #0b0b0e;border-radius:.35em;transform:skewX(-9deg);box-shadow:.25em .25em 0 rgba(0,0,0,.55);overflow:hidden;flex-wrap:nowrap;max-width:100%}
& .gk-obj-kind{background:var(--gk-accent);color:#111;font-weight:900;font-style:italic;padding:.25em .7em;display:flex;align-items:center;font-size:.8em}
& .gk-obj-step{display:none}
& .gk-obj-title{font-size:1.15em;padding:.15em .8em;text-transform:uppercase;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
& .gk-obj-timer{background:#0b0b0e;margin:0;padding:.1em .6em;font-weight:900;font-style:italic;display:flex;align-items:center}
& .gk-obj-line{font-weight:500;font-size:1.02em;justify-content:center;background:#17171d;border:.16em solid #0b0b0e;border-radius:.3em;padding:.12em .9em;transform:skewX(-9deg);box-shadow:.2em .2em 0 rgba(0,0,0,.5);text-wrap:balance}
& .gk-obj-why,& .gk-obj-fails{text-shadow:var(--gk-thin);color:#fff;font-weight:500}
& .gk-obj-sides{color:#fff;font-weight:500;align-items:center;gap:.25em}
& .gk-obj-sides li{background:#17171d;border-radius:.3em;padding:.12em .8em;transform:skewX(-6deg);font-style:italic}
& .gk-obj-prog .gk-track{height:.6em;border:.14em solid #0b0b0e;border-radius:.3em;flex:none;width:9em}
& .gk-obj-prog{justify-content:center;text-shadow:var(--gk-out);font-weight:700}
& .gk-money{font-style:italic;font-weight:900;font-size:1.9em;text-shadow:var(--gk-out);line-height:1}
& .gk-money .gk-ico{width:.8em;height:.8em;filter:drop-shadow(.08em .08em 0 #0b0b0e)}
& .gk-money-n{animation:gk-pop .28s ease both;display:inline-block;transform-origin:right center}
& .gk-rise{font-size:.6em;color:var(--gk-accent);animation:gk-rise 1.7s ease both,gk-pop .25s ease both}
& .gk-wanted{align-items:flex-end}
& .gk-wanted .gk-k{display:none}
& .gk-mark{width:1.7em;height:1.7em;--gk-mark-mask:none;background:#0b0b0e;clip-path:polygon(50% 0,62% 34%,98% 36%,69% 58%,80% 94%,50% 72%,20% 94%,31% 58%,2% 36%,38% 34%);-webkit-mask:none;mask:none}
& .gk-mark.is-on{background:#ffd21f;filter:drop-shadow(.1em .1em 0 #0b0b0e)}
& .gk-wanted-tip{background:#0b0b0e;padding:.1em .7em;transform:skewX(-9deg);font-weight:500;font-size:.84em}
& .gk-escape{height:.4em;border:.12em solid #0b0b0e;width:9em}
& .gk-weapon-btn{background:#17171d;border:.18em solid #0b0b0e;border-radius:.35em;padding:.15em .8em .15em .5em;transform:skewX(-9deg);box-shadow:.3em .3em 0 rgba(0,0,0,.55);gap:.6em}
& .gk-weapon-ico{width:2.2em;height:2.2em}
& .gk-weapon-name{display:none}
& .gk-mag{font-size:2.8em;font-weight:900;font-style:italic;color:var(--gk-accent);line-height:1}
& .gk-reserve{font-weight:700;font-size:1.05em}
& .gk-weapon-key{display:none}
& .gk-weapon.is-reload .gk-weapon-btn{background:linear-gradient(to right,#4a4a5c calc(var(--gk-busy,1)*100%),#17171d 0)}
& .gk-weapon.is-swap .gk-weapon-btn{transform:skewX(-9deg) translateY(calc((1 - var(--gk-busy,1))*.9em))}
& .gk-weapon.is-swap .gk-mag{opacity:1}
& .gk-vehicle{justify-content:center;align-items:baseline;text-shadow:var(--gk-out)}
& .gk-speed-n{font-size:3.6em;font-weight:900;font-style:italic;line-height:.9}
& .gk-speed .gk-k{color:var(--gk-accent);font-weight:900;font-style:italic;font-size:1em}
& .gk-vehicle-info{min-width:7em}
& .gk-cond{height:.55em;border:.12em solid #0b0b0e}
& .gk-mini{border:.28em solid #0b0b0e;box-shadow:0 0 0 .2em var(--gk-accent),.35em .35em 0 .2em rgba(0,0,0,.5)}
& .gk-place{background:#0b0b0e;padding:.1em .8em;transform:skewX(-9deg);font-weight:700;font-style:italic;margin-top:.2em}
& .gk-route{text-shadow:var(--gk-out);font-weight:700}
& .gk-clock{text-shadow:var(--gk-out);font-weight:700}
& .gk-ibtn{background:#24242c;border:.18em solid #0b0b0e;border-radius:.35em;box-shadow:.2em .2em 0 rgba(0,0,0,.55);opacity:1}

& .gk-r .gx-chip{transform:skewX(-9deg);box-shadow:.22em .22em 0 rgba(0,0,0,.55);font-weight:500}
& .gk-r .gx-toast{animation:gk-pop .22s ease both;font-size:.95em}
& .gk-r .gx-toast:nth-child(even){transform:skewX(-9deg) translateX(-.6em)}
& .gk-r .gx-toast b{color:var(--gk-accent)}
& .gk-r .gx-banner{background:none;padding:.2em 0}
& .gk-r .gx-banner-title{font-size:3.2em;font-style:italic;font-weight:900;text-transform:uppercase;line-height:.95;text-shadow:var(--gk-out);transform:rotate(-2deg);animation:gk-pop .28s ease both}
& .gk-r .gx-banner-sub{background:var(--gk-accent);color:#111!important;padding:.1em .9em;transform:skewX(-9deg);font-weight:900;font-style:italic;letter-spacing:.06em;opacity:1}
& .gk-r .gx-banner-body{font-style:normal;font-weight:500;text-shadow:var(--gk-out)}
& .gk-r .gx-boss .gx-bar{height:1.3em;border:.18em solid #0b0b0e;border-radius:.3em;box-shadow:.25em .25em 0 rgba(0,0,0,.5);transform:skewX(-9deg)}
& .gk-r .gx-boss-name{font-style:italic;font-weight:900;text-transform:uppercase;text-shadow:var(--gk-out)}
& .gk-r .gx-slot-ring::before{border-width:.16em;border-color:#0b0b0e}
& .gk-r .gx-counter{font-size:1.2em;font-weight:900;font-style:italic}
& .gk-r .gx-xp .gx-bar{height:.6em;border:.12em solid #0b0b0e;border-radius:.2em}
& .gk-caption{font-weight:700;font-style:italic;font-size:1.3em;text-shadow:var(--gk-out)}

& .gx-modal-title{font-style:italic}
& .gx-btn{font-weight:700;font-style:italic;box-shadow:.22em .22em 0 rgba(0,0,0,.55)}
& .gx-btn:focus,& .gx-btn:hover,& .gx-btn[data-on]{box-shadow:.3em .3em 0 #0b0b0e;transform:translate(-.1em,-.1em) skewX(-6deg)}
& .gx-bar{border-radius:.2em}
& .gx-key{border-width:.14em;border-bottom-width:.28em;font-weight:800}
& .gx-tbtn{background:#24242c;border:.2em solid #0b0b0e;box-shadow:.2em .25em 0 rgba(0,0,0,.5)}
& .gx-stick-base{background:rgba(23,23,29,.55);border:.2em solid #0b0b0e}
& .gx-stick-knob{background:var(--gk-game);border:.2em solid #0b0b0e}
& .gx-end-kicker,& .gx-card-k{font-style:italic;font-weight:900;letter-spacing:.06em}
& .gx-wp-label{border-radius:.3em;background:#17171d;border:.16em solid #0b0b0e;box-shadow:.2em .2em 0 rgba(0,0,0,.5);transform-origin:center;font-style:italic;font-weight:700}
&~[data-gx-crosshair]>[data-part="ring"]{width:26px!important;height:26px!important;margin:-13px 0 0 -13px!important;border:3px solid #fff!important;box-shadow:0 0 0 2px #0b0b0e,inset 0 0 0 2px #0b0b0e!important}
&~[data-gx-crosshair]>[data-part="dot"]{width:6px!important;height:6px!important;margin:-3px 0 0 -3px!important;box-shadow:0 0 0 2px #0b0b0e!important}
&~[data-gx-crosshair]>[data-part="tick"]{height:4px!important;width:10px!important;margin:-2px 0 0 -5px!important;box-shadow:0 0 0 2px #0b0b0e!important}
&~[data-gx-crosshair]>[data-part="ring"]{transform:scale(calc(.7 + var(--gx-open,1)*.3))!important;transition:transform .12s cubic-bezier(.3,1.8,.5,1)}
&~[data-gx-crosshair][data-busy]>[data-part="ring"]{transform:scale(.45)!important;border-color:#0b0b0e!important;background:#fff}
&~[data-gx-crosshair][data-busy]>[data-part="dot"]{display:none}
&~[data-gx-crosshair][data-busy]>[data-part="meter"]{display:block!important;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:conic-gradient(#ffd84a calc(var(--gx-busy,1)*360deg),rgba(11,11,14,.55) 0);-webkit-mask:radial-gradient(circle,transparent 13px,#000 14px);mask:radial-gradient(circle,transparent 13px,#000 14px);filter:drop-shadow(0 0 0 #0b0b0e)}
&~[data-gx-crosshair][data-busy="swap"]>[data-part="meter"]{background:conic-gradient(#fff calc(var(--gx-busy,1)*360deg),rgba(11,11,14,.55) 0)}
`;
