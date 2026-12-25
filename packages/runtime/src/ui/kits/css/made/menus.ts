const css = String.raw;

const m = (ids: string, sel: string) => ids.split(" ").flatMap((id) => sel.split(",").map((s) => `&[data-motif="${id}"] ${s.trim()}`)).join(",");

export const MADE_MENUS = css`
& .gk-hud{isolation:isolate}
& .gx-btn[aria-disabled="true"]{opacity:.72}
& .gx-btn[aria-disabled="true"] .gx-shop-icon{opacity:.6}
& :is(.gx-card-k,.gx-next-k,.gx-controls-head,.gx-slider-label,.gx-sum-qt,.gx-sum-then b){letter-spacing:0;text-transform:none;font-size:.86em;font-weight:600;opacity:1}
& :is(.gx-card-k,.gx-next-k,.gx-controls-head,.gx-sum-qt)>.gx-icon{display:none}
& .gx-sum-qt{font-size:.98em;color:var(--m-ink)}
& .gx-sum-quests li{font-size:.94em}
& .gx-sum-quests li>span:not(.gx-sum-qt){color:var(--m-dim)}
& .gx-sum-goal p{font-weight:500}
& .gx-summary.is-compact{border-bottom-color:var(--m-line);font-size:1em;padding-bottom:1em;gap:.8em 1.4em}
& .gx-sum-next{background:none;border:0;border-left:.22em solid var(--m-accent);border-radius:0;padding:.05em 0 .1em .8em}
& .gx-ctrl-row{border-bottom:1px solid color-mix(in srgb,var(--m-ink) 14%,transparent)}
& .gx-slider{padding:.35em 0}
& .gx-slider-track{height:3px;border-radius:0;background:var(--m-line)}
& .gx-slider-fill{border-radius:0;background:var(--m-ink)}
& .gx-slider-thumb{width:.42em;height:1.35em;margin:-.675em 0 0 -.21em;border-radius:0;border:0;background:var(--m-accent);box-shadow:0 0 0 1px var(--m-paper)}
& .gx-slider:focus{background:none;box-shadow:none}
& .gx-slider:focus .gx-slider-track{height:5px}
& .gx-slider:focus .gx-slider-label{color:var(--m-acc)}
& .gx-card{align-items:flex-start!important;text-align:left;gap:.7em!important;padding:1.1em 1.1em 1.15em!important}
& .gx-card>span:not(.gx-card-icon){align-items:flex-start!important}
& .gx-card>.gx-card-icon{align-items:center}
& .gx-card-name,& .gx-card-desc{text-align:left}
& .gx-card-name{font-size:1.24em;line-height:1.05}
& .gx-card-desc{opacity:1;color:var(--m-dim)}
& .gx-card-icon{width:2.2em;height:2.2em;border-radius:0;background:none!important;color:var(--m-acc);justify-content:flex-start}
& .gx-card:is(:focus,:hover) .gx-card-icon{color:inherit}
& .gx-card-icon .gx-icon{width:2.1em;height:2.1em}
& .gx-star{width:1.1em;height:.28em;border-radius:0;border:0;background:currentColor;opacity:.25}
& .gx-star.is-on,& .gx-star.is-next{opacity:1}
& .gx-card-stacks{align-items:center;gap:.25em}
& .gx-new{background:none;color:var(--m-acc);padding:0;margin-right:.5em;letter-spacing:0;text-transform:none;font-size:.9em;font-weight:700}
& .gx-card:is(:focus,:hover) .gx-new{color:inherit}
& .gx-shop-icon{border-radius:0;background:none}
& .gx-shop-desc{opacity:1;color:var(--m-dim)}

${m("instrument glass", ".gx-slider-thumb")}{width:1.15em;height:1.15em;margin:-.575em 0 0 -.575em;border-radius:50%;background:var(--m-lift);border:2px solid var(--m-accent)}
${m("instrument", ".gx-card-icon")}{width:3.1em;height:3.1em;border-radius:50%;justify-content:center;box-shadow:inset 0 0 0 1px var(--m-line),inset 0 0 0 .22em var(--m-sunk)}
${m("instrument", ".gx-card-icon .gx-icon")}{width:1.6em;height:1.6em}
${m("instrument", ".gx-star")}{width:.6em;height:.6em;border-radius:50%}
${m("blueprint", ".gx-cards")}{gap:0;border:1px solid var(--m-ink)}
${m("blueprint", ".gx-card")}{border:0!important}
${m("blueprint", ".gx-card+.gx-card")}{border-left:1px solid var(--m-line)!important}
${m("blueprint", ".gx-slider-track")}{height:1px;background:var(--m-ink)}
${m("blueprint", ".gx-slider-fill")}{height:3px;top:-1px;background:var(--m-accent)}
${m("blueprint", ".gx-star")}{background:none;box-shadow:inset 0 0 0 1px currentColor;height:.55em;width:.8em;opacity:.7}
${m("blueprint", ".gx-star.is-on,.gx-star.is-next")}{background:currentColor}
${m("dossier", ".gx-cards")}{gap:1em}
${m("dossier", ".gx-card")}{background:color-mix(in srgb,#fff 34%,var(--m-paper))!important;border:0!important;box-shadow:.1em .2em .5em rgba(0,0,0,.35)}
${m("dossier", ".gx-card:is(:focus,:hover)")}{background:var(--m-ink)!important}
${m("dossier", ".gx-card:nth-child(1)")}{rotate:-.8deg}
${m("dossier", ".gx-card:nth-child(3)")}{rotate:.7deg}
${m("dossier", ".gx-shop-row")}{border:0!important;border-bottom:1px solid var(--m-line)!important}
${m("signal", ".gx-cards")}{grid-template-columns:minmax(0,1fr)!important;gap:.2em}
${m("signal", ".gx-card")}{flex-direction:row!important;align-items:center!important;min-height:0!important;padding:.7em .9em!important;animation:none}
${m("signal", ".gx-card-stacks")}{margin:0;padding:.15em 0 0}
${m("stencil", ".gx-card-icon")}{width:100%;height:4.2em;justify-content:center;background:var(--m-ink)!important;color:var(--m-paper)}
${m("stencil", ".gx-card-icon .gx-icon")}{width:2.8em;height:2.8em}
${m("stencil", ".gx-card:is(:focus,:hover) .gx-card-icon")}{background:var(--m-paper)!important;color:var(--m-ink)}
${m("stencil", ".gx-star")}{height:.7em;width:.8em}
${m("stencil", ".gx-slider-track")}{height:.8em}
${m("stencil", ".gx-slider-thumb")}{height:1.5em;margin-top:-.75em}
${m("ledger", ".gx-ow-bag")}{padding-left:3.1em!important}
${m("ledger", ".gx-cards")}{gap:0;border-block:1px solid var(--m-ink)}
${m("ledger", ".gx-card")}{border:0!important}
${m("ledger", ".gx-card+.gx-card")}{border-left:1px solid var(--m-line)!important}
${m("ledger", ".gx-shop-list")}{gap:0}
${m("carved", ".gx-cards,.gx-shop-list")}{gap:.35em}
${m("carved", ".gx-card")}{align-items:center!important;text-align:center}
${m("carved", ".gx-card>span:not(.gx-card-icon)")}{align-items:center!important}
${m("carved", ".gx-card-icon")}{justify-content:center}
${m("carved", ".gx-card-name,.gx-card-desc")}{text-align:center}
${m("carved", ".gx-star")}{width:.32em;height:1em;clip-path:polygon(50% 0,100% 20%,100% 100%,0 100%,0 20%)}
${m("carved", ".gx-sum-next")}{border-left:0;padding:0}
${m("glass", ".gx-star")}{border-radius:99px}
${m("glass", ".gx-slider-track,.gx-slider-fill")}{border-radius:99px;height:.35em}
${m("poster", ".gx-card")}{min-height:13em}
${m("poster", ".gx-card-name")}{font-size:1.9em;line-height:.9}
${m("poster", ".gx-card-icon")}{width:3.4em;height:3.4em;color:inherit}
${m("poster", ".gx-card-icon .gx-icon")}{width:3.4em;height:3.4em}
${m("poster", ".gx-card-desc,.gx-shop-desc,.gx-new")}{color:inherit}
${m("poster", ".gx-shop-list")}{gap:.3em}
${m("poster", ".gx-shop-price")}{padding-right:.8em}
${m("poster", ".gx-slider-track")}{height:.7em}
${m("poster", ".gx-slider-thumb")}{width:.7em;height:1.4em;margin:-.7em 0 0 -.35em;clip-path:polygon(40% 0,100% 0,60% 100%,0 100%)}
${m("thread", ".gx-cards")}{gap:0}
${m("thread", ".gx-card")}{border-top:1px solid var(--m-line)!important;padding:1.4em 1.2em 1em 0!important;position:relative}
${m("thread", ".gx-card::before")}{content:"";position:absolute;left:0;top:-.38em;width:.7em;height:.7em;border-radius:50%;background:var(--m-paper);border:1px solid var(--m-ink);box-sizing:border-box}
${m("thread", ".gx-card:is(:focus,:hover)::before")}{background:var(--m-accent);border-color:var(--m-accent)}
${m("thread", ":is(.gx-menu .gx-btn,.gx-choice):is(:focus,:hover)")}{text-decoration:underline!important;text-decoration-thickness:2px!important;text-underline-offset:.35em}
${m("thread", ".gx-shop-row")}{padding-left:1.2em!important;border-left:1px solid var(--m-line)!important}
${m("thread", ".gx-shop-row:is(:focus,:hover)")}{border-left:3px solid var(--m-accent)!important}
${m("thread", ".gx-shop-list")}{gap:0}
${m("thread", ".gx-star")}{width:.5em;height:.5em;border-radius:50%}
${m("thread", ".gx-slider-thumb")}{width:.8em;height:.8em;margin:-.4em 0 0 -.4em;border-radius:50%}
${m("thread", ".gx-slider-track")}{height:1px}
`;
