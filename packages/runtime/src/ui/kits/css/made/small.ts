const css = String.raw;

export const MADE_SMALL = css`
@container (max-width:640px){
  &[data-motif="stencil"] .gx-card-icon{width:3.4em;height:3.4em;align-self:center}
  &[data-motif="stencil"] .gx-card-icon .gx-icon{width:2em;height:2em}
  &[data-motif="poster"] .gx-card{min-height:0}
  &:is([data-motif="ledger"],[data-motif="blueprint"]) .gx-card+.gx-card{border-left:0!important;border-top:1px solid var(--m-line)!important}
}
@container (max-aspect-ratio:1/1){
  & .gx-ui[data-kind="touch"] .gk-bc>.gk-health:not(:only-child){flex:0 1 auto!important;margin-top:0!important}
  & .gx-ui[data-kind="touch"] .gk-top .gx-pw-word{display:none}
  & .gx-ui[data-kind="touch"] .gk-boss{width:min(24em,80cqw);box-sizing:border-box}
  & .gx-dead :is(p,h1,h2,.gx-dead-sub,.gx-dead-text){max-width:72cqw}
  &[data-motif="instrument"] .gx-dead :is(p,.gx-dead-sub){max-width:54cqw}
  & .gx-ui[data-kind="touch"] .gk-top .gx-pw-name{overflow-wrap:normal}
  & .gx-ui[data-kind="touch"] .gk-top>.gk-el{padding-inline:.5em!important}
  & .mt-console,& .mt-folder,& .mt-hoarding{grid-template-columns:minmax(0,1fr)!important}
  & .mt-port{width:min(58cqw,38cqh)!important}
  & .mt-console{align-content:center}
  & .mt-photo{max-height:30cqh!important;justify-self:center}
  & .mt-hoarding .gx-title-name{grid-row:auto!important}
  & .mt-book{width:100%!important;top:auto!important;padding-block:1.6em!important}
  &[data-motif="ledger"] .gx-title>.gx-title-art{clip-path:none!important}
  & .mt-hang{max-width:74cqw!important}
  &[data-motif="thread"] .gx-title>.gx-title-shade{background:color-mix(in srgb,var(--m-paper) 86%,transparent)!important}
  & .mt-drawing{padding:3.4em 0 0 3.4em!important}
  & .mt-panes{justify-items:center;padding:0 1em!important}
  & .mt-pane.is-back{translate:-.8em -1.4em!important}
  & .mt-slash{clip-path:polygon(0 0,100% 0,60% 62%,0 62%)!important}
  & .me-panel,& .me-two,& .me-cols,& .me-lens{grid-template-columns:minmax(0,1fr)!important}
  & .me-panel>.md-bezel{display:none}
  &[data-motif="poster"] :is(.gx-pause,.gx-help){grid-template-columns:minmax(0,1fr)!important}
  &[data-motif="poster"] :is(.gx-pause,.gx-help)>.gx-modal-head{grid-row:auto!important;justify-self:start}
  &[data-motif="poster"] :is(.gx-pause,.gx-help)>*:not(.gx-modal-head):not(.md-dress){grid-column:1!important}
  &[data-motif="poster"] .gx-scrim:has(.gx-pause,.gx-help){background:var(--m-paper)!important}
  &[data-motif="ledger"] .gx-dead{background:var(--m-paper)!important;padding-right:4cqw!important}
  &[data-motif="carved"] .gx-dead{background:var(--m-paper)!important}
}
@container (max-width:640px){
  & .me>*{padding:1.3em 1.2em}
  & .gx-ui .gx-pause-cols{grid-template-columns:minmax(0,1fr)}
  &[data-motif="ledger"] .gx-modal{padding-left:2.9em}
  &[data-motif="blueprint"] :is(.gx-pause,.gx-help)>.gx-modal-head{grid-column:1/-1!important;margin:0!important}
  &[data-motif="dossier"] .me-stamp{position:static;align-self:flex-start}
  &[data-motif="dossier"] .me-report .gx-end-title{max-width:none}
  &[data-motif="stencil"] :is(.gx-pause,.gx-help){width:100%;border-right:0}
}
@container (min-aspect-ratio:1/1){
  &[data-motif="poster"] .mt-strap{max-width:51cqw}
  &:is([data-motif="poster"],[data-motif="stencil"]) .gx-ui[data-kind="touch"] .gk-flesh .gx-fl-top{right:38.5cqw}
  &[data-motif="stencil"] .gx-ui[data-kind="touch"] .gk-hud:has(~.gk-flesh .gx-fl-top>*) .gk-tl>.gk-objective{visibility:hidden}
  &[data-motif="stencil"] .gx-ui[data-kind="touch"] .gk-flesh:has(.gx-fl-top>*)~.gk-hud .gk-tl>.gk-objective{visibility:hidden}
}
@container (max-height:420px){
  &[data-motif="blueprint"] :is(.gx-pause,.gx-help)>.gx-modal-head{grid-column:1/-1!important;grid-row:1!important;margin:0!important;border:0!important;padding:0!important}
  &[data-motif="dossier"] .me-stamp{position:static;align-self:flex-start}
  & .gx-title .gx-title-syn{display:none}
  & .gx-title .gx-title-name{font-size:clamp(1.5em,11cqmin,3em)!important}
  &[data-motif="poster"] .mt-bill .gx-title-name{font-size:17cqmin!important}
  & .mt-orders,& .mt-nameplate,& .mt-typed,& .mt-pane.is-front,& .mt-hang,& .mt-caption,& .mt-stone,& .mt-book{gap:.5em!important}
  & .mt-pane.is-front{padding:1em 1.4em!important}
  & .gx-title:has(.gx-ow-tbtn~.gx-ow-tbtn) :is(.gx-title-tag,.mt-cell:has(>.gx-title-tag:only-child),.mt-cell.is-wide+.mt-cell:not(.is-wide,.is-go)){display:none}
  &:not([data-motif="signal"]) .gx-title:has(.gx-ow-tbtn~.gx-ow-tbtn) .gx-title-name{font-size:clamp(1.4em,9cqmin,2.4em)!important}
  &[data-motif="poster"] .gx-title:has(.gx-ow-tbtn~.gx-ow-tbtn) .mt-bill .gx-title-name{font-size:17cqmin!important}
  & .mt-block .mt-cell{padding:.4em .8em}
  & .me>*{padding:1.1em 1.4em;gap:.5em}
  & .me .gx-end-title{font-size:1.8em!important}
}
@container (max-height:420px) and (max-width:640px){
  & .gx-ui .gx-levelup .gx-card{padding:.42em .9em!important;min-height:0!important;gap:.8em!important}
  & .gx-ui .gx-levelup .gx-cards{gap:.35em}
  & .gx-ui .gx-levelup .gx-card-name{font-size:1.12em}
  & .gx-ui .gx-levelup .gx-card-icon{width:2.2em;height:2.2em}
  & .gx-ui .gx-levelup .gx-card-icon .gx-icon{width:1.5em;height:1.5em}
  & .gx-ui .gx-levelup .gx-card-stacks{padding-top:.1em}
  &[data-motif="carved"] .gx-ui[data-kind="touch"] .sh-build-item{width:9.6em}
}
@container (max-width:640px){
  &[data-motif="carved"] .gx-ui[data-kind="touch"] .gk-hud :is(.gk-hint,.gx-toast){font-size:.84em;padding:.2em .8em!important}
}
@container (max-aspect-ratio:1/1){
  & .gx-ui[data-kind="touch"] .gk-map>.gk-route{flex-wrap:wrap;column-gap:.5em;row-gap:0;max-width:calc(var(--gk-map)*1.16)}
  & .gx-ui[data-kind="touch"] .gk-map>.gk-route span{white-space:normal;line-height:1.1}
  &[data-motif="poster"] .gx-ui[data-kind="touch"] .mo-huge{font-size:2em;padding:.1em .5em .1em .3em}
  &[data-motif="poster"] .gx-ui[data-kind="touch"] .mo-bill{gap:.5em}
  &[data-motif="poster"] .gx-ui[data-kind="touch"] .mo-copy{padding-right:.6em;min-width:0}
  &[data-motif="poster"] .gx-ui[data-kind="touch"] .mo-copy .gk-obj-line{flex-wrap:wrap;gap:0 .5em}
}
@container (max-width:400px){& .gx-wp-label{white-space:normal;max-width:8.4em;line-height:1.15}}
`;
