const css = String.raw;

const M = (v: string) => `& .gx-ui[data-map="${v}"]`;
const ALL = ["bleed", "scope", "stage", "device", "folded", "grid"];
const each = (rule: (m: string) => string) => ALL.map((v) => rule(M(v))).join("\n");

const shared = css`
${each((m) => `${m} .gx-ow-mapwrap{padding:0;animation:gx-fade .16s ease both}
${m} .gx-ow-map{position:relative;width:100%;height:100%;padding:0!important;gap:0!important;color:var(--gx-ink);font-family:var(--gk-body)}
${m} .gx-ow-tabs{gap:.4em}
${m} .gx-ow-empty{padding:.6em .4em;font-size:.9em}
${m} .gm-how{margin:0;font-size:.74em;line-height:1.3;color:var(--gx-ink-dim);pointer-events:none}`)}
@keyframes gm-sweep{to{transform:rotate(360deg)}}
@keyframes gm-blink{0%,55%{opacity:1}56%,100%{opacity:.25}}
`;

const bleed = css`
${M("bleed")} .gx-ow-mapwrap{background:#0b0d12}
${M("bleed")} .gm-pins{position:absolute;inset:0;pointer-events:none;background:linear-gradient(0deg,rgba(11,13,18,.94) 0,rgba(11,13,18,.7) 13%,rgba(11,13,18,0) 30%),radial-gradient(ellipse at 50% 46%,rgba(11,13,18,0) 48%,rgba(11,13,18,.82) 100%)}
${M("bleed")} .gm-pin{position:absolute;pointer-events:auto;display:block!important;width:2.5em;height:2.5em;min-height:0!important;padding:0!important;margin:-1.25em 0 0 -1.25em;border-radius:50%!important;
  background:none!important;border:1px solid transparent!important;box-shadow:none!important;transform:none!important}
${M("bleed")} .gm-pin:hover{border-color:rgba(255,255,255,.5)!important}
${M("bleed")} .gm-pin.is-at,${M("bleed")} .gm-pin:focus{border-color:#fff!important;box-shadow:0 0 0 1px rgba(0,0,0,.7),0 0 0 .5em rgba(255,255,255,.1)!important}
${M("bleed")} .gm-pin.is-at::after{content:"";position:absolute;left:50%;top:100%;width:1px;height:1.6em;background:linear-gradient(#fff,transparent)}
${M("bleed")} .gm-head{position:absolute;left:max(var(--gx-el),1.4em);top:max(var(--gx-et),1.1em);display:flex;flex-direction:column;gap:.5em;align-items:flex-start}
${M("bleed")} .gx-ow-tabs{gap:1.6em}
${M("bleed")} .gx-ow-tab{min-height:1.9em!important;padding:.2em 0!important;background:none!important;border:0!important;border-bottom:1px solid transparent!important;border-radius:0!important;
  font-weight:300;letter-spacing:.2em;text-transform:uppercase;opacity:.55;color:#f4f6f8!important}
${M("bleed")} .gx-ow-tab .gx-icon{display:none}
${M("bleed")} .gx-ow-tab.is-on,${M("bleed")} .gx-ow-tab:focus,${M("bleed")} .gx-ow-tab:hover{opacity:1;border-bottom-color:var(--gk-accent)!important}
${M("bleed")} .gm-where{font-size:.74em;letter-spacing:.16em;text-transform:uppercase;color:var(--gx-ink-dim)}
${M("bleed")} .gm-x{position:absolute;right:max(var(--gx-er),1.4em);top:max(var(--gx-et),1.1em);min-height:1.9em!important;padding:.2em 0!important;background:none!important;border:0!important;
  border-bottom:1px solid rgba(255,255,255,.3)!important;border-radius:0!important;font-weight:300;letter-spacing:.2em;text-transform:uppercase;color:#f4f6f8!important}
${M("bleed")} .gm-x:focus,${M("bleed")} .gm-x:hover{border-bottom-color:var(--gk-accent)!important}
${M("bleed")} .gm-rail{position:absolute;right:max(var(--gx-er),1.4em);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;border-right:1px solid rgba(255,255,255,.3)}
${M("bleed")} .gm-rail .gx-ow-zbtn{width:2.5em;min-height:2.5em!important;background:none!important;border:0!important;border-radius:0!important;color:#f4f6f8!important;opacity:.7}
${M("bleed")} .gm-rail .gx-ow-zbtn:focus,${M("bleed")} .gm-rail .gx-ow-zbtn:hover{opacity:1;color:var(--gk-accent)!important}
${M("bleed")} .gm-fold{position:absolute;left:max(var(--gx-el),1.4em);bottom:max(var(--gx-eb),1.1em);display:flex;flex-direction:column;gap:.6em;align-items:flex-start;max-width:17em;max-height:62%}
${M("bleed")} .gm-foldbar{display:flex;gap:1.4em}
${M("bleed")} .gm-foldbtn{min-height:1.9em;padding:.2em 0;background:none!important;border:0!important;border-radius:0!important;font-size:.74em;font-weight:400;letter-spacing:.18em;text-transform:uppercase;opacity:.6;color:#f4f6f8!important}
${M("bleed")} .gm-foldbtn[aria-expanded="true"],${M("bleed")} .gm-foldbtn:focus,${M("bleed")} .gm-foldbtn:hover{opacity:1}
${M("bleed")} .gm-foldbtn[aria-expanded="true"]::before{content:"";width:.9em;height:1px;background:var(--gk-accent)}
${M("bleed")} .gm-key{display:flex;flex-direction:column;gap:.34em;font-size:.72em;letter-spacing:.06em;color:var(--gx-ink-dim);overflow:auto;min-height:0}
${M("bleed")} .gm-key .gx-ow-badge{width:1.2em;height:1.2em;box-shadow:none}
${M("bleed")} .gm-jobs{overflow:auto;min-height:0;font-size:.9em}
${M("bleed")} .gm-jobs .gx-cl-todo li{background:rgba(11,13,18,.6);border-radius:0;border-left:1px solid rgba(255,255,255,.3)}
${M("bleed")} .gm-caption{position:absolute;left:50%;bottom:max(var(--gx-eb),1.1em);transform:translateX(-50%);display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.2em 1.4em;
  width:min(40em,52cqw);text-align:center;padding-bottom:1.5em}
${M("bleed")} .gm-cap{display:flex;flex-direction:column;align-items:center;gap:.25em;min-width:0}
${M("bleed")} .gm-cap-k{display:inline-flex;align-items:center;gap:.6em;font-size:.72em;letter-spacing:.18em;text-transform:uppercase;color:var(--gx-ink-dim)}
${M("bleed")} .gm-cap-k .gx-ow-badge{width:1.25em;height:1.25em;box-shadow:none}
${M("bleed")} .gm-cap-t{font-size:1.9em;font-weight:200;letter-spacing:.1em;line-height:1.1;text-transform:uppercase;text-shadow:0 0 1.2em #0b0d12,0 0 .3em #0b0d12;max-width:100%;overflow:hidden;text-overflow:ellipsis}
${M("bleed")} .gm-cap-d{font-family:var(--gk-numf);font-size:.84em;letter-spacing:.14em;color:var(--gx-ink-dim)}
${M("bleed")} .gm-step{width:2.5em;min-height:2.5em;padding:0;background:none!important;border:0!important;color:#f4f6f8!important;opacity:.6}
${M("bleed")} .gm-step:focus,${M("bleed")} .gm-step:hover{opacity:1;color:var(--gk-accent)!important}
${M("bleed")} .gm-step.is-prev .gx-icon{transform:rotate(90deg)}
${M("bleed")} .gm-step.is-next .gx-icon{transform:rotate(-90deg)}
${M("bleed")} .gm-clear{grid-column:1 / -1;justify-self:center;min-height:1.9em;padding:.2em .2em;background:none!important;border:0!important;border-bottom:1px solid rgba(255,255,255,.3)!important;border-radius:0!important;
  font-size:.74em;font-weight:400;letter-spacing:.16em;text-transform:uppercase;color:#f4f6f8!important}
${M("bleed")} .gm-caption .gx-ow-empty{grid-column:1 / -1}
${M("bleed")} .gm-how{position:absolute;left:50%;bottom:max(var(--gx-eb),1.1em);transform:translateX(-50%);width:max-content;max-width:50cqw;letter-spacing:.08em;text-align:center}
@container (max-height:520px){
  ${M("bleed")} .gm-cap-t{font-size:1.45em}
  ${M("bleed")} .gm-fold{max-width:14em}
  ${M("bleed")} .gm-caption{width:min(34em,48cqw);padding-bottom:1.3em}
}
@container (max-width:520px){
  ${M("bleed")} .gx-ow-tabs{gap:1em}
  ${M("bleed")} .gm-where{display:none}
  ${M("bleed")} .gm-caption{width:calc(100cqw - 2.4em);bottom:calc(max(var(--gx-eb),1.1em) + 2.6em);padding-bottom:0}
  ${M("bleed")} .gm-cap-t{font-size:1.4em}
  ${M("bleed")} .gm-how{display:none}
  ${M("bleed")} .gm-fold{bottom:max(var(--gx-eb),.8em);max-height:44%;max-width:none;right:max(var(--gx-er),1.4em)}
  ${M("bleed")} .gm-key{background:rgba(11,13,18,.82);padding:.6em .7em}
  ${M("bleed")} .gm-jobs{background:rgba(11,13,18,.82)}
  ${M("bleed")} .gm-rail{top:34%}
  ${M("bleed")} .gm-pins{background:linear-gradient(0deg,rgba(11,13,18,.96) 0,rgba(11,13,18,.82) 22%,rgba(11,13,18,0) 40%),radial-gradient(ellipse at 50% 40%,rgba(11,13,18,0) 55%,rgba(11,13,18,.7) 100%)}
}
`;

const LINE = "rgba(190,225,232,.22)";

const scope = css`
${M("scope")} .gx-ow-mapwrap{background:#04090c}
${M("scope")} .gx-ow-map{display:grid;grid-template-columns:minmax(18em,25em) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"console dish" "contacts dish" "readout readout";
  padding:var(--gx-et) var(--gx-er) var(--gx-eb) var(--gx-el)!important}
${M("scope")} .gm-console{grid-area:console;display:flex;align-items:center;justify-content:space-between;gap:.5em;padding:.5em .6em;border-right:1px solid ${LINE};border-bottom:1px solid ${LINE}}
${M("scope")} .gx-ow-tab,${M("scope")} .gx-ow-close{min-height:2.1em!important;padding:.2em .7em!important;font-size:.8em;text-transform:uppercase}
${M("scope")} .gx-ow-close{padding:.2em .5em!important}
${M("scope")} .gm-contacts{grid-area:contacts;display:flex;flex-direction:column;min-height:0;border-right:1px solid ${LINE}}
${M("scope")} .gm-table{flex:1;min-height:0;overflow:auto;touch-action:pan-y;overscroll-behavior:contain;padding-bottom:.4em}
${M("scope")} .gm-tr{display:grid!important;grid-template-columns:2em minmax(0,1fr) 4.4em 3.2em;align-items:center!important;gap:.5em!important;width:100%;min-height:2.5em!important;padding:.3em .6em!important;
  background:none!important;border:0!important;border-bottom:1px solid rgba(190,225,232,.12)!important;border-radius:0!important;clip-path:none;text-align:left;font-weight:400;letter-spacing:0;color:#e6f0f2!important}
${M("scope")} .gm-tr>span:nth-child(n+3){text-align:right;font-size:.88em}
${M("scope")} .gm-th{position:sticky;top:0;z-index:1;min-height:1.5em!important;background:#04090c!important;text-transform:uppercase;color:var(--gx-ink-dim)!important;border-bottom:1px solid ${LINE}!important}
${M("scope")} .gm-th>span,${M("scope")} .gm-th>span:nth-child(n+3){font-size:.62em;letter-spacing:.08em;overflow:hidden;white-space:nowrap}
${M("scope")} .gm-no{color:var(--gx-ink-dim);font-size:.84em}
${M("scope")} .gm-name{display:grid!important;grid-template-columns:auto minmax(0,1fr);column-gap:.55em;align-items:center;min-width:0}
${M("scope")} .gm-name .gx-ow-badge{grid-row:1 / 3;width:1.35em;height:1.35em;border-radius:0;box-shadow:none;transform:rotate(45deg) scale(.82)}
${M("scope")} .gm-name .gx-ow-badge svg{transform:rotate(-45deg)}
${M("scope")} .gm-name b{font-weight:600;font-size:.92em;white-space:nowrap;text-transform:uppercase;letter-spacing:.04em}
${M("scope")} .gm-name small{font-size:.7em;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${M("scope")} .gm-tr.is-goal{box-shadow:inset 2px 0 0 var(--gk-accent)}
${M("scope")} .gm-tr.is-at,${M("scope")} button.gm-tr:focus,${M("scope")} button.gm-tr:hover{background:color-mix(in srgb,var(--gk-accent) 20%,transparent)!important;box-shadow:inset 2px 0 0 var(--gk-accent)}
${M("scope")} .gm-clear{color:var(--gk-accent)!important;text-transform:uppercase;font-size:.84em}
${M("scope")} .gm-table .gx-cl-todo-wrap{padding:.6em}
${M("scope")} .gm-table .gx-cl-todo li{border-radius:0;background:rgba(190,225,232,.06)}
${M("scope")} .gm-dish{grid-area:dish;container-type:size;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;padding:.9em;
  background:radial-gradient(circle at center,rgba(190,225,232,.05),transparent 70%)}
${M("scope")} .gm-lens{position:relative;width:min(100cqw,100cqh);aspect-ratio:1;border-radius:50%;overflow:hidden;border:1px solid var(--gk-accent);
  box-shadow:0 0 0 .3em #04090c,0 0 0 calc(.3em + 1px) ${LINE},0 0 2.6em color-mix(in srgb,var(--gk-accent) 24%,transparent)}
${M("scope")} .gm-lens::after{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;
  background:conic-gradient(from 0deg,transparent 0 82%,color-mix(in srgb,var(--gk-accent) 34%,transparent) 100%);animation:gm-sweep 5s linear infinite}
${M("scope")} .gm-n{position:absolute;left:50%;top:.75em;transform:translateX(-50%);font:600 .8em/1 var(--gk-numf);font-style:normal;color:var(--gk-accent);text-shadow:0 0 4px #000;pointer-events:none;z-index:1}
${M("scope")} .gm-readout{grid-area:readout;display:flex;align-items:stretch;border-top:1px solid ${LINE};min-width:0}
${M("scope")} .gm-read{display:flex;flex-direction:column;justify-content:center;gap:.1em;padding:.45em .9em;border-right:1px solid ${LINE};min-width:0;font-size:.92em}
${M("scope")} .gm-read b{font-weight:600;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${M("scope")} .gm-read-target{flex:0 1 auto}
${M("scope")} .gm-read-target .gk-num{font-size:.84em;color:var(--gk-accent)}
${M("scope")} .gm-range{flex-direction:row;align-items:center;gap:.5em;flex:none}
${M("scope")} .gm-range b{min-width:3.4em;text-align:center}
${M("scope")} .gm-range .gx-ow-zbtn{width:2.3em;min-height:2.3em!important;border-radius:0!important;clip-path:none}
${M("scope")} .gm-codes{flex:1 1 0;flex-direction:row;flex-wrap:wrap;justify-content:flex-start;align-content:center;align-items:center;gap:.2em .9em;border-right:0;font-size:.68em;letter-spacing:.06em;text-transform:uppercase;color:var(--gx-ink-dim);
  max-height:4.6em;overflow:auto}
${M("scope")} .gm-codes .gx-ow-badge{width:1.2em;height:1.2em;border-radius:0;box-shadow:none}
@container (max-height:520px){
  ${M("scope")} .gx-ow-map{grid-template-columns:minmax(15em,19em) minmax(0,1fr)}
  ${M("scope")} .gm-tr{min-height:2.3em!important;grid-template-columns:1.6em minmax(0,1fr) 3.9em 2.7em}
  ${M("scope")} .gm-name small{display:none}
  ${M("scope")} .gm-codes{flex-wrap:nowrap;white-space:nowrap}
  ${M("scope")} .gm-read{padding:.3em .7em}
}
@container (max-width:520px){
  ${M("scope")} .gx-ow-map{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,38cqh) minmax(0,1fr) auto;grid-template-areas:"console" "dish" "contacts" "readout"}
  ${M("scope")} .gm-console,${M("scope")} .gm-contacts{border-right:0}
  ${M("scope")} .gm-contacts{border-top:1px solid ${LINE}}
  ${M("scope")} .gm-readout{flex-wrap:wrap}
  ${M("scope")} .gm-read{flex:1 1 40%}
  ${M("scope")} .gm-codes{display:none}
}
`;

const stage = css`
${M("stage")} .gx-ow-mapwrap{background:repeating-linear-gradient(-58deg,#0e0e13 0 2.6em,#15151c 2.6em 5.2em)}
${M("stage")} .gx-ow-map{display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:.7em!important;width:min(88em,100%);padding:max(var(--gx-et),.8em) max(var(--gx-er),1em) max(var(--gx-eb),.6em) max(var(--gx-el),1em)!important}
${M("stage")} .gm-marquee{display:flex;align-items:center;gap:.9em;min-width:0}
${M("stage")} .gm-word{margin:0;font-size:3.1em;line-height:.86;font-style:italic;text-transform:uppercase;color:var(--gk-accent);text-shadow:.07em .07em 0 #0b0b0e;transform:skewX(-6deg)}
${M("stage")} .gm-district{flex:0 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:1.15em;font-style:italic;text-transform:uppercase;background:#fff;color:#111;
  padding:.12em .7em;transform:skewX(-10deg);box-shadow:.2em .2em 0 #0b0b0e}
${M("stage")} .gx-ow-tabs{margin-left:auto}
${M("stage")} .gx-ow-tab,${M("stage")} .gm-keybtn,${M("stage")} .gx-ow-close{min-height:2.3em!important;padding:.25em .8em!important;font-size:.9em}
${M("stage")} .gm-keybtn[aria-expanded="true"]{background:var(--gx-btn-on-bg)!important;color:var(--gx-btn-on-ink)!important}
${M("stage")} .gm-screen{position:relative;min-height:0;border:.3em solid #0b0b0e;border-radius:.6em;outline:.2em solid var(--gk-accent);outline-offset:0;overflow:hidden;background:#16161c;box-shadow:.5em .5em 0 rgba(0,0,0,.6)}
${M("stage")} .gm-pad{position:absolute;right:.6em;top:.6em;display:flex;flex-direction:column;gap:.4em}
${M("stage")} .gm-pad .gx-ow-zbtn{border-radius:.35em!important}
${M("stage")} .gm-keycard{position:absolute;left:.6em;top:.6em;display:flex;flex-direction:column;gap:.3em;max-height:calc(100% - 1.2em);overflow:auto;padding:.6em .8em;background:#17171d;border:.18em solid #0b0b0e;
  border-radius:.35em;box-shadow:.25em .25em 0 rgba(0,0,0,.55);font-size:.78em;font-weight:700;transform:rotate(-1deg)}
${M("stage")} .gm-how{position:absolute;left:.8em;bottom:.6em;right:4em;color:#fff;font-weight:700;font-style:italic;text-shadow:0 1px 0 #000,0 0 .4em #000}
${M("stage")} .gm-ribbon{display:flex;flex-direction:row;align-items:stretch;gap:.7em;overflow-x:auto;overflow-y:hidden;margin:0;padding:1.1em .5em .6em .2em;touch-action:pan-x;scroll-snap-type:x proximity;flex:none}
${M("stage")} .gm-card{flex:none;display:grid!important;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;align-items:center!important;gap:.1em .55em!important;width:13em;min-height:4.6em!important;
  padding:.5em .7em!important;text-align:left;scroll-snap-align:start;transform:skewX(-4deg)}
${M("stage")} .gm-card .gx-ow-badge{grid-row:1 / 3}
${M("stage")} .gm-card b{font-family:var(--gk-display);font-style:italic;font-size:1.02em;line-height:1.1;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${M("stage")} .gm-card small{grid-column:2;font-size:.72em;line-height:1.15;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-style:normal;font-weight:500}
${M("stage")} .gm-far{position:absolute;right:.5em;top:-.75em;font-size:.78em;font-style:normal;font-weight:800;background:#0b0b0e;color:#fff;padding:.1em .5em;border-radius:.3em}
${M("stage")} .gm-far:empty{display:none}
${M("stage")} .gm-card.is-goal{box-shadow:.22em .22em 0 rgba(0,0,0,.55),inset 0 -.25em 0 var(--gk-accent)}
${M("stage")} button.gm-card:focus,${M("stage")} button.gm-card:hover{transform:translateY(-.35em) skewX(-4deg)}
${M("stage")} .gm-jobs{display:block!important;width:auto;min-height:0!important;padding:0!important;transform:none}
${M("stage")} .gm-jobs .gx-cl-todo-wrap{display:flex;align-items:stretch;gap:.6em;height:100%}
${M("stage")} .gm-jobs .gx-cl-todo-h{writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;margin:0}
${M("stage")} .gm-jobs .gx-cl-todo{flex-direction:row;gap:.6em}
${M("stage")} .gm-jobs .gx-cl-todo li{width:15em;border-radius:.35em;background:#24242c;border:.18em solid #0b0b0e;align-content:center}
${M("stage")} .gm-jobs .gx-cl-tx{display:none}
@container (max-height:520px){
  ${M("stage")} .gx-ow-map{gap:.45em!important;padding-top:max(var(--gx-et),.5em)!important;padding-bottom:max(var(--gx-eb),.3em)!important}
  ${M("stage")} .gm-word{font-size:2em}
  ${M("stage")} .gm-card{min-height:3.5em!important;width:11.5em}
  ${M("stage")} .gm-ribbon{padding-top:1em}
}
@container (max-width:520px){
  ${M("stage")} .gm-marquee{flex-wrap:wrap;gap:.5em .6em}
  ${M("stage")} .gm-word{font-size:2em}
  ${M("stage")} .gm-district{font-size:.95em;max-width:60cqw}
  ${M("stage")} .gx-ow-tabs{margin-left:0}
  ${M("stage")} .gm-marquee .gx-ow-tabs{order:3}
  ${M("stage")} .gm-keybtn{order:4}
  ${M("stage")} .gm-marquee .gx-ow-close{margin-left:auto;order:2}
  ${M("stage")} .gm-how{display:none}
}
`;

const device = css`
${M("device")} .gx-ow-mapwrap{justify-content:flex-end;padding:max(var(--gx-et),1.2em) max(var(--gx-er),9cqw) max(var(--gx-eb),1.2em) max(var(--gx-el),1em);
  background:linear-gradient(270deg,rgba(6,8,12,.72),rgba(6,8,12,.2));-webkit-backdrop-filter:blur(8px) grayscale(.5);backdrop-filter:blur(8px) grayscale(.5)}
${M("device")} .gx-ow-map{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;grid-template-areas:"status" "glass" "sheet" "dock";
  width:auto;height:min(100%,46em);aspect-ratio:9 / 15.5;border-radius:2.2em;border:1px solid rgba(255,255,255,.34);background:#0a0e14;overflow:hidden!important;
  box-shadow:0 0 0 .5em rgba(0,0,0,.5),0 0 0 calc(.5em + 1px) rgba(255,255,255,.14),0 1.6em 4em rgba(0,0,0,.6);transform:rotate(1.2deg);animation:gk-up .2s ease both}
${M("device")} .gm-status{grid-area:status;display:flex;align-items:center;gap:.7em;padding:.75em 1em .5em 1.4em;font-size:.8em;font-weight:600;min-width:0}
${M("device")} .gm-status-where{flex:1;min-width:0;display:inline-flex;align-items:center;gap:.35em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--gx-ink-dim)}
${M("device")} .gx-ow-map .gx-ow-close{width:2.4em;min-height:2.4em!important;padding:0!important;border-radius:50%!important;font-size:1em}
${M("device")} .gx-ow-map .gx-ow-close .gx-glyph:not(:last-child){display:none}
${M("device")} .gm-glass{grid-area:glass;position:relative;min-height:0;min-width:0}
${M("device")} .gm-zoom{position:absolute;right:.7em;top:.7em;display:flex;flex-direction:column;border-radius:.8em;overflow:hidden;background:rgba(10,14,20,.78);border:1px solid rgba(255,255,255,.2);
  -webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
${M("device")} .gm-zoom .gx-ow-zbtn{width:2.5em;min-height:2.5em!important;border:0!important;border-radius:0!important;background:none!important}
${M("device")} .gm-zoom .gx-ow-zbtn+.gx-ow-zbtn{border-top:1px solid rgba(255,255,255,.16)!important}
${M("device")} .gm-zoom .gx-ow-zbtn:focus,${M("device")} .gm-zoom .gx-ow-zbtn:hover{background:rgba(255,255,255,.92)!important}
${M("device")} .gm-sheet{grid-area:sheet;position:relative;z-index:1;margin-top:-1.1em;padding:1.3em 1em .8em;border-radius:1.3em 1.3em 0 0;background:rgba(18,24,32,.96);border-top:1px solid rgba(255,255,255,.16);
  display:flex;flex-direction:column;gap:.7em;min-height:0;max-height:21em;overflow:auto;touch-action:pan-y;overscroll-behavior:contain}
${M("device")} .gm-sheet::before{content:"";position:absolute;left:50%;top:.5em;width:2.6em;height:.28em;margin-left:-1.3em;border-radius:99px;background:rgba(255,255,255,.3)}
${M("device")} .gm-segs{display:flex;gap:.2em;padding:.2em;border-radius:.8em;background:rgba(255,255,255,.07);flex:none}
${M("device")} .gm-seg{flex:1 1 0;min-height:2.1em;padding:.2em .5em;border:0!important;border-radius:.65em!important;background:none!important;font-size:.8em;letter-spacing:.04em;white-space:nowrap}
${M("device")} .gm-seg.is-on{background:rgba(255,255,255,.16)!important}
${M("device")} .gm-seg:focus,${M("device")} .gm-seg:hover{background:rgba(255,255,255,.92)!important}
${M("device")} .gm-place{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.6em .5em}
${M("device")} .gm-place-body{display:flex;flex-direction:column;gap:.15em;min-width:0;text-align:center;align-items:center}
${M("device")} .gm-place-k{display:inline-flex;align-items:center;gap:.45em;font-size:.74em;color:var(--gx-ink-dim);max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${M("device")} .gm-place-k .gx-ow-badge{width:1.3em;height:1.3em}
${M("device")} .gm-place-t{font-size:1.2em;font-weight:600;line-height:1.15;max-width:100%;overflow:hidden;text-overflow:ellipsis}
${M("device")} .gm-place-d{font-size:.78em;color:var(--gx-ink-dim)}
${M("device")} .gm-step{width:2.5em;min-height:2.5em;padding:0;border-radius:50%!important}
${M("device")} .gm-step.is-prev .gx-icon{transform:rotate(90deg)}
${M("device")} .gm-step.is-next .gx-icon{transform:rotate(-90deg)}
${M("device")} .gm-go{grid-column:1 / -1;justify-content:center!important;align-items:center!important;min-height:2.7em!important;border-radius:99px!important;background:var(--gk-accent)!important;color:var(--gx-accent-ink)!important;
  border-color:transparent!important;font-weight:700!important;box-shadow:none}
${M("device")} .gm-go:focus,${M("device")} .gm-go:hover{box-shadow:0 0 0 3px rgba(255,255,255,.85),0 0 1.2em rgba(255,255,255,.25)}
${M("device")} .gm-clear{grid-column:1 / -1;min-height:2.2em;border:0!important;background:none!important;font-size:.84em;text-decoration:underline;text-underline-offset:.25em}
${M("device")} .gm-clear:focus,${M("device")} .gm-clear:hover{background:rgba(255,255,255,.92)!important}
${M("device")} .gm-key{display:grid;grid-template-columns:1fr 1fr;gap:.4em .8em;font-size:.76em;color:var(--gx-ink-dim)}
${M("device")} .gm-sheet .gx-cl-todo li{background:rgba(255,255,255,.07);border-radius:.8em}
${M("device")} .gm-dock{grid-area:dock;padding:.45em .9em max(.7em,var(--gx-eb));background:rgba(18,24,32,.96);border-top:1px solid rgba(255,255,255,.1)}
${M("device")} .gm-dock .gx-ow-tabs{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:.3em}
${M("device")} .gm-dock .gx-ow-tab{flex-direction:column;gap:.15em!important;min-height:3em!important;padding:.3em .2em!important;border:0!important;background:none!important;border-radius:.8em!important;font-size:.7em;letter-spacing:.04em;opacity:.6}
${M("device")} .gm-dock .gx-ow-tab .gx-icon{width:1.7em;height:1.7em}
${M("device")} .gm-dock .gx-ow-tab.is-on{opacity:1;color:var(--gk-accent)!important}
${M("device")} .gm-dock .gx-ow-tab:focus,${M("device")} .gm-dock .gx-ow-tab:hover{opacity:1;background:rgba(255,255,255,.92)!important;color:#0b1116!important}
@container (max-height:520px){
  ${M("device")} .gx-ow-mapwrap{padding:max(var(--gx-et),.5em) max(var(--gx-er),.6em) max(var(--gx-eb),.5em) max(var(--gx-el),.6em)}
  ${M("device")} .gx-ow-map{width:100%;height:100%;aspect-ratio:auto;transform:none;border-radius:1.5em;grid-template-columns:minmax(0,1fr) minmax(16em,40%);grid-template-rows:auto minmax(0,1fr) auto;
    grid-template-areas:"status status" "glass sheet" "glass dock"}
  ${M("device")} .gm-status{padding:.45em .8em .35em 1.2em}
  ${M("device")} .gm-sheet{margin:0;border-radius:0;border-top:0;border-left:1px solid rgba(255,255,255,.16);max-height:none;padding:.7em .8em .5em;gap:.5em}
  ${M("device")} .gm-sheet::before{display:none}
  ${M("device")} .gm-dock{border-left:1px solid rgba(255,255,255,.16);padding:.3em .6em max(.4em,var(--gx-eb))}
  ${M("device")} .gm-dock .gx-ow-tab{flex-direction:row;min-height:2.3em!important;gap:.4em!important}
  ${M("device")} .gm-dock .gx-ow-tab .gx-icon{width:1.2em;height:1.2em}
  ${M("device")} .gm-key{grid-template-columns:1fr}
}
@container (max-width:520px){
  ${M("device")} .gx-ow-mapwrap{padding:0}
  ${M("device")} .gx-ow-map{width:100%;height:100%;aspect-ratio:auto;transform:none;border-radius:0;border:0;box-shadow:none}
  ${M("device")} .gm-status{padding-top:max(.75em,var(--gx-et))}
  ${M("device")} .gm-sheet{max-height:46cqh}
}
`;

const INK = "#4a341c";
const FOLDS = `linear-gradient(90deg,transparent calc(33.3% - 1px),rgba(74,52,28,.22) 33.3%,rgba(255,250,235,.3) calc(33.3% + 1px),transparent calc(33.3% + 2px)),
  linear-gradient(90deg,transparent calc(66.6% - 1px),rgba(74,52,28,.22) 66.6%,rgba(255,250,235,.3) calc(66.6% + 1px),transparent calc(66.6% + 2px)),
  linear-gradient(0deg,transparent calc(50% - 1px),rgba(74,52,28,.22) 50%,rgba(255,250,235,.3) calc(50% + 1px),transparent calc(50% + 2px))`;

const folded = css`
${M("folded")} .gx-ow-mapwrap{background:radial-gradient(ellipse at 50% 40%,#5a4023,#33230f)}
${M("folded")} .gx-ow-map{display:grid;grid-template-columns:minmax(11em,15.5em) minmax(0,1fr) minmax(9em,12.5em);grid-template-rows:auto minmax(0,1fr);grid-template-areas:"left marks right" "left paper right";
  gap:.2em 1.1em!important;width:min(90em,100%);padding:max(var(--gx-et),.7em) max(var(--gx-er),1em) max(var(--gx-eb),.9em) max(var(--gx-el),1em)!important;color:${INK}}
${M("folded")} .gm-bookmarks{grid-area:marks;display:flex;align-items:flex-end;gap:.5em;padding:0 1.2em;min-width:0;position:relative;z-index:1;margin-bottom:-.3em}
${M("folded")} .gx-ow-tab,${M("folded")} .gm-keymark{min-height:2.2em!important;padding:.3em .8em .5em!important;border-radius:.4em .4em 0 0!important;border-bottom:0!important;font-size:1em;transform:none!important;box-shadow:none!important}
${M("folded")} .gx-ow-tab.is-on{background:#d9c69c!important;color:${INK}!important;min-height:2.6em!important}
${M("folded")} .gm-keymark[aria-expanded="true"]{background:#ffe9a8!important}
${M("folded")} .gx-ow-close{margin-left:auto;min-height:2.3em!important;padding:.2em .9em!important;border-radius:99px!important;background:#b5432e!important;color:#fff8e8!important;border-color:#7d2a1b!important;margin-bottom:.5em;transform:rotate(2deg)}
${M("folded")} .gm-paper{grid-area:paper;position:relative;min-height:0;min-width:0;overflow:hidden;background:#d9c69c;border:.12em solid ${INK};border-radius:3px;transform:rotate(-.4deg);
  box-shadow:.4em .55em 0 rgba(40,26,10,.4)}
${M("folded")} .gm-paper::after{content:"";position:absolute;inset:0;pointer-events:none;background:${FOLDS};box-shadow:inset 0 0 3.5em rgba(74,52,28,.4)}
${M("folded")} .gm-cartouche{position:absolute;left:.8em;top:.8em;z-index:1;display:flex;flex-direction:column;gap:.1em;max-width:46%;padding:.4em .9em .45em;background:#f7edd3;border:.1em solid ${INK};
  outline:.1em solid ${INK};outline-offset:.18em;border-radius:2px;transform:rotate(-1.2deg);pointer-events:none}
${M("folded")} .gm-cartouche b{font-size:1.25em;line-height:1.1}
${M("folded")} .gm-cartouche span{font-size:.8em;line-height:1.2;opacity:.85}
${M("folded")} .gm-legendbox{position:absolute;left:.8em;bottom:.8em;z-index:1;display:flex;flex-direction:column;gap:.22em;max-height:56%;overflow:auto;padding:.5em .7em;background:rgba(247,237,211,.94);
  border:.1em dashed ${INK};border-radius:2px;font-size:.72em;line-height:1.1}
${M("folded")} .gm-legendbox .gx-ow-badge{width:1.2em;height:1.2em;box-shadow:0 0 0 1px ${INK}}
${M("folded")} .gm-rose{position:absolute;right:.8em;bottom:.8em;z-index:1;display:flex;flex-direction:column;align-items:center;gap:.3em}
${M("folded")} .gm-rose>i{display:flex;align-items:flex-start;justify-content:center;width:2.6em;height:2.6em;border-radius:50%;border:.1em solid ${INK};background:
  conic-gradient(from 45deg,rgba(74,52,28,.2) 0 25%,transparent 0 50%,rgba(74,52,28,.2) 0 75%,transparent 0),#f7edd3;font:700 .9em/1.3 var(--gk-display);font-style:normal;color:#b5432e}
${M("folded")} .gm-rosezoom{display:flex;flex-direction:column;gap:.25em}
${M("folded")} .gm-rosezoom .gx-ow-zbtn{width:2.2em;min-height:2.2em!important;transform:none!important}
${M("folded")} .gm-how{position:absolute;right:.8em;top:.8em;z-index:1;max-width:44%;padding:.25em .6em;text-align:right;font-style:italic;color:${INK};background:rgba(247,237,211,.82);border-radius:2px}
${M("folded")} .gm-margin{display:flex;flex-direction:column;gap:.8em;min-height:0;overflow:auto;padding:.7em .5em .6em;margin:0;touch-action:pan-y;overscroll-behavior:contain;scrollbar-width:none}
${M("folded")} .gm-margin.is-left{grid-area:left}
${M("folded")} .gm-margin.is-right{grid-area:right}
${M("folded")} .gm-note{position:relative;flex:none;width:100%;min-height:2.8em!important;padding:.6em .6em .45em!important;background:#fffaf0!important;color:${INK}!important;border:.08em solid ${INK}!important;
  border-radius:2px!important;box-shadow:.16em .22em 0 rgba(40,26,10,.35);transform:rotate(-1.3deg);font-size:1em}
${M("folded")} .gm-note:nth-child(even){transform:rotate(1.1deg)}
${M("folded")} .gm-note::before{content:"";position:absolute;left:50%;top:-.4em;width:.75em;height:.75em;margin-left:-.37em;border-radius:50%;background:radial-gradient(circle at 35% 30%,#e98572,#b5432e 60%);box-shadow:.06em .12em 0 rgba(40,26,10,.5)}
${M("folded")} .gm-note b{font-weight:400;font-size:1.05em;white-space:normal}
${M("folded")} .gm-note small{font-size:.8em;opacity:.8}
${M("folded")} .gm-note.is-goal{background:#ffe9a8!important;box-shadow:.16em .22em 0 rgba(40,26,10,.35)}
${M("folded")} .gm-note.is-tag{min-height:2.3em!important;padding:.45em .5em .35em!important;background:#f1e3c2!important}
${M("folded")} .gm-note.is-tag b{font-size:.95em}
${M("folded")} .gm-note.is-tag small{font-size:.72em}
${M("folded")} .gm-note.is-at,${M("folded")} .gm-note:focus,${M("folded")} .gm-note:hover{background:#b5432e!important;color:#fff8e8!important;transform:rotate(0) scale(1.03)}
${M("folded")} .gm-margin .gx-cl-todo li{background:rgba(247,237,211,.9);border-radius:2px;border:.08em dashed ${INK}}
${M("folded")} .gm-margin .gx-cl-todo-h{color:#f7edd3}
${M("folded")} .gm-margin .gx-ow-empty{color:#f7edd3}
${M("folded")} .gm-threads{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
${M("folded")} .gm-threads line{stroke:#b5432e;stroke-width:1.2;stroke-dasharray:4 4;opacity:.3}
${M("folded")} .gm-threads circle{fill:#b5432e;opacity:.45}
${M("folded")} .gm-threads .is-at{opacity:1;stroke-width:2.4;stroke-dasharray:none}
@container (max-height:520px){
  ${M("folded")} .gx-ow-map{grid-template-columns:minmax(10em,12.5em) minmax(0,1fr) minmax(8em,9.5em);gap:.1em .7em!important;padding-top:max(var(--gx-et),.4em)!important;padding-bottom:max(var(--gx-eb),.5em)!important}
  ${M("folded")} .gm-note small{display:none}
  ${M("folded")} .gm-note.is-goal small{display:block}
  ${M("folded")} .gm-margin{gap:.6em;padding-top:.55em}
  ${M("folded")} .gm-cartouche span{display:none}
  ${M("folded")} .gm-how{display:none}
  ${M("folded")} .gx-ow-tab .gx-icon,${M("folded")} .gx-ow-close-t{display:none}
  ${M("folded")} .gx-ow-close{padding:.2em .5em!important}
  ${M("folded")} .gm-bookmarks{padding:0 .4em;gap:.3em}
  ${M("folded")} .gm-rose,${M("folded")} .gm-rosezoom{flex-direction:row}
  ${M("folded")} .gm-rose>i{width:2.2em;height:2.2em}
}
@container (max-width:520px){
  ${M("folded")} .gx-ow-map{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1.15fr) minmax(0,1fr);grid-template-areas:"marks marks" "paper paper" "left right";gap:.2em .5em!important}
  ${M("folded")} .gm-bookmarks{padding:0 .3em;gap:.3em}
  ${M("folded")} .gx-ow-tab .gx-icon{display:none}
  ${M("folded")} .gm-how{display:none}
  ${M("folded")} .gm-cartouche{max-width:62%}
  ${M("folded")} .gm-margin{padding-top:.8em}
  ${M("folded")} .gm-rose,${M("folded")} .gm-rosezoom{flex-direction:row}
  ${M("folded")} .gm-rose>i{width:2.2em;height:2.2em}
}
`;

const FRAME = "background:#10142a;border:3px solid #fff;box-shadow:0 0 0 3px #000;border-radius:0";

const grid = css`
${M("grid")} .gx-ow-mapwrap{background:rgba(0,0,10,.66);padding:max(var(--gx-et),.8em) max(var(--gx-er),.8em) max(var(--gx-eb),.8em) max(var(--gx-el),.8em)}
${M("grid")} .gx-ow-map{display:grid;grid-template-rows:auto minmax(0,1fr) auto;width:min(78em,100%);height:min(48em,100%);${FRAME};overflow:hidden!important}
${M("grid")} .gm-titlebar{display:flex;align-items:center;gap:.9em;padding:.25em .4em .25em .7em;background:#fff;color:#10142a;min-width:0}
${M("grid")} .gm-titlebar>b{font-size:1.05em;font-weight:400;text-transform:uppercase}
${M("grid")} .gx-ow-tabs{flex:1;min-width:0;gap:.2em}
${M("grid")} .gx-ow-tab,${M("grid")} .gx-ow-close{min-height:2em!important;padding:.15em .6em!important;border:0!important;background:none!important;color:#10142a!important;box-shadow:none!important;font-size:.95em}
${M("grid")} .gx-ow-tab .gx-icon{display:none}
${M("grid")} .gx-ow-tab.is-on{background:#10142a!important;color:#fff!important}
${M("grid")} .gx-ow-tab:focus,${M("grid")} .gx-ow-tab:hover,${M("grid")} .gx-ow-close:focus,${M("grid")} .gx-ow-close:hover{background:var(--gk-accent)!important;color:#000!important}
${M("grid")} .gx-ow-close{border:3px solid #10142a!important}
${M("grid")} .gx-ow-close .gx-tapicon{background:none;border-color:currentColor;color:inherit}
${M("grid")} .gm-field{position:relative;min-height:0;overflow:hidden;border-block:3px solid #fff;background:#10142a}
${M("grid")} .gx-ow-mapcanvas{image-rendering:pixelated;cursor:cell}
${M("grid")} .gm-cursor{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;pointer-events:none;animation:gm-blink .8s steps(1) infinite;
  background:
    linear-gradient(#fff,#fff) left top/8px 3px no-repeat,linear-gradient(#fff,#fff) left top/3px 8px no-repeat,
    linear-gradient(#fff,#fff) right top/8px 3px no-repeat,linear-gradient(#fff,#fff) right top/3px 8px no-repeat,
    linear-gradient(#fff,#fff) left bottom/8px 3px no-repeat,linear-gradient(#fff,#fff) left bottom/3px 8px no-repeat,
    linear-gradient(#fff,#fff) right bottom/8px 3px no-repeat,linear-gradient(#fff,#fff) right bottom/3px 8px no-repeat;
  filter:drop-shadow(2px 2px 0 #000)}
${M("grid")} .gm-cmd{position:absolute;right:.8em;top:.8em;display:flex;flex-direction:column;min-width:12.5em;max-width:min(22em,calc(100% - 1.6em));max-height:calc(100% - 1.6em);overflow:auto;padding:.4em;${FRAME};
  touch-action:pan-y;overscroll-behavior:contain}
${M("grid")} .gm-cmd .gx-ow-list{margin:0;padding:0;gap:0;overflow:visible}
${M("grid")} .gm-row{position:relative;display:flex!important;flex-direction:row!important;justify-content:flex-start!important;align-items:center!important;gap:.5em!important;width:100%;min-height:2.1em!important;
  padding:.2em .5em .2em 1.6em!important;border:0!important;background:none!important;color:#fff!important;box-shadow:none!important;text-align:left;flex:none}
${M("grid")} .gm-row>span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${M("grid")} .gm-row>i{font-style:normal;color:#a9b3d6}
${M("grid")} .gm-row .gx-ow-badge{width:1.2em;height:1.2em;border-radius:0;box-shadow:0 0 0 2px #000}
${M("grid")} .gm-row:focus::before,${M("grid")} .gm-row:hover::before{content:"";position:absolute;left:.45em;top:50%;margin-top:-.4em;border-left:.6em solid var(--gk-accent);border-block:.4em solid transparent}
${M("grid")} .gm-row.is-goal>span{color:var(--gk-accent)}
${M("grid")} .gm-cmd .gm-key{display:flex;flex-direction:column;gap:.3em;padding:.3em .5em .5em;font-size:.9em;color:#fff}
${M("grid")} .gm-cmd .gm-key .gx-ow-badge{width:1.2em;height:1.2em;border-radius:0;box-shadow:0 0 0 2px #000}
${M("grid")} .gm-cmd .gx-cl-todo-wrap{padding:.3em .4em}
${M("grid")} .gm-cmd .gx-cl-todo li{border-radius:0;background:none;border:2px solid #a9b3d6}
${M("grid")} .gm-statusline{display:flex;align-items:center;gap:.3em 1.4em;min-height:2.3em;padding:.3em .7em;min-width:0}
${M("grid")} .gm-st-cur{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${M("grid")} .gm-st-cur::before{content:"";display:inline-block;margin-right:.5em;border-left:.55em solid var(--gk-accent);border-block:.35em solid transparent}
${M("grid")} .gm-st-goal{flex:0 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--gk-accent)}
${M("grid")} .gm-st-how{flex:none;color:#a9b3d6;font-size:.86em}
@container (max-height:520px){
  ${M("grid")} .gx-ow-mapwrap{padding:max(var(--gx-et),.5em) max(var(--gx-er),.5em) max(var(--gx-eb),.5em) max(var(--gx-el),.5em)}
  ${M("grid")} .gm-st-how{display:none}
  ${M("grid")} .gm-row{min-height:1.9em!important}
}
@container (max-width:520px){
  ${M("grid")} .gm-statusline{flex-direction:column;align-items:flex-start}
  ${M("grid")} .gm-st-cur,${M("grid")} .gm-st-goal{max-width:100%}
  ${M("grid")} .gm-st-how{display:none}
  ${M("grid")} .gm-titlebar>b{display:none}
}
`;

export const MAPS_CSS = shared + bleed + scope + stage + device + folded + grid;
