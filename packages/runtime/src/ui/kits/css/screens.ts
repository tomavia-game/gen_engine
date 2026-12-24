const css = String.raw;

const T = (v: string) => `& .gx-ui[data-title="${v}"]`;
const P = (v: string) => `& .gx-ui[data-pause="${v}"]`;
const M = (v: string) => `& .gx-ui[data-map="${v}"]`;
const D = (v: string) => `& .gx-ui[data-dead="${v}"]`;
const W = (v: string): string => `& .gx-ui[data-wheel="${v}"]`;
const FLAT = (v: string): string => `${W(v)} .gx-ow-wheel-ring{display:none}
${W(v)} .gx-ow-wslot{position:relative!important;left:auto!important;top:auto!important;transform:none}`;
const K = (v: string) => `& .gx-ui[data-talk="${v}"]`;

const title = css`
& .gx-title-name,& .gx-title-tag,& .gx-title-goal,& .gx-title-syn,& .gx-prompt{animation-duration:.25s;animation-delay:0s}
& .gx-title-goal-k{color:var(--gk-accent)}
& .gx-title-syn:not([data-gx-permadeath]){display:none}

${T("poster")} .gx-title{align-items:flex-end;justify-content:flex-start}
${T("poster")} .gx-title-shade{background:linear-gradient(75deg,rgba(0,0,0,.82) 0%,rgba(0,0,0,.35) 46%,rgba(0,0,0,0) 70%)}
${T("poster")} .gx-title-body{align-items:flex-start;text-align:left;gap:.9em;max-width:min(40em,62cqw);padding:0 0 9cqh max(7cqw,var(--gx-el))}
${T("poster")} .gx-title-name{font-weight:200;font-size:clamp(2.6em,11cqmin,6.4em);letter-spacing:.04em;text-transform:none;line-height:.95}
${T("poster")} .gx-title-tag{font-style:normal;font-weight:300;letter-spacing:.34em;text-transform:uppercase;font-size:.78em;opacity:.8;order:-1}
${T("poster")} .gx-title-goal{align-items:flex-start;text-align:left;font-weight:400;font-size:1em;background:none;border:0;padding:0;max-width:30em}
${T("poster")} .gx-prompt{background:none;border:0;border-radius:0;padding:.6em 0 0;margin-top:1.2em;font-weight:500;letter-spacing:.3em;text-transform:uppercase;font-size:.8em;border-top:1px solid rgba(255,255,255,.5);box-shadow:none}

${T("brief")} .gx-title{align-items:stretch;justify-content:flex-start}
${T("brief")} .gx-title-shade{background:linear-gradient(90deg,rgba(6,10,14,.5),rgba(6,10,14,0) 60%)}
${T("brief")} .gx-title-body{position:absolute;left:0;top:0;bottom:0;align-items:flex-start;text-align:left;justify-content:center;gap:.7em;width:min(32em,48cqw);max-width:none;padding:2em 2.2em 2em max(2.2em,var(--gx-el));
  background:linear-gradient(180deg,rgba(8,13,18,.9),rgba(8,13,18,.78));border-right:1px solid var(--gk-accent);box-shadow:inset -.5em 0 0 -.4em var(--gk-accent)}
${T("brief")} .gx-ow-titlemenu{width:100%}
${T("brief")} .gx-title-name{font-size:clamp(2.2em,8.5cqmin,4.4em);text-transform:uppercase;letter-spacing:.02em;line-height:.92;font-weight:700}
${T("brief")} .gx-title-tag{font-style:normal;text-transform:uppercase;letter-spacing:.2em;font-size:.82em;color:var(--gk-accent);order:-1}
${T("brief")} .gx-title-tag::before{content:"// "}
${T("brief")} .gx-title-goal{align-items:flex-start;text-align:left;border:0;border-left:2px solid var(--gk-accent);background:rgba(255,255,255,.04);padding:.5em .8em;font-size:1em;font-weight:500;border-radius:0}
${T("brief")} .gx-prompt{border-radius:0;background:var(--gk-accent);color:#06090c;border:0;text-transform:uppercase;letter-spacing:.16em;font-size:.9em;padding:.7em 1.4em;
  clip-path:polygon(.7em 0,100% 0,100% calc(100% - .7em),calc(100% - .7em) 100%,0 100%,0 .7em)}

${T("splash")} .gx-title{align-items:center;justify-content:center}
${T("splash")} .gx-title-shade{background:radial-gradient(ellipse at 50% 55%,rgba(0,0,0,.15),rgba(0,0,0,.72))}
${T("splash")} .gx-title-body{gap:.5em;padding:0;max-width:min(50em,92cqw)}
${T("splash")} .gx-title-name{font-size:clamp(3em,14cqmin,7.6em);font-style:italic;font-weight:900;text-transform:uppercase;line-height:.86;letter-spacing:-.01em;color:#fff;
  -webkit-text-stroke:.05em #111;paint-order:stroke fill;text-shadow:.07em .07em 0 var(--gk-accent),.13em .13em 0 #111;transform:rotate(-3deg);animation:gk-pop .35s ease both}
${T("splash")} .gx-title-tag{font-style:italic;font-weight:700;text-transform:uppercase;background:#111;color:#fff;padding:.2em 1em;transform:rotate(-3deg) skewX(-9deg);font-size:1.05em;margin-top:.4em}
${T("splash")} .gx-title-goal{background:rgba(0,0,0,.55);border:0;border-radius:.3em;padding:.4em 1em;font-weight:500;margin-top:.6em}
${T("splash")} .gx-prompt{background:var(--gk-accent);color:#111;border:.18em solid #111;border-radius:.3em;box-shadow:.25em .25em 0 #111;font-style:italic;font-weight:900;text-transform:uppercase;font-size:1.3em;padding:.35em 1.4em;transform:skewX(-9deg);margin-top:1em}

${T("cinema")} .gx-title{align-items:flex-end;justify-content:flex-start}
${T("cinema")} .gx-title::before,${T("cinema")} .gx-title::after{content:"";position:absolute;left:0;right:0;height:13cqh;background:#000;z-index:1}
${T("cinema")} .gx-title::before{top:0}
${T("cinema")} .gx-title::after{bottom:0}
${T("cinema")} .gx-title-shade{background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(0,0,0,.7) 100%)}
${T("cinema")} .gx-title-body{z-index:2;align-items:flex-start;text-align:left;gap:.45em;padding:0 0 calc(13cqh + 1.4em) max(5cqw,var(--gx-el));max-width:min(44em,70cqw)}
${T("cinema")} .gx-title-name{font-size:clamp(1.8em,6.5cqmin,3.4em);font-weight:600;letter-spacing:.2em;text-transform:uppercase;line-height:1.05}
${T("cinema")} .gx-title-tag{font-style:normal;font-size:.9em;letter-spacing:.08em;opacity:.8}
${T("cinema")} .gx-title-goal{align-items:flex-start;text-align:left;background:none;border:0;padding:0;font-size:.95em;font-weight:400}
${T("cinema")} .gx-prompt{position:absolute;right:max(5cqw,var(--gx-er));bottom:calc(13cqh / 2 - 1.1em);margin:0;background:none;border:1px solid rgba(255,255,255,.45);border-radius:2em;font-size:.8em;letter-spacing:.2em;text-transform:uppercase;font-weight:500;padding:.5em 1.3em;box-shadow:none}

${T("cover")} .gx-title{align-items:center;justify-content:center}
${T("cover")} .gx-title-shade{background:rgba(58,42,24,.35)}
${T("cover")} .gx-title-body{background:var(--gk-paper);color:var(--gk-inkd);padding:1.8em 2.6em 1.6em;gap:.5em;max-width:min(34em,86cqw);border:.16em solid var(--gk-inkd);
  border-radius:255px 18px 225px 18px/18px 225px 18px 255px;box-shadow:.4em .5em 0 rgba(40,26,10,.35);transform:rotate(-1.2deg)}
${T("cover")} .gx-title-name{font-size:clamp(2.2em,9cqmin,4.2em);line-height:1;color:var(--gk-inkd);text-shadow:none}
${T("cover")} .gx-title-tag{font-size:1.2em;font-style:normal;color:var(--gk-inkd);opacity:.8;text-shadow:none}
${T("cover")} .gx-title-goal{background:none;border:0;border-top:.12em dashed var(--gk-inkd);border-radius:0;padding:.6em 0 0;font-weight:400;color:var(--gk-inkd);text-shadow:none}
${T("cover")} .gx-title-goal-k{color:var(--gk-stamp)}
${T("cover")} .gx-prompt{background:none;color:var(--gk-stamp);border:.16em solid var(--gk-stamp);border-radius:.4em;transform:rotate(2deg);font-size:1.25em;padding:.2em 1em;box-shadow:none;text-shadow:none}
${T("cover")} .gx-title-syn{color:var(--gk-inkd);text-shadow:none}

${T("cart")} .gx-title{align-items:center;justify-content:center}
${T("cart")} .gx-title-art{image-rendering:pixelated}
${T("cart")} .gx-title-shade{background:repeating-linear-gradient(180deg,rgba(0,0,0,.5) 0 2px,rgba(0,0,0,.3) 2px 4px)}
${T("cart")} .gx-title-body{gap:1em;padding:0;max-width:min(46em,90cqw)}
${T("cart")} .gx-title-name{font-size:clamp(1.5em,6.2cqmin,3.2em);line-height:1.25;text-transform:uppercase;color:#fff;text-shadow:.12em .12em 0 var(--gk-accent),.24em .24em 0 #000;letter-spacing:0}
${T("cart")} .gx-title-tag{font-style:normal;font-size:1.15em;background:#000;padding:.1em .6em;box-shadow:0 0 0 2px #000}
${T("cart")} .gx-title-goal{background:#10142a;border:3px solid #fff;border-radius:0;box-shadow:0 0 0 3px #000;padding:.5em .9em;font-weight:400}
${T("cart")} .gx-prompt{background:none;border:0;border-radius:0;font-family:var(--gk-display);font-size:.8em;text-transform:uppercase;box-shadow:none;color:#fff;text-shadow:2px 2px 0 #000}
${T("cart")} .gx-prompt>span{animation:gk-blink 1s steps(1) infinite}
`;

const pause = css`
& .gx-pause .gx-controls{font-size:.9em}

${P("veil")} .gx-scrim{background:rgba(6,8,12,.62);-webkit-backdrop-filter:blur(14px) saturate(.7);backdrop-filter:blur(14px) saturate(.7);justify-content:flex-start}
${P("veil")} .gx-pause{background:none;border:0;box-shadow:none;outline:0;border-radius:0;width:min(60em,92cqw);max-width:none;margin-left:max(8cqw,var(--gx-el));padding:0;gap:1.6em}
${P("veil")} .gx-pause .gx-modal-title{font-weight:200;font-size:3em;letter-spacing:.12em}
${P("veil")} .gx-pause-cols{grid-template-columns:minmax(0,18em) minmax(0,1fr);gap:4em}
${P("veil")} .gx-pause .gx-menu .gx-btn{justify-content:flex-start;background:none!important;border:0;border-bottom:1px solid rgba(255,255,255,.16);border-radius:0;box-shadow:none;padding:.5em 0;font-weight:400;letter-spacing:.06em;color:var(--gk-ink)!important;opacity:.72}
${P("veil")} .gx-pause .gx-menu .gx-btn:focus,${P("veil")} .gx-pause .gx-menu .gx-btn:hover{opacity:1;border-bottom-color:var(--gk-accent);padding-left:.6em}

${P("drawer")} .gx-scrim{background:linear-gradient(90deg,rgba(4,8,12,.8) 0%,rgba(4,8,12,.25) 70%);justify-content:flex-start;align-items:stretch}
${P("drawer")} .gx-pause{width:min(27em,52cqw);max-width:none;max-height:none;height:100%;border-radius:0;border:0;border-right:1px solid var(--gk-accent);padding:calc(var(--gx-et) + .8em) 1.4em 1.2em max(1.4em,var(--gx-el));box-shadow:none;outline:0}
${P("drawer")} .gx-pause .gx-modal-title::before{content:"// ";color:var(--gk-accent)}
${P("drawer")} .gx-pause-cols{grid-template-columns:minmax(0,1fr);gap:1em}

${P("stack")} .gx-scrim{background:rgba(10,10,14,.7)}
${P("stack")}:has(.gx-pause) .gk-tc{visibility:hidden}
${P("stack")} .gx-pause{background:none;border:0;box-shadow:none;outline:0;width:min(52em,94cqw);align-items:stretch;padding:0}
${P("stack")} .gx-pause .gx-modal-head{justify-content:center}
${P("stack")} .gx-pause .gx-modal-title{font-size:3.6em;font-style:italic;font-weight:900;text-transform:uppercase;color:#fff;-webkit-text-stroke:.05em #111;paint-order:stroke fill;text-shadow:.08em .08em 0 var(--gk-accent);transform:rotate(-2deg)}
${P("stack")} .gx-pause .gx-modal-sub{display:none!important}
${P("stack")} .gx-pause-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1.6em;align-items:start}
${P("stack")} .gx-pause .gx-menu{gap:.7em}
${P("stack")} .gx-pause .gx-controls{background:#16161c;border:.18em solid #111;border-radius:.4em;padding:.7em .9em;box-shadow:.3em .3em 0 rgba(0,0,0,.6)}

${P("rail")} .gx-scrim{background:rgba(8,10,14,.3);-webkit-backdrop-filter:grayscale(.85) blur(3px);backdrop-filter:grayscale(.85) blur(3px);justify-content:flex-end;align-items:stretch}
${P("rail")} .gx-pause{width:min(25em,50cqw);max-width:none;max-height:none;height:100%;border-radius:0;border:0;border-left:1px solid rgba(255,255,255,.22);box-shadow:none;outline:0;
  background:rgba(12,16,22,.72);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);padding:calc(var(--gx-et) + 1em) max(1.4em,var(--gx-er)) 1.2em 1.4em}
${P("rail")} .gx-pause .gx-modal-title{font-size:1.2em;letter-spacing:.3em;text-transform:uppercase;font-weight:500}
${P("rail")} .gx-pause-cols{grid-template-columns:minmax(0,1fr);gap:1em}

${P("book")} .gx-scrim{background:rgba(48,34,18,.55)}
${P("book")} .gx-pause{width:min(50em,96cqw);background:var(--gk-paper);color:var(--gk-inkd);border:.16em solid var(--gk-inkd);border-radius:14px 255px 18px 225px/225px 16px 255px 18px;box-shadow:.5em .6em 0 rgba(40,26,10,.35);outline:0;padding:1.4em 1.8em}
${P("book")} .gx-pause .gx-modal-title{font-size:2.4em}
${P("book")} .gx-pause-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0}
${P("book")} .gx-pause-cols>*{padding:0 1.4em}
${P("book")} .gx-pause-cols>*+*{border-left:.12em dashed rgba(74,52,28,.5)}

${P("window")} .gx-scrim{background:rgba(0,0,10,.6)}
${P("window")} .gx-pause{width:min(46em,96cqw);padding:0 0 1em;gap:.8em}
${P("window")} .gx-pause .gx-modal-head{background:#fff;color:#10142a;padding:.4em .8em;align-items:center}
${P("window")} .gx-pause .gx-modal-title{font-size:1em;color:#10142a;text-shadow:none}
${P("window")} .gx-pause .gx-modal-sub{color:#10142a}
${P("window")} .gx-pause-cols{padding:0 1em}
${P("window")} .gx-pause .gx-menu .gx-btn{justify-content:flex-start;background:none!important;border:0;box-shadow:none!important;color:#fff!important;padding:.25em .4em .25em 1.6em;min-height:2.1em;position:relative}
${P("window")} .gx-pause .gx-menu .gx-btn:focus::before,${P("window")} .gx-pause .gx-menu .gx-btn:hover::before{content:"▶";position:absolute;left:.3em;color:var(--gk-accent)}
`;

const map = css`
${M("full")} .gx-ow-mapwrap,${M("frame")} .gx-ow-mapwrap{padding:0;background:rgba(6,8,12,.9)}
${M("full")} .gx-ow-map,${M("frame")} .gx-ow-map{width:100%;height:100%;max-width:none;max-height:none;border-radius:0;border:0;box-shadow:none;outline:0;
  padding:calc(var(--gx-et) + .2em) var(--gx-er) var(--gx-eb) var(--gx-el);background:none}
${M("frame")} .gx-ow-map{background:
  linear-gradient(var(--gk-accent),var(--gk-accent)) left .5em top .5em/1.4em 1px no-repeat,linear-gradient(var(--gk-accent),var(--gk-accent)) left .5em top .5em/1px 1.4em no-repeat,
  linear-gradient(var(--gk-accent),var(--gk-accent)) right .5em top .5em/1.4em 1px no-repeat,linear-gradient(var(--gk-accent),var(--gk-accent)) right .5em top .5em/1px 1.4em no-repeat,
  linear-gradient(var(--gk-accent),var(--gk-accent)) left .5em bottom .5em/1.4em 1px no-repeat,linear-gradient(var(--gk-accent),var(--gk-accent)) left .5em bottom .5em/1px 1.4em no-repeat,
  linear-gradient(var(--gk-accent),var(--gk-accent)) right .5em bottom .5em/1.4em 1px no-repeat,linear-gradient(var(--gk-accent),var(--gk-accent)) right .5em bottom .5em/1px 1.4em no-repeat}
${M("window")} .gx-ow-map{width:min(74em,92cqw);height:min(46em,90cqh)}
${M("device")} .gx-ow-mapwrap{background:rgba(6,8,12,.5);-webkit-backdrop-filter:blur(10px) grayscale(.6);backdrop-filter:blur(10px) grayscale(.6)}
${M("device")} .gx-ow-map{width:min(76em,94cqw);height:min(46em,90cqh);border-radius:1.6em;border:1px solid rgba(255,255,255,.3);background:rgba(10,14,20,.78);box-shadow:0 0 0 .5em rgba(0,0,0,.35),0 1.4em 4em rgba(0,0,0,.6)}
${M("sheet")} .gx-ow-mapwrap{background:rgba(48,34,18,.55)}
${M("sheet")} .gx-ow-map{width:min(74em,93cqw);height:min(46em,90cqh);transform:rotate(-.5deg);border-radius:8px 255px 12px 225px/225px 10px 255px 12px}
`;

const dead = css`
& .gx-dead .gx-dead-sub{font-style:normal}

${D("fade")} .gx-dead{background:rgba(4,5,8,.66);gap:1.1em}
${D("fade")} .gx-dead-title{font-weight:200;font-size:3.2em;letter-spacing:.3em;text-transform:uppercase;animation:none;margin-right:-.3em}
${D("fade")} .gx-dead .gx-btn{background:none!important;border:0;border-top:1px solid rgba(255,255,255,.5);border-radius:0;box-shadow:none;color:#fff!important;letter-spacing:.3em;text-transform:uppercase;font-size:.8em;font-weight:500}

${D("band")} .gx-dead{background:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(4,8,12,.88) 30%,rgba(4,8,12,.88) 70%,rgba(0,0,0,0) 70%);gap:.7em;border-block:0}
${D("band")} .gx-dead::before,${D("band")} .gx-dead::after{content:"";position:absolute;left:0;right:0;height:1px;background:var(--gk-bad)}
${D("band")} .gx-dead::before{top:30%}
${D("band")} .gx-dead::after{top:70%}
${D("band")} .gx-dead-title{font-size:3.4em;text-transform:uppercase;letter-spacing:.14em;color:var(--gk-bad);animation:none;text-shadow:none}
${D("band")} .gx-dead-sub{text-transform:uppercase;letter-spacing:.1em;font-size:.9em}

${D("slam")} .gx-dead{background:radial-gradient(ellipse at center,rgba(0,0,0,.2),rgba(0,0,0,.82));gap:.6em}
${D("slam")} .gx-dead-title{font-size:clamp(3.4em,17cqmin,8.5em);font-style:italic;font-weight:900;text-transform:uppercase;line-height:.9;color:#fff;-webkit-text-stroke:.05em #111;paint-order:stroke fill;
  text-shadow:.07em .07em 0 var(--gk-bad),.13em .13em 0 #111;animation:gk-slam .32s cubic-bezier(.2,1.4,.4,1) both}
${D("slam")} .gx-dead-sub{background:#111;padding:.2em 1em;transform:skewX(-9deg);font-weight:500}

${D("blur")} .gx-dead{background:radial-gradient(ellipse at center,rgba(60,4,10,.15),rgba(40,0,6,.78));-webkit-backdrop-filter:blur(6px) grayscale(.8);backdrop-filter:blur(6px) grayscale(.8);justify-content:flex-end;padding-bottom:14cqh;gap:.7em}
${D("blur")} .gx-dead-title{font-size:1.5em;letter-spacing:.4em;text-transform:uppercase;font-weight:500;animation:none;margin-right:-.4em}

${D("page")} .gx-dead{background:rgba(48,34,18,.6)}
${D("page")} .gx-dead::before{content:"";position:absolute;left:50%;top:50%;width:min(32em,84cqw);height:min(17em,74cqh);transform:translate(-50%,-50%) rotate(-1.4deg);background:var(--gk-paper);
  border:.16em solid var(--gk-inkd);border-radius:255px 18px 225px 18px/18px 225px 18px 255px;box-shadow:.4em .5em 0 rgba(40,26,10,.35)}
${D("page")} .gx-dead>*{position:relative}
${D("page")} .gx-dead-title{color:var(--gk-inkd);text-shadow:none;font-size:2.6em;animation:none}
${D("page")} .gx-dead-sub{color:var(--gk-inkd);max-width:24em}

${D("box")} .gx-dead{background:rgba(0,0,10,.72)}
${D("box")} .gx-dead::before{content:"";position:absolute;left:50%;top:50%;width:min(32em,86cqw);height:min(16em,74cqh);transform:translate(-50%,-50%);background:#10142a;border:3px solid #fff;box-shadow:0 0 0 3px #000}
${D("box")} .gx-dead>*{position:relative}
${D("box")} .gx-dead-title{font-size:1.6em;text-transform:uppercase;animation:gk-blink .3s steps(1) 2;text-shadow:3px 3px 0 #000}
${D("box")} .gx-dead-sub{max-width:24em}
`;

const talk = css`
${K("sub")} .gx-dlgwrap{background:linear-gradient(180deg,transparent 55%,rgba(0,0,0,.6))}
${K("sub")} .gx-dlg{width:min(46em,92%);justify-content:center;margin-bottom:5cqh}
${K("sub")} .gx-dlg-portrait{display:none}
${K("sub")} .gx-dlg-box{background:none;border:0;box-shadow:none;outline:0;-webkit-backdrop-filter:none;backdrop-filter:none;text-align:center;padding:0 0 1.6em;min-height:0}
${K("sub")} .gx-dlg-name{position:static;transform:none;display:inline-block;background:none;border:0;box-shadow:none;color:var(--gk-accent);padding:0;font-size:.8em;letter-spacing:.24em;text-transform:uppercase;margin-bottom:.3em}
${K("sub")} .gx-dlg-text{font-size:1.25em;text-shadow:var(--gk-shadow);min-height:0;color:#fff}
${K("sub")} .gx-dlg-next{right:50%;transform:translateX(50%);bottom:0;animation:none;opacity:.7}
${K("sub")} .gx-dlg-choices{align-items:center}

${K("comms")} .gx-dlgwrap{justify-content:flex-start;background:none}
${K("comms")} .gx-dlg{width:min(40em,70%);margin:0 0 3cqh max(2cqw,var(--gx-el));gap:.6em;align-items:stretch}
${K("comms")} .gx-dlg-portrait{width:5.2em;height:auto;min-height:5.2em;margin:0;border:1px solid var(--gk-accent);background:rgba(8,13,18,.86)}
${K("comms")} .gx-dlg-box{border-left:.25em solid var(--gk-accent);min-height:5.2em;padding:.7em 1em .9em}
${K("comms")} .gx-dlg-name{position:static;transform:none;display:block;background:none;border:0;box-shadow:none;padding:0;color:var(--gk-accent);font-family:var(--gk-numf);font-size:.72em;letter-spacing:.1em;text-transform:uppercase}
${K("comms")} .gx-dlg-name::before{content:"[ "}
${K("comms")} .gx-dlg-name::after{content:" ]"}
${K("comms")} .gx-dlg-text{font-size:1.12em;line-height:1.35;margin-top:.15em}

${K("pop")} .gx-dlg{margin-bottom:2cqh}
${K("pop")} .gx-dlg-box{transform:rotate(-.6deg)}
${K("pop")} .gx-dlg-name{background:var(--gk-accent);color:#111;border:.18em solid #111;border-radius:.3em;font-style:italic;font-weight:900;text-transform:uppercase;transform:translateY(-70%) skewX(-9deg);box-shadow:.2em .2em 0 #111}
${K("pop")} .gx-dlg-text{font-weight:500;font-size:1.15em}

${K("bubble")} .gx-dlgwrap{background:linear-gradient(180deg,transparent 50%,rgba(48,34,18,.4))}
${K("bubble")} .gx-dlg{margin-bottom:3cqh;width:min(48em,96%)}
${K("bubble")} .gx-dlg-portrait .gx-portrait{border-radius:50%}
${K("bubble")} .gx-dlg-box{border-radius:255px 18px 225px 18px/18px 225px 18px 255px;padding:1.1em 1.6em 1.2em}
${K("bubble")} .gx-dlg-box::before{content:"";position:absolute;left:-.85em;bottom:1.5em;width:1.4em;height:1.4em;background:var(--gk-paper);border-left:.16em solid var(--gk-inkd);border-bottom:.16em solid var(--gk-inkd);transform:rotate(45deg) skew(12deg,12deg)}
${K("bubble")} .gx-dlg-name{background:var(--gk-stamp);color:#fff8e8;border:0;border-radius:.4em;transform:translateY(-70%) rotate(-2deg);font-size:1.15em;box-shadow:none}
${K("bubble")} .gx-dlg-text{font-size:1.3em;line-height:1.3}

${K("box")} .gx-dlgwrap{background:none;padding:0}
${K("box")} .gx-dlg{width:min(60em,calc(100% - 2em));margin-bottom:max(1em,var(--gx-eb));gap:0;align-items:stretch}
${K("box")} .gx-dlg-portrait{width:6.6em;height:auto;margin:0;background:#10142a;border:3px solid #fff;border-right:0;box-shadow:0 0 0 3px #000}
${K("box")} .gx-dlg-portrait .gx-portrait{border-radius:0;image-rendering:pixelated}
${K("box")} .gx-dlg-box{min-height:6.6em}
${K("box")} .gx-dlg-name{background:#fff;color:#10142a;border-radius:0;border:0;box-shadow:0 0 0 3px #000;font-size:.7em;transform:translateY(-80%)}
${K("box")} .gx-dlg-text{font-size:1.25em;line-height:1.3}
${K("box")} .gx-dlg-next{animation:gk-blink 1s steps(1) infinite}
${FLAT("list")}
${W("list")} .gx-ow-wheelwrap{background:linear-gradient(270deg,rgba(0,0,0,.78),rgba(0,0,0,0) 62%);justify-content:flex-end;padding-right:max(7cqw,var(--gx-er))}
${W("list")} .gx-ow-wheel{width:min(17em,64cqw);height:auto;display:flex;flex-direction:column}
${W("list")} .gx-ow-wslot{width:100%;height:auto;flex-direction:row-reverse;justify-content:flex-start;gap:.9em;padding:.55em 0!important;border-radius:0!important;background:none!important;border:0!important;border-bottom:1px solid rgba(255,255,255,.16)!important;box-shadow:none!important;color:#fff!important;opacity:.55}
${W("list")} .gx-ow-wslot.is-cur{opacity:.8}
${W("list")} .gx-ow-wslot:focus,${W("list")} .gx-ow-wslot:hover{opacity:1;border-bottom-color:var(--gk-accent)!important;padding-right:.6em!important}
${W("list")} .gx-ow-wname{font-size:1em;max-width:none;letter-spacing:.14em;text-transform:uppercase;font-weight:300}
${W("list")} .gx-ow-wheel-mid{position:static;transform:none;width:auto;order:-1;align-items:flex-end;text-align:right;margin-bottom:1.2em}
${W("list")} .gx-ow-wheel-mid b{font-size:2.2em;font-weight:200;letter-spacing:.06em}
${FLAT("strip")}
${W("strip")} .gx-ow-wheelwrap{background:linear-gradient(0deg,rgba(4,8,12,.88),rgba(4,8,12,0) 64%);align-items:flex-end;padding-bottom:max(9cqh,var(--gx-eb))}
${W("strip")} .gx-ow-wheel{width:auto;height:auto;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,6.6em);gap:.35em;counter-reset:gkw;max-width:94cqw}
${W("strip")} .gx-ow-wslot{width:auto;height:5.6em;border-radius:0!important;counter-increment:gkw;background:rgba(8,13,18,.82)!important;border:1px solid rgba(255,255,255,.22)!important;box-shadow:none!important;color:#fff!important}
${W("strip")} .gx-ow-wslot::before{content:counter(gkw);position:absolute;left:.45em;top:.25em;font-family:var(--gk-mono);font-size:.7em;opacity:.7}
${W("strip")} .gx-ow-wslot.is-cur{box-shadow:inset 0 -3px 0 var(--gk-accent)!important}
${W("strip")} .gx-ow-wslot:focus,${W("strip")} .gx-ow-wslot:hover{border-color:var(--gk-accent)!important;background:color-mix(in srgb,var(--gk-accent) 22%,rgba(8,13,18,.9))!important}
${W("strip")} .gx-ow-wname{text-transform:uppercase;letter-spacing:.08em}
${W("strip")} .gx-ow-wheel-mid{position:absolute;left:0;right:0;top:auto;bottom:calc(100% + .9em);transform:none;width:auto;flex-direction:row;justify-content:center;align-items:baseline;gap:1.1em}
${W("strip")} .gx-ow-wheel-mid b{font-size:1.5em;text-transform:uppercase;letter-spacing:.08em}
${FLAT("cards")}
${W("cards")} .gx-ow-wheelwrap{background:rgba(48,34,18,.58)}
${W("cards")} .gx-ow-wheel{width:auto;height:auto;display:flex;align-items:flex-end;gap:.6em;padding-top:5.4em;max-width:94cqw}
${W("cards")} .gx-ow-wslot{width:6.4em;height:8.6em;border-radius:.4em!important;transform:rotate(-2deg);gap:.5em;transition:transform .09s ease}
${W("cards")} .gx-ow-wslot:nth-of-type(even){transform:rotate(2deg) translateY(.35em)}
${W("cards")} .gx-ow-wslot:focus,${W("cards")} .gx-ow-wslot:hover{transform:translateY(-1em) rotate(0)}
${W("cards")} .gx-ow-wslot .gx-img,${W("cards")} .gx-ow-wslot .gx-icon{width:2.8em;height:2.8em}
${W("cards")} .gx-ow-wname{font-size:.85em}
${W("cards")} .gx-ow-wheel-mid{position:absolute;left:0;right:0;top:0;transform:none;width:auto}
${FLAT("window")}
${W("window")} .gx-ow-wheelwrap{background:rgba(0,0,10,.62)}
${W("window")} .gx-ow-wheel{width:min(21em,84cqw);height:auto;display:flex;flex-direction:column;background:#10142a;border:3px solid #fff;box-shadow:0 0 0 3px #000;padding:.7em}
${W("window")} .gx-ow-wslot{width:100%;height:auto;flex-direction:row;justify-content:flex-start;gap:.8em;border-radius:0!important;border:0!important;background:none!important;box-shadow:none!important;padding:.5em .6em .5em 2em!important;color:#fff!important}
${W("window")} .gx-ow-wslot:focus::before,${W("window")} .gx-ow-wslot:hover::before{content:"";position:absolute;left:.7em;top:50%;margin-top:-.4em;border-left:.6em solid currentColor;border-block:.4em solid transparent}
${W("window")} .gx-ow-wslot:focus,${W("window")} .gx-ow-wslot:hover{background:#fff!important;color:#10142a!important}
${W("window")} .gx-ow-wslot.is-cur .gx-ow-wname::after{content:" *"}
${W("window")} .gx-ow-wname{font-size:.9em;max-width:none}
${W("window")} .gx-ow-wheel-mid{position:static;transform:none;width:auto;order:-1;align-items:flex-start;text-align:left;border-bottom:2px solid #fff;padding:0 .2em .6em;margin-bottom:.4em}
& .gx-ow-bag{height:auto;min-height:0;max-height:min(42em,94cqh)}
`;

export const SCREENS_CSS = title + pause + map + dead + talk;
