const css = String.raw;
const M = (sel = "") => `& .gx-ui[data-map="made"] ${sel}`;
const P = (place: string, sel: string) => `&[data-place="${place}"] .gx-ui[data-map="made"] ${sel}`;

export const MADE_MAP = css`
${M(".gx-ow-mapwrap")}{padding:0;background:var(--m-paper);animation:none}
${M(".gx-ow-map")}{position:relative;width:100%;height:100%;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) minmax(9em,31cqh);grid-template-areas:"title" "draft" "schedule";color:var(--m-ink);font-family:var(--gk-body);background:var(--m-paper);padding:0;gap:0}
${M(".gm-draft")}{grid-area:draft;position:relative;min-height:0;min-width:0;overflow:hidden;border-block:1px solid var(--m-line)}
${M(".gm-title")}{grid-area:title;display:flex;align-items:center;gap:.8em 1.4em;padding:calc(var(--gx-et)*.6 + .3em) max(var(--gx-er),1em) .5em max(var(--gx-el),1em)}
${M(".gm-title-t")}{display:flex;flex-direction:column;line-height:1.05;margin-right:auto;min-width:0}
${M(".gm-title-t b")}{font-size:calc(var(--m-title)*.62em)}
${M(".gm-title-t span")}{font-size:.86em;color:var(--m-dim)}
${M(".gx-ow-tabs")}{gap:.4em}
${M(".gx-ow-empty")}{padding:.6em .4em;font-size:.95em}
${M(".gm-schedule")}{grid-area:schedule;min-height:0;overflow:auto;padding:.6em max(var(--gx-er),1em) max(var(--gx-eb),.6em) max(var(--gx-el),1em);display:flex;flex-direction:column;gap:.5em}
${M(".gm-leaves")}{display:flex;gap:.4em}
${M(".gm-leaf")}{min-height:2em;padding:.2em .8em}
${M(".gm-leaf.is-on")}{background:var(--m-ink)!important;color:var(--m-paper)!important}
${M(".gm-entries")}{display:grid;grid-template-columns:repeat(auto-fill,minmax(17em,1fr));gap:.3em .9em}
${M(".gm-entry")}{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;gap:.6em;align-items:center;text-align:left;min-height:2.8em;padding:.35em .6em;width:100%;box-sizing:border-box}
${M(".gm-entry .gx-ow-badge")}{width:1.7em;height:1.7em}
${M(".gm-entry b")}{display:block;line-height:1.15;overflow:hidden;text-overflow:ellipsis}
${M(".gm-entry small")}{display:block;font-size:.82em;line-height:1.2;color:var(--m-dim)}
${M(".gm-entry:is(:focus,:hover) small")}{color:inherit}
${M(".gm-entry.is-goal")}{box-shadow:inset .3em 0 0 var(--m-accent)!important}
${M(".gm-entry-d")}{font-weight:700}
${M(".gm-keys")}{display:grid;grid-template-columns:repeat(auto-fill,minmax(14em,1fr));gap:.4em 1em;font-size:.95em}
${M(".gm-scale")}{position:absolute;right:max(var(--gx-er),1em);bottom:1em;display:flex;align-items:center;gap:.5em;background:var(--m-plate);padding:.35em .5em;z-index:1}
${M(".gm-scale .gx-ow-zbtn")}{width:2.4em;min-height:2.4em;padding:0;background:none;border:1px solid var(--m-line);color:var(--m-ink);border-radius:0}
${M(".gm-scale .gx-ow-zbtn:is(:focus,:hover)")}{background:var(--m-ink);color:var(--m-paper)}
${M(".gm-scale-bar")}{display:flex;width:6em;height:.4em;border:1px solid var(--m-ink)}
${M(".gm-scale-bar i")}{flex:1}
${M(".gm-scale-bar i:nth-child(odd)")}{background:var(--m-ink)}
${M(".gm-draft>.md-dress .md-bezel,& .gx-ui[data-map=\"made\"] .gm-draft>.md-dress .md-clip,& .gx-ui[data-map=\"made\"] .gm-draft>.md-dress .md-wave")}{display:none}
${M(".gm-draft>.md-dress .md-crosses i")}{margin:1.4em}
${P("left", ".gx-ow-map")},${P("right", ".gx-ow-map")}{grid-template-columns:minmax(0,1fr) minmax(17em,23em);grid-template-rows:auto minmax(0,1fr);grid-template-areas:"title title" "draft schedule"}
${P("left", ".gx-ow-map")}{grid-template-columns:minmax(17em,23em) minmax(0,1fr);grid-template-areas:"title title" "schedule draft"}
${P("left", ".gm-entries")},${P("right", ".gm-entries")}{grid-template-columns:minmax(0,1fr)}
${P("top", ".gx-ow-map")}{grid-template-rows:minmax(0,1fr) minmax(9em,31cqh) auto;grid-template-areas:"draft" "schedule" "title"}
&[data-motif="instrument"] .gx-ui[data-map="made"] .gm-draft{margin:0 1em;border-radius:1em;border:.5em solid var(--m-sunk);box-shadow:inset 0 0 3em rgba(0,0,0,.6)}
&[data-motif="dossier"] .gx-ui[data-map="made"] .gm-draft{margin:0 1.6em;border:.6em solid #f6f3ec;box-shadow:.1em .4em 1em rgba(0,0,0,.4)}
&[data-motif="glass"] .gx-ui[data-map="made"] .gm-draft{margin:0 1em;border:0;border-radius:1.4em}
&[data-motif="glass"] .gx-ui[data-map="made"] .gm-scale{border-radius:99px;padding:.35em .9em}
&[data-motif="carved"] .gx-ui[data-map="made"] .gm-draft{margin:0 1.2em;border:.5em solid var(--m-sunk)}
&[data-motif="poster"] .gx-ui[data-map="made"] .gm-title{background:var(--m-acc)}
&[data-motif="poster"] .gx-ui[data-map="made"] .gm-title-t,&[data-motif="poster"] .gx-ui[data-map="made"] .gm-title-t span{color:var(--m-paper)}
&[data-motif="stencil"] .gx-ui[data-map="made"] .gm-title{border-bottom:.28em solid var(--m-ink)}
@container (max-width:640px){
  &[data-place] .gx-ui[data-map="made"] .gx-ow-map{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) minmax(9em,36cqh);grid-template-areas:"title" "draft" "schedule"}
  ${M(".gm-title")}{flex-wrap:wrap}
  &[data-place] .gx-ui[data-map="made"] .gm-entries{grid-template-columns:minmax(0,1fr)}
}
@container (max-height:420px){${M(".gm-title-t b")}{font-size:1.2em}}
`;
