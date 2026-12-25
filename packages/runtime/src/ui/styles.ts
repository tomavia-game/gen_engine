import { themeCss } from "./themes";
import { PARTS_CSS } from "./parts";

const DISPLAY = "var(--gx-font-display, var(--gx-t-font-display))";
const BODY = "var(--gx-font-body, var(--gx-t-font-body))";

const css = String.raw;

const core = css`
.gx-root{position:absolute;inset:0;pointer-events:none;overflow:hidden;container-type:size;z-index:10;
  -webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.gx-root *,.gx-root *::before,.gx-root *::after{box-sizing:border-box}
.gx-ui{position:absolute;inset:0;font-family:${BODY};font-weight:var(--gx-t-body-weight);color:var(--gx-ink);
  font-size:clamp(12px,2.25cqmin,21px);line-height:1.35;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;
  --gx-el:max(1em,env(safe-area-inset-left));--gx-er:max(1em,env(safe-area-inset-right));
  --gx-et:max(.9em,env(safe-area-inset-top));--gx-eb:max(.9em,env(safe-area-inset-bottom))}
:where(.gx-ui) button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;-webkit-appearance:none;appearance:none}
:where(.gx-ui) p{margin:0}
.gx-display{font-family:${DISPLAY};text-transform:var(--gx-t-display-case);letter-spacing:var(--gx-t-display-track);font-weight:var(--gx-t-display-weight)}
.gx-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.gx-icon{width:1em;height:1em;display:inline-block;vertical-align:-.14em;flex:none;max-width:none;max-height:none}
.gx-img{background-repeat:no-repeat;image-rendering:var(--gx-image-rendering);flex:none;width:100%;height:100%}
.gx-panel{background:var(--gx-panel-bg);border:var(--gx-panel-border);border-radius:var(--gx-radius);
  box-shadow:var(--gx-panel-outline),var(--gx-panel-shadow);-webkit-backdrop-filter:var(--gx-panel-filter);backdrop-filter:var(--gx-panel-filter);color:var(--gx-ink)}
.gx-chip{background:var(--gx-chip-bg);border:var(--gx-panel-border);border-radius:var(--gx-radius);
  box-shadow:var(--gx-panel-outline),0 2px 8px rgba(0,0,0,.25);-webkit-backdrop-filter:var(--gx-panel-filter);backdrop-filter:var(--gx-panel-filter);
  color:var(--gx-ink);padding:.35em .65em}
.gx-root[data-theme="pixel"] .gx-chip{border-width:3px}
.gx-ui [data-gx-ui]{pointer-events:auto}

/* buttons */
.gx-btn{display:flex;align-items:center;justify-content:center;gap:.55em;min-height:2.6em;padding:.45em 1.2em;
  background:var(--gx-btn-bg)!important;border:var(--gx-btn-border)!important;border-radius:var(--gx-btn-radius)!important;color:var(--gx-btn-ink)!important;
  font-family:${DISPLAY}!important;text-transform:var(--gx-t-display-case);letter-spacing:var(--gx-t-display-track);font-weight:600;
  transition:transform .12s ease,background .12s ease,color .12s ease,box-shadow .12s ease;outline:none;position:relative;text-align:center;line-height:1.15}
.gx-btn:focus,.gx-btn:hover,.gx-btn[data-on]{background:var(--gx-btn-on-bg)!important;color:var(--gx-btn-on-ink)!important;box-shadow:0 0 0 3px var(--gx-accent-soft)}
.gx-btn:focus .gx-key,.gx-btn:hover .gx-key,.gx-btn[data-on] .gx-key{background:transparent;color:inherit;border-color:currentColor}
.gx-btn:active{transform:scale(.97)}
.gx-btn[aria-disabled="true"]{opacity:.45;cursor:default}
.gx-btn[aria-disabled="true"]:hover{background:var(--gx-btn-bg)!important;color:var(--gx-btn-ink)!important;box-shadow:none}
.gx-root[data-theme="neon"] .gx-btn:focus,.gx-root[data-theme="neon"] .gx-btn:hover{box-shadow:0 0 14px rgba(34,240,255,.6)}
.gx-root[data-theme="pixel"] .gx-btn:focus,.gx-root[data-theme="pixel"] .gx-btn:hover{box-shadow:4px 4px 0 rgba(0,0,0,.6)}

/* glyphs */
.gx-glyph{display:inline-flex;align-items:center;gap:.2em;vertical-align:middle;line-height:1}
.gx-key{display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .4em;font:600 .78em/1 ${BODY};
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:0;text-transform:none;
  background:var(--gx-key-bg);color:var(--gx-key-ink);border:1px solid var(--gx-key-border);border-bottom-width:3px;border-radius:.35em}
.gx-padb{display:inline-flex;align-items:center;justify-content:center;width:1.55em;height:1.55em;border-radius:50%;
  font:800 .8em/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;background:#3a3f4a;box-shadow:inset 0 -2px 0 rgba(0,0,0,.35),0 0 0 1.5px rgba(255,255,255,.55)}
.gx-padb[data-b="A"]{background:#2fa85a}.gx-padb[data-b="B"]{background:#d6404a}.gx-padb[data-b="X"]{background:#2f74d8}.gx-padb[data-b="Y"]{background:#d9a514}
.gx-padpill{display:inline-flex;align-items:center;justify-content:center;height:1.45em;padding:0 .45em;border-radius:.45em;
  font:800 .72em/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;background:#3a3f4a;box-shadow:0 0 0 1.5px rgba(255,255,255,.5)}
.gx-tapicon{display:inline-flex;align-items:center;justify-content:center;width:1.6em;height:1.6em;border-radius:50%;
  background:rgba(255,255,255,.16);border:1.5px solid rgba(255,255,255,.7);color:#fff}
.gx-root[data-theme="parchment"] .gx-panel .gx-tapicon,.gx-root[data-theme="cozy"] .gx-panel .gx-tapicon{background:var(--gx-accent-soft);border-color:var(--gx-ink-dim);color:var(--gx-ink)}

/* bars */
.gx-bar{position:relative;height:.8em;border-radius:99px;background:var(--gx-bar-back);overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.4)}
.gx-root[data-theme="pixel"] .gx-bar,.gx-root[data-theme="neon"] .gx-bar{border-radius:0}
.gx-bar-fill{position:absolute;inset:0 auto 0 0;background:var(--gx-hp);border-radius:inherit;transition:width .25s ease}
.gx-bar-trail{position:absolute;inset:0 auto 0 0;background:var(--gx-chip-trail);border-radius:inherit;transition:width .6s ease .35s}

@keyframes gx-fade{from{opacity:0}to{opacity:1}}
@keyframes gx-rise{from{opacity:0;transform:translateY(.6em)}to{opacity:1;transform:none}}
@keyframes gx-drop{from{opacity:0;transform:translateY(-.6em)}to{opacity:1;transform:none}}
@keyframes gx-pop{0%{opacity:0;transform:scale(.9)}60%{opacity:1;transform:scale(1.03)}100%{transform:scale(1)}}
@keyframes gx-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
@keyframes gx-blink{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes gx-shake{0%,100%{transform:none}20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}
@keyframes gx-glow{0%{box-shadow:0 0 0 0 var(--gx-accent)}100%{box-shadow:0 0 0 .6em transparent}}
@keyframes gx-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(.18em)}}
@keyframes gx-spin{to{transform:rotate(360deg)}}
`;

const play = css`
/* ---------------------------------------------------------------- playing */
.gx-tl{position:absolute;left:var(--gx-el);top:var(--gx-et);display:flex;flex-direction:column;align-items:flex-start;gap:.45em;max-width:46cqw}
.gx-tr{position:absolute;right:var(--gx-er);top:var(--gx-et);display:flex;align-items:flex-start;gap:.5em;max-width:44cqw}
.gx-tc{position:absolute;left:50%;top:var(--gx-et);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.5em;width:min(30em,46cqw)}
.gx-bc{position:absolute;left:50%;bottom:var(--gx-eb);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.6em;width:min(38em,62cqw)}
.gx-br{position:absolute;right:var(--gx-er);bottom:var(--gx-eb);display:flex;align-items:flex-end;gap:.55em}

.gx-hearts{display:flex;flex-wrap:wrap;gap:.12em;max-width:13.5em;filter:drop-shadow(0 1px 2px rgba(0,0,0,.55))}
.gx-heart{width:1.55em;height:1.4em;display:block}
.gx-heart-fill{fill:var(--gx-heart)}.gx-heart-empty{fill:var(--gx-heart-empty)}.gx-heart-line{fill:none;stroke:var(--gx-heart-stroke);stroke-width:1.6}
.gx-heart-hi{fill:var(--gx-heart-hi);opacity:.75}
.gx-root[data-theme="pixel"] .gx-heart{shape-rendering:crispEdges}
.gx-hurt{animation:gx-shake .35s ease}
.gx-low .gx-heart:last-of-type,.gx-low .gx-bar-fill{animation:gx-blink 1s ease-in-out infinite}
.gx-hp{display:flex;align-items:center;gap:.5em}
.gx-hp .gx-bar{width:13em;height:1em}
.gx-hp-num{font-size:.8em;font-variant-numeric:tabular-nums;color:var(--gx-float-ink);text-shadow:var(--gx-float-shadow);font-weight:700}
.gx-low .gx-bar-fill{background:var(--gx-hp-low)}
.gx-xp{display:flex;align-items:center;gap:.45em}
.gx-xp .gx-bar{width:10em;height:.42em}.gx-xp .gx-bar-fill{background:var(--gx-xp)}
.gx-xp-lv{font-size:.78em;font-weight:800;color:var(--gx-float-ink);text-shadow:var(--gx-float-shadow)}
.gx-counters{display:flex;gap:.4em;flex-wrap:wrap}
.gx-counter{display:inline-flex;align-items:center;gap:.35em;padding:.2em .6em .2em .3em;font-weight:700;font-variant-numeric:tabular-nums}
.gx-counter .gx-img,.gx-counter .gx-icon{width:1.35em;height:1.35em}
.gx-counter.is-bump{animation:gx-pulse .35s ease}
.gx-counter small{opacity:.65;font-weight:600}

.gx-toasts{display:flex;flex-direction:column;gap:.3em;align-items:flex-start;margin-top:.2em}
.gx-toast{animation:gx-rise .22s ease both;max-width:22em;font-size:.9em;display:flex;gap:.4em;align-items:center}
.gx-toast b{color:var(--gx-accent);font-weight:800}
.gx-toast.is-out{opacity:0;transition:opacity .3s ease}

.gx-pausebtn{width:2.5em;height:2.5em;padding:0!important;display:flex!important;align-items:center;justify-content:center;border-radius:50%!important;flex:none}
.gx-pausebtn .gx-icon{width:1.1em;height:1.1em}
.gx-quests{display:flex;flex-direction:column;gap:.35em;align-items:stretch;min-width:12em;max-width:19em}
.gx-quest{padding:.45em .75em .5em;transition:box-shadow .3s ease}
.gx-quest-title{display:flex;align-items:center;gap:.4em;font-size:.74em;color:var(--gx-ink-dim);font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.gx-quest.is-main .gx-quest-title{color:var(--gx-accent)}
.gx-quest-text{font-size:.95em;font-weight:600;line-height:1.25;margin-top:.1em}
.gx-quest-prog{display:flex;align-items:center;gap:.5em;margin-top:.3em;font-size:.78em;font-variant-numeric:tabular-nums;color:var(--gx-ink-dim)}
.gx-quest-prog .gx-bar{flex:1;height:.36em}.gx-quest-prog .gx-bar-fill{background:var(--gx-accent)}
.gx-quest.is-flash{animation:gx-glow .9s ease-out 2}
.gx-quest.is-side{opacity:.92}

.gx-wave{display:flex;align-items:center;gap:.7em;font-weight:700}
.gx-wave .gx-display{font-size:1.05em}
.gx-wave small{font-size:.8em;color:var(--gx-ink-dim);font-weight:600}
.gx-timer{font-variant-numeric:tabular-nums;font-weight:800;font-size:1.1em;display:flex;align-items:center;gap:.35em}
.gx-timer.is-low{color:var(--gx-bad);animation:gx-pulse 1s ease-in-out infinite}
.gx-hint{display:flex;align-items:center;gap:.6em;animation:gx-drop .25s ease both;max-width:100%;font-size:.95em;padding:.5em .85em}
.gx-hint .gx-glyph{font-size:1.05em}

.gx-center{position:absolute;left:0;right:0;top:22cqh;display:flex;flex-direction:column;align-items:center;gap:.9em;pointer-events:none}
.gx-banner{display:flex;flex-direction:column;align-items:center;text-align:center;padding:.5em 4em .6em;background:var(--gx-banner-band);
  animation:gx-pop .4s cubic-bezier(.2,.9,.3,1.2) both;color:var(--gx-float-ink);text-shadow:var(--gx-float-shadow);max-width:94cqw}
.gx-banner-sub{font-size:.85em;letter-spacing:.24em;text-transform:uppercase;opacity:.85;font-weight:700}
.gx-banner-title{font-size:2.5em;line-height:1.05}
.gx-banner-body{font-size:.98em;font-style:italic;opacity:.92;margin-top:.2em;max-width:34em}
.gx-banner.tone-boss .gx-banner-title{color:#fff;font-size:2.8em}
.gx-banner.tone-boss .gx-banner-sub{color:var(--gx-accent)}
.gx-root[data-theme="parchment"] .gx-banner.tone-boss .gx-banner-sub,.gx-root[data-theme="cozy"] .gx-banner.tone-boss .gx-banner-sub{color:#ffd58a}
.gx-banner.tone-ability .gx-banner-sub,.gx-banner.tone-good .gx-banner-sub{color:var(--gx-good)}
.gx-banner.is-out{opacity:0;transition:opacity .35s ease}
.gx-questnote{display:flex;align-items:center;gap:.6em;animation:gx-rise .3s ease both;padding:.45em 1em}
.gx-questnote small{display:block;font-size:.72em;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-accent);font-weight:800}
.gx-questnote.tone-good small{color:var(--gx-good)}
.gx-questnote .gx-display{font-size:1.15em}
.gx-questnote .gx-icon{width:1.5em;height:1.5em;color:var(--gx-accent)}

.gx-interact{display:flex;align-items:center;gap:.55em;animation:gx-rise .18s ease both;font-weight:700;padding:.4em .85em .4em .5em}
.gx-interact .gx-glyph{font-size:1.1em}
.gx-interact small{color:var(--gx-ink-dim);font-weight:600}
.gx-boss{width:100%;display:flex;flex-direction:column;gap:.25em;animation:gx-rise .35s ease both}
.gx-boss-head{display:flex;align-items:baseline;justify-content:space-between;gap:1em;color:var(--gx-float-ink);text-shadow:var(--gx-float-shadow)}
/* The name is never cut: it keeps its width (and wraps if the bar is narrower than it); the title gives way. */
.gx-boss-name{font-size:1.2em;flex:none;max-width:100%;overflow-wrap:anywhere}
.gx-boss-title{font-size:.8em;font-style:italic;opacity:.85;flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gx-boss .gx-bar{height:1em;box-shadow:inset 0 1px 2px rgba(0,0,0,.5),0 0 0 1.5px rgba(0,0,0,.55),0 0 0 2.5px rgba(255,255,255,.22)}
.gx-boss .gx-bar-fill{background:var(--gx-boss)}
.gx-boss-pips{display:flex;gap:.3em;align-items:center}
.gx-pip{width:.62em;height:.62em;transform:rotate(45deg);border:1.5px solid rgba(255,255,255,.85);background:rgba(0,0,0,.35)}
.gx-pip.is-on{background:var(--gx-accent);box-shadow:0 0 6px var(--gx-accent)}
.gx-bark{font-style:italic;color:var(--gx-float-ink);text-shadow:var(--gx-float-shadow);font-size:1.02em;text-align:center;animation:gx-rise .3s ease both}
.gx-bark::before{content:"\201C"}.gx-bark::after{content:"\201D"}

.gx-slot{position:relative;display:flex;flex-direction:column;align-items:center;gap:.25em}
.gx-slot-ring{position:relative;width:3em;height:3em;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:conic-gradient(var(--gx-accent) calc(var(--p,1)*360deg),rgba(0,0,0,.35) 0);box-shadow:0 2px 8px rgba(0,0,0,.35)}
.gx-slot-ring::before{content:"";position:absolute;inset:.2em;border-radius:50%;background:var(--gx-chip-bg);border:var(--gx-panel-border);border-width:1px}
.gx-slot-ring>*{position:relative}
.gx-slot-ring .gx-icon,.gx-slot-ring .gx-img{width:1.6em;height:1.6em}
.gx-slot:not(.is-ready) .gx-slot-ring>*{opacity:.5}
.gx-slot.is-ready .gx-slot-ring{animation:gx-pop .3s ease}
.gx-slot-count{position:absolute;right:-.2em;top:-.2em;min-width:1.3em;height:1.3em;padding:0 .25em;border-radius:99px;background:var(--gx-accent);color:var(--gx-accent-ink);
  font-size:.72em;font-weight:800;display:flex;align-items:center;justify-content:center}
.gx-slot .gx-glyph{font-size:.85em}
.gx-root[data-theme="pixel"] .gx-slot-ring,.gx-root[data-theme="pixel"] .gx-slot-ring::before{border-radius:0}
`;

const screens = css`
/* ---------------------------------------------------------------- screens */
.gx-screen{position:absolute;inset:0;pointer-events:auto;display:flex;align-items:center;justify-content:center;
  padding:var(--gx-et) var(--gx-er) var(--gx-eb) var(--gx-el);animation:gx-fade .25s ease both}
.gx-scrim{background:var(--gx-scrim)}
.gx-modal{position:relative;display:flex;flex-direction:column;gap:.9em;padding:1.3em 1.5em 1.4em;max-width:min(46em,94cqw);max-height:100%;overflow:auto;
  animation:gx-pop .3s ease both;overscroll-behavior:contain}
.gx-modal-head{display:flex;align-items:flex-end;justify-content:space-between;gap:1em}
.gx-modal-title{font-size:1.8em;line-height:1.05;margin:0}
.gx-modal-sub{color:var(--gx-ink-dim);font-size:.92em}
.gx-rule{height:1px;background:currentColor;opacity:.18;border:0;margin:0}
.gx-row{display:flex;gap:.7em;flex-wrap:wrap;justify-content:center}
.gx-col{display:flex;flex-direction:column;gap:.55em}

/* title */
.gx-title{background:#000;align-items:flex-end;justify-content:center;cursor:pointer}
.gx-title-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:gx-fade 1s ease both}
.gx-title-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.12) 0%,rgba(0,0,0,0) 30%,rgba(0,0,0,.35) 55%,rgba(0,0,0,.86) 100%)}
.gx-title-body{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:.6em;max-width:min(44em,92cqw);padding-bottom:4cqh;
  color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.7),0 1px 2px rgba(0,0,0,.8)}
.gx-title-name{font-size:clamp(2.4em,10cqmin,5.2em);line-height:.98;margin:0;animation:gx-rise .8s ease .15s both;text-wrap:balance}
.gx-title-tag{font-size:1.2em;font-style:italic;opacity:.95;animation:gx-rise .8s ease .3s both;text-wrap:balance}
/* #140: the synopsis is shown whole (up to the spec's 400 characters), never cut with an ellipsis; short screens leave it out. */
.gx-title-syn{font-size:.98em;line-height:1.45;opacity:.86;max-width:38em;animation:gx-rise .8s ease .45s both;text-wrap:pretty}
.gx-prompt{margin-top:.8em;display:inline-flex;align-items:center;gap:.6em;font-size:1.05em;font-weight:700;padding:.55em 1.3em;border-radius:99px;
  background:rgba(0,0,0,.42);border:1px solid rgba(255,255,255,.35);animation:gx-rise .8s ease .7s both}
.gx-prompt>span{animation:gx-blink 2.2s ease-in-out infinite}
.gx-root[data-theme="pixel"] .gx-prompt{border-radius:0;border:3px solid #fff}
.gx-root[data-theme="neon"] .gx-prompt{border-color:var(--gx-accent);box-shadow:0 0 16px rgba(34,240,255,.45)}

/* intro */
.gx-intro{background:radial-gradient(ellipse at 50% 60%,rgba(10,10,18,.78),rgba(2,2,6,.96));flex-direction:column;cursor:pointer}
.gx-intro-line{font-size:1.55em;line-height:1.45;text-align:center;max-width:min(28em,86cqw);color:#f6f1e7;text-shadow:0 2px 10px rgba(0,0,0,.6);
  animation:gx-rise .7s ease both;text-wrap:balance}
.gx-intro-foot{position:absolute;left:0;right:0;bottom:var(--gx-eb);display:flex;justify-content:center;align-items:center;gap:1.4em;color:rgba(255,255,255,.75);font-size:.9em}
.gx-dots{display:flex;gap:.4em}.gx-dots i{width:.45em;height:.45em;border-radius:50%;background:rgba(255,255,255,.3)}.gx-dots i.is-on{background:#fff}
.gx-skip{position:absolute;top:var(--gx-et);right:var(--gx-er);min-height:2.2em!important;font-size:.85em}

/* dialogue */
.gx-dlgwrap{align-items:flex-end;background:linear-gradient(180deg,transparent 40%,rgba(0,0,0,.45));cursor:pointer}
.gx-dlg{position:relative;width:min(54em,100%);display:flex;align-items:flex-end;gap:1em;animation:gx-rise .25s ease both}
.gx-dlg-portrait{position:relative;flex:none;width:7.5em;height:7.5em;margin-bottom:.2em}
.gx-portrait{width:100%;height:100%;border-radius:var(--gx-radius);background-color:var(--gx-accent-soft);overflow:hidden;
  border:var(--gx-panel-border);box-shadow:var(--gx-panel-shadow);display:flex;align-items:center;justify-content:center}
.gx-root[data-theme="cozy"] .gx-portrait,.gx-root[data-theme="minimal"] .gx-portrait{border-radius:50%}
.gx-portrait.is-initial{background:var(--gx-panel-bg);font-size:3.2em}
.gx-portrait .gx-img{width:100%;height:100%}
.gx-emote{position:absolute;right:-.35em;top:-.35em;min-width:1.8em;height:1.8em;padding:0 .35em;border-radius:99px;display:flex;align-items:center;justify-content:center;
  background:var(--gx-panel-bg);border:var(--gx-panel-border);border-width:1.5px;font-weight:800;font-size:.9em;color:var(--gx-accent);box-shadow:0 2px 6px rgba(0,0,0,.3);
  animation:gx-pop .3s ease both}
.gx-dlg-portrait[data-emote="happy"] .gx-portrait{animation:gx-bob .5s ease 2}
.gx-dlg-portrait[data-emote="angry"] .gx-portrait,.gx-dlg-portrait[data-emote="surprised"] .gx-portrait{animation:gx-shake .35s ease}
.gx-dlg-portrait[data-emote="sad"] .gx-portrait{filter:saturate(.7) brightness(.92)}
.gx-dlg-box{position:relative;flex:1;min-width:0;padding:1em 1.3em 1.1em;min-height:6.6em}
.gx-dlg-name{position:absolute;left:1em;top:0;transform:translateY(-62%);padding:.25em .8em;font-size:.95em;border-radius:var(--gx-btn-radius);
  background:var(--gx-btn-on-bg);color:var(--gx-btn-on-ink);box-shadow:0 2px 6px rgba(0,0,0,.3);white-space:nowrap}
.gx-dlg-text{font-size:1.12em;line-height:1.5;min-height:3em;text-wrap:pretty;margin-top:.2em}
.gx-dlg-text .gx-ghost{opacity:0}
.gx-dlg.is-narrator .gx-dlg-text{font-style:italic;text-align:center}
.gx-dlg-choices{display:flex;flex-direction:column;gap:.4em;margin-top:.75em}
.gx-choice{justify-content:flex-start!important;text-align:left!important;font-family:${BODY}!important;text-transform:none!important;letter-spacing:0!important;
  min-height:2.3em!important;padding:.35em .9em!important;border-radius:var(--gx-btn-radius)!important;animation:gx-rise .2s ease both}
.gx-choice-n{opacity:.6;font-weight:800;min-width:1.1em}
.gx-choice.is-off{opacity:.5}
.gx-choice.is-off .gx-choice-t{text-decoration:line-through;text-decoration-thickness:1px}
.gx-dlg-next{position:absolute;right:.9em;bottom:.6em;display:flex;align-items:center;gap:.35em;font-size:.85em;color:var(--gx-ink-dim);animation:gx-bob 1.1s ease-in-out infinite}

/* shop */
.gx-shop{width:min(36em,94cqw)}
.gx-wallet{display:inline-flex;align-items:center;gap:.35em;font-weight:800;font-size:1.1em;font-variant-numeric:tabular-nums}
.gx-wallet .gx-img,.gx-wallet .gx-icon{width:1.4em;height:1.4em}
.gx-shop-list{display:flex;flex-direction:column;gap:.45em;overflow:auto;padding:.2em;margin:-.2em;touch-action:pan-y}
.gx-shop-row{display:grid!important;grid-template-columns:auto 1fr auto;align-items:center;gap:.8em;text-align:left!important;
  font-family:${BODY}!important;text-transform:none!important;letter-spacing:0!important;padding:.45em .7em .45em .5em!important;border-radius:var(--gx-radius)!important}
.gx-shop-icon{width:2.6em;height:2.6em;display:flex;align-items:center;justify-content:center;border-radius:calc(var(--gx-radius) * .7);background:rgba(0,0,0,.12)}
.gx-shop-icon .gx-img,.gx-shop-icon .gx-icon{width:2.1em;height:2.1em}
.gx-shop-name{font-weight:800;display:block}
.gx-shop-desc{display:block;font-size:.82em;opacity:.75;line-height:1.3}
.gx-price{display:inline-flex;align-items:center;gap:.3em;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.gx-price .gx-img,.gx-price .gx-icon{width:1.2em;height:1.2em}
.gx-price.is-short{color:var(--gx-bad)}
.gx-owned{font-size:.75em;opacity:.7;font-weight:600;margin-left:.4em}

/* level up */
.gx-levelup{width:min(50em,96cqw);align-items:stretch}
.gx-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.8em}
.gx-card{display:flex!important;flex-direction:column;align-items:center!important;justify-content:flex-start!important;gap:.45em!important;padding:1em .9em 1.1em!important;
  min-height:12em;text-transform:none!important;letter-spacing:0!important;font-family:${BODY}!important;border-radius:var(--gx-radius)!important;animation:gx-rise .35s ease both}
.gx-card:nth-child(2){animation-delay:.06s}.gx-card:nth-child(3){animation-delay:.12s}
.gx-card-icon{width:3.2em;height:3.2em;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--gx-accent-soft);color:var(--gx-accent)}
.gx-card:focus .gx-card-icon,.gx-card:hover .gx-card-icon{background:rgba(255,255,255,.22);color:inherit}
.gx-card-icon .gx-icon{width:1.8em;height:1.8em}
.gx-card-name{font-family:${DISPLAY};font-weight:var(--gx-t-display-weight);text-transform:var(--gx-t-display-case);letter-spacing:var(--gx-t-display-track);font-size:1.12em;text-align:center}
.gx-card-desc{font-size:.88em;line-height:1.35;text-align:center;opacity:.85;font-weight:500}
.gx-card-stacks{display:flex;gap:.2em;margin-top:auto;padding-top:.4em}
.gx-star{width:.6em;height:.6em;border-radius:50%;border:1.5px solid currentColor;opacity:.55}
.gx-star.is-on{background:currentColor;opacity:1}
.gx-star.is-next{background:currentColor;opacity:.9;animation:gx-blink 1.2s ease-in-out infinite}
.gx-new{font-size:.68em;font-weight:800;letter-spacing:.12em;text-transform:uppercase;padding:.15em .5em;border-radius:99px;background:var(--gx-accent);color:var(--gx-accent-ink)}

/* dead and end */
.gx-dead{background:radial-gradient(ellipse at center,rgba(60,0,10,.45),rgba(10,0,4,.88));flex-direction:column;gap:1em;text-align:center}
.gx-dead-title{font-size:3em;color:#fff;text-shadow:0 2px 18px rgba(0,0,0,.8);margin:0;animation:gx-pop .6s ease both}
.gx-dead-sub{color:rgba(255,255,255,.8);font-style:italic;max-width:30em}
.gx-end{width:min(40em,94cqw);text-align:center;align-items:center}
.gx-end-kicker{font-size:.85em;letter-spacing:.3em;text-transform:uppercase;font-weight:800;color:var(--gx-accent)}
.gx-end.is-lost .gx-end-kicker{color:var(--gx-bad)}
.gx-end-text{font-size:1.15em;font-style:italic;line-height:1.5;max-width:32em;text-wrap:balance}
.gx-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5em;width:100%}
.gx-stat{padding:.55em .4em;border-radius:calc(var(--gx-radius) * .8);background:var(--gx-accent-soft);display:flex;flex-direction:column;align-items:center}
.gx-stat-v{font-size:1.45em;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.1}
.gx-stat-k{font-size:.72em;letter-spacing:.1em;text-transform:uppercase;opacity:.75;font-weight:700}

/* pause */
.gx-pause{width:min(44em,96cqw)}
.gx-pause-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:1.4em;align-items:start}
.gx-menu{display:flex;flex-direction:column;gap:.5em}
.gx-slider{display:grid;grid-template-columns:1.3em 1fr 2.4em;align-items:center;gap:.6em;padding:.35em .6em;border-radius:var(--gx-btn-radius);outline:none;cursor:pointer;touch-action:none}
.gx-slider:focus,.gx-slider:hover{background:var(--gx-accent-soft);box-shadow:0 0 0 2px var(--gx-accent)}
.gx-slider-label{font-size:.78em;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.8;grid-column:1/-1;margin-bottom:-.3em}
.gx-slider-track{position:relative;height:.45em;border-radius:99px;background:var(--gx-bar-back)}
.gx-slider-fill{position:absolute;inset:0 auto 0 0;border-radius:inherit;background:var(--gx-accent)}
.gx-slider-thumb{position:absolute;top:50%;width:1.1em;height:1.1em;margin:-.55em 0 0 -.55em;border-radius:50%;background:var(--gx-btn-on-ink);border:2px solid var(--gx-accent);box-shadow:0 1px 4px rgba(0,0,0,.4)}
.gx-root[data-theme="pixel"] .gx-slider-thumb,.gx-root[data-theme="pixel"] .gx-slider-track{border-radius:0}
.gx-slider-val{font-variant-numeric:tabular-nums;font-size:.85em;text-align:right;font-weight:700}
.gx-controls{display:flex;flex-direction:column;gap:.15em;font-size:.9em}
.gx-controls-head{font-size:.78em;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--gx-ink-dim);margin-bottom:.3em;display:flex;align-items:center;gap:.5em}
.gx-ctrl-row{display:flex;align-items:center;justify-content:space-between;gap:.8em;padding:.22em 0;border-bottom:1px dashed rgba(127,127,127,.25)}
.gx-ctrl-row:last-child{border-bottom:0}
.gx-ctrl-row>span:first-child{font-weight:600}
.gx-ctrl-keys{display:flex;gap:.25em;align-items:center;flex-wrap:wrap;justify-content:flex-end;font-size:.95em}
.gx-ctrl-keys em{font-style:normal;opacity:.5;font-size:.8em}
/* Pause, Controls (screens/Controls.tsx) */
.gx-ctl{width:min(46em,96cqw)}
.gx-ctl-tabs,.gx-ctl-presets,.gx-ctl-opt{display:flex;flex-wrap:wrap;gap:.4em;align-items:center}
.gx-ctl-chip{min-height:2.2em!important;padding:.3em .85em!important;font-size:.9em}
.gx-ctl-chip .gx-icon{width:1em;height:1em}
.gx-ctl-now{font-size:.72em;font-weight:700;opacity:.7;text-transform:uppercase;letter-spacing:.06em}
.gx-ctl-opt>span{min-width:7em;font-weight:700}
.gx-ctl-statusline{display:flex;flex-wrap:wrap;align-items:center;gap:.3em .6em}
.gx-ctl-status{margin:0;min-height:1.4em;font-weight:600}
.gx-ctl-status.is-bad,.gx-ctl-line.is-bad{color:#ff8a7a}
.gx-ctl-line{margin:0;color:var(--gx-ink-dim);font-size:.85em}
.gx-ctl-list{display:flex;flex-direction:column;gap:.6em;max-height:46cqh;overflow:auto;padding-right:.3em}
.gx-ctl-group{display:flex;flex-direction:column}
.gx-ctl-group .gx-ow-ctitle{font-size:.78em;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--gx-ink-dim);margin:.2em 0}
.gx-ctl-name{display:flex;flex-direction:column}
.gx-ctl-name small{font-weight:400;font-size:.78em;color:var(--gx-ink-dim)}
.gx-ctl-row.is-capture{background:var(--gx-accent-soft);border-radius:var(--gx-btn-radius)}
.gx-ctl-wait{opacity:1!important;font-size:.9em!important;font-weight:700;animation:gx-pulse 1s ease-in-out infinite alternate}
.gx-ctl-cap{display:inline-flex;align-items:center;gap:.2em}
.gx-ctl-x{display:inline-flex;align-items:center;justify-content:center;width:1.3em;height:1.3em;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;opacity:.6;cursor:pointer}
.gx-ctl-x:focus,.gx-ctl-x:hover{opacity:1;background:var(--gx-accent-soft);outline:none}
.gx-ctl-x .gx-icon{width:.8em;height:.8em}
.gx-ctl-btn{min-height:1.9em!important;padding:.15em .7em!important;font-size:.82em}
.gx-ctl-btn .gx-icon{width:.95em;height:.95em}
.gx-ctl-foot{display:flex;flex-wrap:wrap;gap:.6em;align-items:flex-start}
.gx-ctl-save{display:flex;flex-direction:column;gap:.3em;max-width:22em}
.gx-ctl-touch{display:flex;flex-direction:column;gap:.7em}
.gx-confirm{color:var(--gx-bad)}

/* rotate hint */
.gx-rotate{display:none}
@media (pointer:coarse) and (orientation:portrait){
  .gx-rotate{display:flex;position:absolute;inset:0;z-index:5;pointer-events:auto;flex-direction:column;gap:1em;align-items:center;justify-content:center;text-align:center;
    background:rgba(6,6,10,.92);color:#fff;padding:2em;font-size:16px}
  .gx-rotate .gx-icon{width:4em;height:4em;animation:gx-rotate 2.4s ease-in-out infinite}
  .gx-rotate[hidden]{display:none}
}
@keyframes gx-rotate{0%,20%{transform:rotate(0)}50%,70%{transform:rotate(-90deg)}100%{transform:rotate(0)}}
`;

const guidance = css`
/* ------------------------------------------------------------- guidance */
.gx-card-k{display:inline-flex;align-items:center;gap:.4em;font-size:.72em;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-accent)}
.gx-card-k .gx-icon{width:1.25em;height:1.25em}

/* tracker */
.gx-trbtns{display:flex;flex-direction:column;gap:.45em;flex:none}
.gx-helpbtn{position:relative}
.gx-helpbtn .gx-icon{width:1.35em;height:1.35em}
.gx-helpbtn-key{position:absolute;left:50%;bottom:-.95em;transform:translateX(-50%);font-size:.62em;pointer-events:none}
.gx-quests{max-width:21em;min-width:13em}
.gx-quest-title{gap:.45em}
/* #141: a title wraps (to two lines at PLAIN_LIMITS.questTitle) rather than lose its end; the lines under it move down. */
.gx-quest-title span{min-width:0;overflow-wrap:anywhere;line-height:1.2}
.gx-quest.is-main{padding:.55em .8em .6em}
.gx-quest.is-main .gx-quest-text{font-size:1em}
.gx-quest.is-side{font-size:.88em}
.gx-quest.is-side .gx-quest-text{font-weight:500}
.gx-quest.is-blocked .gx-quest-text{opacity:.78;font-weight:500}
.gx-next{display:flex;flex-direction:column;gap:.12em;margin:.5em -.35em 0;padding:.4em .55em .45em;border-radius:calc(var(--gx-radius) * .8);
  background:var(--gx-accent-soft);border-left:3px solid var(--gx-accent)}
.gx-next-k{display:inline-flex;align-items:center;gap:.35em;font-size:.68em;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-accent)}
.gx-next-text{font-weight:700;line-height:1.25}
.gx-next-why{font-size:.8em;line-height:1.3;color:var(--gx-ink-dim);font-style:italic}

/* interact */
.gx-interact span{white-space:nowrap}

/* cards: briefing and objective changes */
.gx-brief{pointer-events:auto;cursor:pointer;display:flex;flex-direction:column;align-items:center;text-align:center;gap:.45em;
  padding:.9em 1.4em 1em;width:min(32em,84cqw);animation:gx-pop .35s ease both}
.gx-brief-goal{font-size:1.2em;font-weight:700;line-height:1.3;text-wrap:balance}
.gx-brief-first{display:flex;align-items:baseline;gap:.6em;text-align:left;font-size:1em;line-height:1.3;padding:.45em .7em;border-radius:calc(var(--gx-radius) * .8);
  background:var(--gx-accent-soft);border-left:3px solid var(--gx-accent)}
.gx-brief-first b{flex:none;font-size:.72em;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-accent)}
.gx-brief-foot{display:inline-flex;align-items:center;gap:.4em;font-size:.78em;color:var(--gx-ink-dim)}
.gx-objcard{display:flex;flex-direction:column;align-items:center;text-align:center;gap:.25em;padding:.65em 1.4em .75em;max-width:min(32em,84cqw);
  animation:gx-pop .35s ease both}
.gx-objcard-text{font-size:1.2em;font-weight:700;line-height:1.3;text-wrap:balance}
.gx-objcard-quest{font-size:.8em;color:var(--gx-ink-dim);font-weight:600}
.gx-objcard.is-done .gx-card-k{color:var(--gx-good)}
.gx-root[data-theme="parchment"] .gx-objcard.is-done .gx-card-k,.gx-root[data-theme="cozy"] .gx-objcard.is-done .gx-card-k{color:#2f7a3c}

/* tokens */
.gx-toktext .gx-glyph{margin:0 .12em;vertical-align:-.1em}
.gx-tokchip{display:inline-flex;align-items:center;gap:.3em;margin:0 .1em;padding:.05em .45em .05em .1em;border-radius:99px;background:rgba(0,0,0,.28);font-weight:700;font-size:.92em;vertical-align:middle;color:#fff}
.gx-tokchip .gx-tapicon{width:1.35em;height:1.35em}
.gx-tokchip .gx-tapicon .gx-icon{width:.8em;height:.8em}
.gx-tokword{font-weight:700}
.gx-tapq{font-weight:900;font-size:.9em;width:1.45em;height:1.45em;font-family:system-ui,sans-serif}
.gx-panel .gx-tapq,.gx-chip .gx-tapq{background:var(--gx-accent);color:var(--gx-accent-ink);border-color:transparent}

/* waypoint */
.gx-wp{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;transition:opacity .2s ease;z-index:0;--gx-wp:#ffd23f}
.gx-wp[data-mode="none"]{visibility:hidden}
.gx-wp[data-pulse="1"] .gx-wp-pin{animation:gx-wppulse .7s ease-in-out infinite}
.gx-wp[data-pulse="1"] .gx-wp-arrow{animation:gx-wpglow .7s ease-in-out infinite}
@keyframes gx-wppulse{0%,100%{transform:scale(1);filter:none}50%{transform:scale(1.45);filter:drop-shadow(0 0 .5em var(--gx-wp))}}
@keyframes gx-wpglow{0%,100%{filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}50%{filter:drop-shadow(0 0 .7em var(--gx-wp)) brightness(1.5)}}
.gx-wm{--gx-wp:#ff5a4a;font-size:.72em}
.gx-wp-pin,.gx-wp-arrow{position:absolute;display:none}
.gx-wp[data-mode="on"] .gx-wp-pin{display:block}
.gx-wp[data-mode="edge"] .gx-wp-arrow{display:block}
.gx-wp-pin{left:-.95em;top:-2.4em;width:1.9em;height:2.4em;animation:gx-wpbob 1.1s ease-in-out infinite;transform-origin:50% 100%}
.gx-wp-pinsvg{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55))}
.gx-wp-pinsvg path{fill:var(--gx-wp);stroke:#1a1408;stroke-width:1.6;paint-order:stroke}
.gx-wp-pinsvg circle{fill:#fff;stroke:#1a1408;stroke-width:1.2}
.gx-wp-arrow{left:-1.5em;top:-1.5em;width:3em;height:3em;overflow:visible;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.gx-wp-arrow circle{fill:rgba(16,14,22,.82);stroke:var(--gx-wp);stroke-width:2.4}
.gx-wp-arrow path{fill:var(--gx-wp);stroke:#1a1408;stroke-width:1.4;paint-order:stroke}
.gx-wp-arrow .gx-wp-chev{fill:none;stroke:var(--gx-wp);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.gx-wp[data-mode="edge"] .gx-wp-arrow{animation:gx-wppulse 1.6s ease-in-out infinite}
.gx-wp-label{position:absolute;display:flex;align-items:baseline;gap:.45em;white-space:nowrap;padding:.18em .6em .2em;border-radius:99px;
  background:rgba(14,12,20,.82);color:#fff;font-size:.82em;font-weight:700;box-shadow:0 0 0 1.5px rgba(255,210,63,.75),0 2px 6px rgba(0,0,0,.45);
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:0;text-transform:none}
.gx-wp-dist{color:var(--gx-wp);font-variant-numeric:tabular-nums;font-weight:800}
.gx-wp-dist:empty{display:none}
.gx-wp[data-mode="on"] .gx-wp-label{left:50%;bottom:3.3em;transform:translateX(-50%)}
.gx-wp[data-side="right"] .gx-wp-label{right:2.1em;top:50%;transform:translateY(-50%)}
.gx-wp[data-side="left"] .gx-wp-label{left:2.1em;top:50%;transform:translateY(-50%)}
.gx-wp[data-side="top"] .gx-wp-label{top:2.1em;left:50%;transform:translateX(-50%)}
.gx-wp[data-side="bottom"] .gx-wp-label{bottom:2.1em;left:50%;transform:translateX(-50%)}
@keyframes gx-wpbob{0%,100%{transform:translateY(-.35em)}50%{transform:translateY(0)}}
@keyframes gx-wppulse{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}

/* title goal */
.gx-title-goal{display:flex;flex-direction:column;align-items:center;gap:.15em;font-size:1.08em;font-weight:600;line-height:1.35;max-width:36em;
  padding:.45em 1.1em .55em;border-radius:.6em;background:rgba(0,0,0,.38);border:1px solid rgba(255,255,255,.22);animation:gx-rise .8s ease .4s both;text-wrap:balance}
.gx-title-goal-k{font-size:.68em;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:#ffd98a}

/* summary (help panel and pause menu) */
.gx-summary{display:flex;flex-direction:column;gap:.65em;min-width:0}
.gx-summary p{line-height:1.35}
.gx-sum-goal p{font-weight:600;margin-top:.15em}
.gx-sum-next{padding:.45em .65em .5em;border-radius:calc(var(--gx-radius) * .8);background:var(--gx-accent-soft);border-left:3px solid var(--gx-accent)}
.gx-sum-next-text{font-weight:700;font-size:1.05em;margin-top:.1em}
.gx-sum-then{font-size:.9em;margin-top:.3em;color:var(--gx-ink-dim)}
.gx-sum-then b{font-size:.84em;letter-spacing:.12em;text-transform:uppercase;color:var(--gx-accent)}
.gx-sum-quests{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.45em}
.gx-sum-quests li{display:flex;flex-direction:column;gap:.05em;font-size:.92em}
.gx-sum-qt{display:flex;align-items:center;gap:.4em;font-size:.76em;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--gx-ink-dim)}
.gx-sum-quests li.is-main .gx-sum-qt{color:var(--gx-accent)}
.gx-sum-qt b{margin-left:auto;font-variant-numeric:tabular-nums;letter-spacing:0}
.gx-summary.is-compact{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.5em 1.2em;font-size:.92em;padding-bottom:.7em;border-bottom:1px solid rgba(127,127,127,.25)}
.gx-summary.is-compact .gx-sum-goal{grid-column:1/-1}
.gx-help{width:min(46em,96cqw)}
/* Centre lanes sit left of the tracker column so a card or hint never covers the objectives. */
.gx-tc{left:44cqw;width:min(30em,44cqw)}
.gx-center{right:12cqw}
.gx-brief{width:min(30em,60cqw)}
.gx-objcard{max-width:min(30em,60cqw)}
.gx-ui[data-kind="touch"] .gx-center:has(.gx-brief){top:12cqh}
/* The column's right edge stays left of the widest tracker (21em of quests, the buttons, the edge). */
.gx-tc{width:min(30em,44cqw,112cqw - 51em)}
/* A window that is tall or narrow for its text size (a portrait monitor, half a screen, 4:3): the term above
   fell to a few pixels there and the boss bar could not be seen. Such a window gets fixed shares instead: the
   status column to 22cqw, the centre column from 23cqw to 57cqw, the tracker 28cqw and its buttons after it. */
@container (max-aspect-ratio:3/2){
  .gx-tl{max-width:calc(22cqw - var(--gx-el))}
  .gx-tc{left:40cqw;width:min(30em,34cqw)}
  .gx-quests{max-width:min(21em,28cqw);min-width:min(13em,28cqw)}
}
/* #126: the boss bar and its caption head the top-centre column (play/layout.ts, bossSlot); the
   banners start below the tallest column (bar, caption, wave counter, a two-line hint). */
.gx-tc.has-boss .gx-boss{width:100%}
.gx-ui .gx-tc.has-boss~.gx-center{top:calc(var(--gx-et) + 12em)}
/* In a tall or narrow window the narrower column wraps its hint to more lines: the banners start lower. */
@container (max-aspect-ratio:3/2){
  .gx-ui .gx-tc.has-boss~.gx-center{top:calc(var(--gx-et) + 17em)}
}
.gx-ui[data-kind="touch"] .gx-tc.has-boss .gx-hint{margin-top:0}
`;

const touch = css`
/* ---------------------------------------------------------------- touch */
.gx-touch{position:absolute;inset:0;pointer-events:none;font-size:min(1em,calc(100cqw / 35.2),calc(100cqh / 33))}
.gx-tzone{position:absolute;bottom:0;top:22cqh;pointer-events:auto;touch-action:none}
.gx-tzone.is-left{left:0;width:50%}
.gx-tzone.is-right{right:0;width:50%}
.gx-stick{position:absolute;width:8.4em;height:8.4em;margin:-4.2em 0 0 -4.2em;pointer-events:none;transition:opacity .2s ease}
.gx-stick-base{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.06) 0 55%,rgba(255,255,255,.14) 56% 100%);
  border:2px solid rgba(255,255,255,.45);box-shadow:0 0 0 1px rgba(0,0,0,.25),inset 0 0 12px rgba(0,0,0,.2)}
.gx-stick-knob{position:absolute;left:50%;top:50%;width:3.6em;height:3.6em;margin:-1.8em 0 0 -1.8em;border-radius:50%;
  background:radial-gradient(circle at 40% 35%,rgba(255,255,255,.95),rgba(220,225,235,.75));box-shadow:0 3px 10px rgba(0,0,0,.4)}
.gx-stick.is-ghost{opacity:.38}
.gx-stick.is-aim .gx-stick-knob{background:radial-gradient(circle at 40% 35%,#fff,var(--gx-accent))}
.gx-stick.is-aim .gx-stick-base{border-color:var(--gx-accent)}
.gx-tbtn{position:absolute;width:3.9em;height:3.9em;margin:-1.95em -1.95em 0 0;border-radius:50%;pointer-events:auto;touch-action:none;
  display:flex;align-items:center;justify-content:center;color:#fff;
  background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.28),rgba(255,255,255,.1));border:2px solid rgba(255,255,255,.55);
  box-shadow:0 3px 10px rgba(0,0,0,.35),inset 0 0 0 1px rgba(0,0,0,.15);transition:transform .08s ease,background .08s ease;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
.gx-tbtn.is-big{width:5.2em;height:5.2em;margin:-2.6em -2.6em 0 0}
.gx-tbtn .gx-icon{width:45%;height:45%;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.gx-tbtn .gx-img{width:62%;height:62%}
.gx-tbtn.is-down{transform:scale(.92);background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.55),rgba(255,255,255,.25))}
.gx-tbtn.is-primary{border-color:var(--gx-accent);background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--gx-accent) 55%,transparent),color-mix(in srgb,var(--gx-accent) 22%,transparent))}
.gx-tbtn-ring{position:absolute;inset:-4px;border-radius:50%;background:conic-gradient(transparent calc(var(--p,1)*360deg),rgba(0,0,0,.55) 0);
  -webkit-mask:radial-gradient(circle,transparent 62%,#000 63%);mask:radial-gradient(circle,transparent 62%,#000 63%);pointer-events:none}
.gx-tbtn.is-cool{opacity:.7}
.gx-tbtn-label{position:absolute;bottom:-1.35em;font-size:.62em;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#fff;
  text-shadow:0 1px 3px rgba(0,0,0,.9);white-space:nowrap;pointer-events:none}
.gx-tbtn-badge{position:absolute;right:-.2em;top:-.2em;min-width:1.4em;height:1.4em;border-radius:99px;background:var(--gx-accent);color:var(--gx-accent-ink);
  font-size:.7em;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 .3em}
.gx-tbtn.is-context{animation:gx-pop .25s ease both,gx-glow 1.4s ease-out .25s infinite}
.gx-root[data-theme="pixel"] .gx-tbtn,.gx-root[data-theme="pixel"] .gx-stick-base,.gx-root[data-theme="pixel"] .gx-stick-knob{border-radius:22%}
`;

const responsive = css`
/* --------------------------------------------------------------- layout */
.gx-ui[data-kind="touch"] .gx-bc{bottom:auto;top:calc(var(--gx-et) + 3.2em);width:min(30em,48cqw)}
.gx-ui[data-kind="touch"] .gx-bc .gx-interact{display:none}
.gx-ui[data-kind="touch"] .gx-center{top:30cqh}
.gx-ui[data-kind="touch"] .gx-hint{margin-top:3.6em}
@container (max-height:520px){
  .gx-ui{font-size:clamp(11px,2.9cqmin,18px)}
  .gx-title-tag{font-size:1.05em}
  .gx-title-body{gap:.4em;padding-bottom:1cqh}
  .gx-prompt{margin-top:.3em}
  .gx-dlg-portrait{width:5.4em;height:5.4em}
  .gx-dlg-box{padding:.8em 1em .9em;min-height:5em}
  .gx-dlg-text{font-size:1.02em;line-height:1.4}
  .gx-modal{padding:1em 1.1em 1.1em;gap:.6em}
  .gx-modal-title{font-size:1.45em}
  .gx-card{min-height:9.5em;padding:.7em .7em .8em!important}
  .gx-card-icon{width:2.5em;height:2.5em}
  .gx-banner-title{font-size:2em}
  .gx-quest-text{font-size:.88em}
  .gx-quests{max-width:16.5em;min-width:10em}
  .gx-quest.is-side~.gx-quest.is-side,.gx-quest.is-blocked~.gx-quest.is-side{display:none}
  .gx-next-why{font-size:.74em}
  .gx-brief{padding:.6em 1em .7em;gap:.3em}
  .gx-brief-goal,.gx-objcard-text{font-size:1.05em}
  .gx-title-goal{font-size:.95em;padding:.3em .9em .4em}
  .gx-title-syn{display:none}
  .gx-summary{gap:.45em}
  .gx-tc{left:41cqw;width:min(30em,42cqw)}
  .gx-center{right:16cqw}
}
@container (max-aspect-ratio:3/4){
  .gx-ui[data-kind="touch"] .gx-tc:not(.has-boss){top:auto;bottom:calc(var(--gx-eb) + min(47cqw,18em));left:50%;width:92cqw}
  .gx-ui[data-kind="touch"] .gx-tc:not(.has-boss) .gx-hint{margin-top:0}
  .gx-ui[data-kind="touch"] .gx-tl{max-width:34cqw}
  .gx-ui[data-kind="touch"] .gx-tr{max-width:62cqw}
  .gx-ui[data-kind="touch"] .gx-tr .gx-quests{max-width:44cqw}
  .gx-ui[data-kind="touch"] .gx-hp .gx-bar{width:8em}
  .gx-ui[data-kind="touch"] .gx-tc.has-boss{top:38cqh;left:50%;width:80cqw}
  .gx-ui[data-kind="touch"] .gx-center{top:44cqh;left:4cqw;right:4cqw}
  .gx-ui[data-kind="touch"] .gx-center>*{max-width:92cqw}
  .gx-ui[data-kind="touch"] .gx-banner{padding-inline:1em}
  .gx-ui[data-kind="touch"] .gx-banner-title{font-size:1.8em}
}
@container (max-width:640px){
  .gx-cards{grid-template-columns:1fr}
  .gx-card{min-height:0;flex-direction:row!important;text-align:left;justify-content:flex-start!important}
  .gx-card-name,.gx-card-desc{text-align:left}
  .gx-pause-cols{grid-template-columns:1fr}
  .gx-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container (max-width:820px) and (max-height:520px){
  .gx-pause-cols{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:1em}
  .gx-stats{grid-template-columns:repeat(6,minmax(0,1fr));gap:.35em}
  .gx-stat-v{font-size:1.15em}
  .gx-stat-k{font-size:.62em;letter-spacing:.04em}
  .gx-end-text{font-size:1em}
}
@media (prefers-reduced-motion:reduce){
  .gx-root *,.gx-root *::before,.gx-root *::after{animation-duration:1ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:1ms!important}
}
`;

export const HUD_CSS = [themeCss(), core, play, screens, PARTS_CSS, guidance, touch, responsive].join("\n");

const STYLE_ID = "gx-hud-styles";

export function injectStyles(doc: Document | undefined = typeof document === "undefined" ? undefined : document): void {
  if (!doc) return;
  const existing = doc.getElementById(STYLE_ID);
  if (existing) {
    if (existing.textContent !== HUD_CSS) existing.textContent = HUD_CSS;
    return;
  }
  const el = doc.createElement("style");
  el.id = STYLE_ID;
  el.textContent = HUD_CSS;
  doc.head.appendChild(el);
}
