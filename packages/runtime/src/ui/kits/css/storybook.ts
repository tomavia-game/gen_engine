const css = String.raw;

const WOBBLE = "255px 15px 225px 15px/15px 225px 15px 255px";
const WOBBLE2 = "15px 225px 15px 255px/255px 15px 225px 15px";

export const STORYBOOK_CSS = css`
&{--gk-paper:#f7edd3;--gk-inkd:#4a341c;--gk-stamp:#b5432e;
  --gx-ink:#4a341c;--gx-ink-dim:#806446;--gx-accent:#b5432e;--gx-accent-ink:#fff8e8;--gx-accent-soft:rgba(181,67,46,.14);
  --gx-panel-bg:#f7edd3;--gx-panel-border:.14em solid #4a341c;--gx-panel-outline:0 0 0 0 transparent;--gx-panel-shadow:.3em .4em 0 rgba(40,26,10,.3);--gx-panel-filter:none;--gx-radius:${WOBBLE};
  --gx-chip-bg:#f7edd3;--gx-btn-bg:#fffaf0;--gx-btn-border:.14em solid #4a341c;--gx-btn-ink:#4a341c;--gx-btn-on-bg:#b5432e;--gx-btn-on-ink:#fff8e8;--gx-btn-radius:${WOBBLE2};
  --gx-key-bg:#fffaf0;--gx-key-ink:#4a341c;--gx-key-border:#4a341c;--gx-float-ink:#fff8e8;--gx-hp:#d8493a;--gx-boss:#b5432e;--gx-bar-back:rgba(74,52,28,.22);--gx-chip-trail:rgba(74,52,28,.4);
  --gx-good:#3f8a4c;--gx-bad:#b5432e;--gx-warn:#b8741a;
  --gx-t-display-weight:400;--gx-t-display-track:.01em;--gx-t-display-case:none;--gx-t-body-weight:400;--gx-scrim:rgba(48,34,18,.6)}
& .gx-ui{--gk-display:"Gochi Hand","Segoe Print","Bradley Hand","Comic Sans MS",cursive;--gk-body:"Patrick Hand","Segoe Print","Bradley Hand","Comic Sans MS",cursive;
  --gk-numf:"Patrick Hand","Segoe Print","Comic Sans MS",cursive;
  --gk-ink:#4a341c;--gk-dim:#806446;--gk-label:.84em;--gk-value:1.5em;--gk-track:.01em;--gk-caps:none;--gk-fade:.3s;--gk-back:rgba(74,52,28,.25);
  --gk-card-l:22cqw;--gk-card-r:42cqw;--gk-accent:#b5432e;--gk-hp:#e0483a;--gk-good:#3f8a4c;--gk-bad:#b5432e;--gk-warn:#b8741a;--gk-map:10em;--gk-fl-top:8.5em;
  --gk-unit-mask:var(--gk-heart);--gk-mark-mask:var(--gk-star);font-size:clamp(13px,2.45cqmin,23px);line-height:1.2}
& .gk-health{background:var(--gk-paper);border:.14em solid var(--gk-inkd);border-radius:${WOBBLE2};padding:.3em .8em .25em;box-shadow:.25em .3em 0 rgba(40,26,10,.3);transform:rotate(-1.5deg)}
& .gk-unit{width:1.35em;height:1.25em;background:linear-gradient(90deg,var(--gk-hp) calc(var(--gk-f)*100%),rgba(74,52,28,.25) 0);filter:none}
& .gk-health .gk-track{height:.7em;border:.12em solid var(--gk-inkd);border-radius:1em;background:#fffaf0}
& .gk-objective{background:var(--gk-paper);border:.14em solid var(--gk-inkd);border-radius:${WOBBLE};padding:1em 1.1em .8em;box-shadow:.3em .4em 0 rgba(40,26,10,.3);transform:rotate(1.3deg);max-width:min(19em,100%);gap:.25em}
& .gk-objective::before{content:"";position:absolute;left:50%;top:-.45em;width:.9em;height:.9em;margin-left:-.45em;border-radius:50%;background:var(--gk-stamp);border:.12em solid var(--gk-inkd);box-shadow:.1em .15em 0 rgba(40,26,10,.3)}
& .gk-obj-kind{color:var(--gk-stamp);font-size:.9em}
& .gk-obj-step{font-size:.8em}
& .gk-obj-title{flex-basis:100%;font-size:1.45em;line-height:1}
& .gk-obj-line{font-size:1.1em;line-height:1.15}
& .gk-obj-line::before{content:"";flex:none;width:.7em;height:.7em;border:.12em solid var(--gk-inkd);border-radius:.15em;align-self:center}
& .gk-obj-dist{color:var(--gk-stamp)}
& .gk-obj-timer{color:var(--gk-stamp);font-size:1.3em}
& .gk-obj-prog .gk-track{height:.5em;border:.1em solid var(--gk-inkd);border-radius:1em;background:#fffaf0}
& .gk-obj-prog .gk-fill{background:var(--gk-good)}
& .gk-money,& .gk-clock,& .gk-wanted,& .gk-vehicle{background:var(--gk-paper);border:.14em solid var(--gk-inkd);border-radius:${WOBBLE};padding:.15em .8em;box-shadow:.2em .25em 0 rgba(40,26,10,.3)}
& .gk-money{font-size:1.2em;transform:rotate(1deg);padding-left:1.5em}
& .gk-money::before{content:"";position:absolute;left:.5em;top:50%;width:.5em;height:.5em;margin-top:-.25em;border-radius:50%;border:.12em solid var(--gk-inkd);background:rgba(74,52,28,.2)}
& .gk-wanted{transform:rotate(-1deg);padding:.3em .8em;align-items:flex-start}
& .gk-wanted .gk-k{color:var(--gk-stamp);font-size:1em}
& .gk-mark{background:rgba(74,52,28,.22)}
& .gk-mark.is-on{background:var(--gk-stamp)}
& .gk-wanted-tip{line-height:1.1}
& .gk-escape{border:.08em solid var(--gk-inkd);height:.35em;background:#fffaf0}
& .gk-weapon-btn{background:var(--gk-paper);border:.14em solid var(--gk-inkd);border-radius:${WOBBLE2};padding:.3em .9em .3em 1.6em;box-shadow:.25em .3em 0 rgba(40,26,10,.3);transform:rotate(-1.2deg);position:relative}
& .gk-weapon-btn::before{content:"";position:absolute;left:.5em;top:50%;width:.55em;height:.55em;margin-top:-.28em;border-radius:50%;border:.12em solid var(--gk-inkd);background:rgba(74,52,28,.2)}
& .gk-weapon-ico{width:1.8em;height:1.8em}
& .gk-weapon-name{font-size:1.05em;max-width:9em}
& .gk-mag{font-size:1.5em;font-weight:400}
& .gk-mag::before{content:"×";font-size:.7em;margin-right:.1em;opacity:.7}
& .gk-reserve{display:none}
& .gk-weapon-key{display:none}
& .gk-weapon.is-reload .gk-weapon-btn::before{background:conic-gradient(var(--gk-inkd) calc(var(--gk-busy,1)*360deg),rgba(74,52,28,.12) 0)}
& .gk-weapon.is-swap .gk-weapon-btn{transform:rotate(calc(-1.2deg - (1 - var(--gk-busy,1))*11deg));transform-origin:.8em 50%}
& .gk-weapon.is-swap .gk-mag,& .gk-weapon.is-reload .gk-mag{opacity:.5}
& .gk-vehicle{transform:rotate(1deg);align-items:center}
& .gk-speed-n{font-size:1.7em}
& .gk-cond{height:.4em;border:.08em solid var(--gk-inkd);background:#fffaf0;border-radius:1em}
& .gk-mini{border:.2em solid var(--gk-inkd);box-shadow:0 0 0 .3em var(--gk-paper),0 0 0 .42em var(--gk-inkd),.5em .6em 0 .3em rgba(40,26,10,.28)}
& .gk-map{gap:.7em;align-items:center}
& .gk-place,& .gk-route{background:var(--gk-paper);border:.12em solid var(--gk-inkd);border-radius:${WOBBLE2};padding:0 .8em;font-size:.95em;transform:rotate(-1deg)}
& .gk-route b{color:var(--gk-stamp)}
& .gk-clock{font-size:1em;transform:rotate(1.5deg)}
& .gk-ibtn{background:#fffaf0;border:.14em solid var(--gk-inkd);border-radius:${WOBBLE2};color:var(--gk-inkd);opacity:1;box-shadow:.15em .2em 0 rgba(40,26,10,.3)}

& .gk-r .gx-chip{box-shadow:.2em .25em 0 rgba(40,26,10,.3);padding:.2em .8em}
& .gk-r .gx-toast{font-size:1em;transform:rotate(-.8deg)}
& .gk-r .gx-toast:nth-child(even){transform:rotate(1deg)}
& .gk-r .gx-hint{font-size:1.05em;transform:rotate(-.4deg)}
& .gk-r .gx-banner{background:var(--gk-paper);color:var(--gk-inkd);border:.14em solid var(--gk-inkd);padding:.3em 2.4em .4em;box-shadow:.3em .4em 0 rgba(40,26,10,.3);
  clip-path:polygon(0 0,100% 0,calc(100% - .9em) 50%,100% 100%,0 100%,.9em 50%);transform:rotate(-.8deg)}
& .gk-r .gx-banner-title{font-size:2.1em;line-height:1;color:var(--gk-inkd)}
& .gk-r .gx-banner-sub{color:var(--gk-stamp)!important;letter-spacing:.04em;text-transform:none;font-size:1em;font-weight:400;opacity:1}
& .gk-r .gx-banner-body{font-style:normal;color:var(--gk-inkd)}
& .gk-r .gx-boss-head{color:#fff8e8}
& .gk-r .gx-boss .gx-bar{height:1em;border:.14em solid var(--gk-inkd);background:#fffaf0;box-shadow:.2em .25em 0 rgba(40,26,10,.3)}
& .gk-r .gx-bark{font-size:1.2em}
& .gk-r .gx-slot-ring::before{background:var(--gk-paper);border:.14em solid var(--gk-inkd)}
& .gk-r .gx-slot-ring{color:var(--gk-inkd)}
& .gk-r .gx-xp-lv{color:#fff8e8}
& .gk-r .gx-xp .gx-bar{border:.1em solid var(--gk-inkd);background:#fffaf0;height:.55em}
& .gk-caption{font-size:1.4em;color:#fff8e8;text-shadow:0 .08em 0 #4a341c,0 0 .5em rgba(40,26,10,.8)}

& .gx-modal-title{font-size:2.2em}
& .gx-btn{font-family:var(--gk-body)!important;font-size:1.1em;font-weight:400}
& .gx-btn:focus,& .gx-btn:hover,& .gx-btn[data-on]{box-shadow:.2em .25em 0 rgba(40,26,10,.35);transform:rotate(-1deg)}
& .gx-bar{box-shadow:none;border:.08em solid var(--gk-inkd)}
& .gx-key{border-radius:.3em .5em .35em .45em;font-family:var(--gk-body);font-size:.9em}
& .gx-tbtn{background:rgba(247,237,211,.82);border:.16em solid var(--gk-inkd);color:var(--gk-inkd);box-shadow:.15em .2em 0 rgba(40,26,10,.3)}
& .gx-stick-base{background:rgba(247,237,211,.4);border:.16em dashed var(--gk-inkd)}
& .gx-stick-knob{background:var(--gk-paper);border:.16em solid var(--gk-inkd)}
& .gx-end-kicker,& .gx-card-k{letter-spacing:.02em;text-transform:none;font-size:1em;font-weight:400}
& .gx-dead .gx-btn{position:relative}
& .gx-ui[data-kind="touch"] .gk-tr:has(.gk-map){flex-direction:row-reverse;align-items:flex-start;gap:1.1em}
& .gx-ui[data-kind="touch"] .gk-tr:has(.gk-map) .gk-menu{flex-wrap:wrap-reverse;justify-content:flex-end;width:10.1em;flex:none}
& .gx-ui[data-kind="touch"] .gk-tr .gk-map{margin-top:.45em}
& .gx-ui[data-kind="touch"] .gk-tr .gk-route{display:none}
& .gx-wp{--gx-wp:#b5432e}
& .gx-wp-label{background:var(--gk-paper);color:var(--gk-inkd);border:.12em solid var(--gk-inkd);box-shadow:.15em .2em 0 rgba(40,26,10,.3);text-shadow:none}
& .gx-wp-arrow circle{fill:var(--gk-paper);stroke:var(--gk-inkd)}
&~[data-gx-crosshair]>[data-part="ring"]{width:22px!important;height:20px!important;margin:-10px 0 0 -11px!important;border:2.5px solid #fff8e8!important;border-radius:58% 42% 55% 45%/48% 56% 44% 52%!important;box-shadow:0 0 0 1.5px rgba(74,52,28,.75)!important;transform:rotate(-8deg) scale(var(--gx-open,1))!important;transition:transform .2s ease-out}
&~[data-gx-crosshair]>[data-part="dot"]{background:#fff8e8!important;box-shadow:0 0 0 1.5px rgba(74,52,28,.75)!important}
&~[data-gx-crosshair]>[data-part="tick"]{height:3px!important;border-radius:2px;box-shadow:0 0 0 1.5px rgba(74,52,28,.75)!important}
&~[data-gx-crosshair][data-busy]>[data-part="ring"]{border-style:dotted!important}
&~[data-gx-crosshair][data-busy]>[data-part="meter"]{display:block!important;width:40px;height:8px;margin:18px 0 0 -20px;background:radial-gradient(circle,transparent 1.6px,rgba(74,52,28,.75) 2px,rgba(74,52,28,.75) 3.2px,transparent 3.6px) 0 50%/8px 8px repeat-x;rotate:-3deg}
&~[data-gx-crosshair][data-busy]>[data-part="meter"]::after{content:"";position:absolute;inset:0;background:radial-gradient(circle,#fff8e8 2.2px,transparent 2.8px) 0 50%/8px 8px repeat-x;clip-path:inset(0 calc(100% - var(--gx-busy,1)*100%) 0 0)}
`;
