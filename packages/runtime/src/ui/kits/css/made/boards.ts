const css = String.raw;

const m = (motif: string, sel: string): string => `&[data-motif="${motif}"] ${sel}`;

export const MADE_BOARDS = css`
& .sb-menu>.gx-btn{background:var(--m-acc)!important;color:var(--m-paper)!important;border-color:var(--m-acc)!important}
& .sb-menu>.gx-btn:is(:focus,:hover){background:var(--m-ink)!important}
& :is(.is-warm,.is-loyal) .sb-regard i.is-at{background:var(--m-good)}
& .is-even .sb-regard i.is-at{background:var(--m-dim)}
& .sb-way{border-radius:0;background:var(--m-lift)}
& .sb-way-n{color:var(--m-accent)}
& .sb-way[aria-disabled="true"] .sb-way-n{color:var(--m-dim)}

${m("instrument", ".sb-way-n")}{width:2em;height:2em;min-width:0;display:grid;place-items:center;border-radius:50%;border:2px solid var(--m-line);background:var(--m-paper);font-size:1.1em}
${m("instrument", ".sb-way,&[data-motif='instrument'] .sb-clues li,&[data-motif='instrument'] .sb-suspect")}{border-radius:.5em}
${m("instrument", ".sb-steps li")}{border-top:0;padding:.35em .5em}
${m("instrument", ".sb-steps li>i")}{width:1.7em;height:1.7em;display:grid;place-items:center;border-radius:50%;border:2px solid var(--m-line)}
${m("instrument", ".sb-steps li.is-at>i")}{background:var(--m-accent);border-color:var(--m-accent);color:var(--m-paper)}
${m("instrument", ".sb-pads")}{border-radius:.6em;background:repeating-radial-gradient(circle at 50% 50%,transparent 0 3.4em,var(--m-line) 3.4em calc(3.4em + 1px)),linear-gradient(var(--m-line),var(--m-line)) 50%/1px 100% no-repeat,linear-gradient(var(--m-line),var(--m-line)) 0 50%/100% 1px no-repeat}

${m("blueprint", ".sb-way")}{background:none;border:1px solid var(--m-line);position:relative}
${m("blueprint", ".sb-way-n")}{width:1.9em;height:1.9em;min-width:0;display:grid;place-items:center;border:1px solid var(--m-ink);border-radius:50%;color:var(--m-ink);font-size:1em}
${m("blueprint", ".sb-way:not([aria-disabled=true])::after")}{content:"";position:absolute;right:.8em;top:50%;width:3.4em;border-top:1px dashed var(--m-accent)}
${m("blueprint", ".sb-way>span:nth-child(2)")}{padding-right:4em}
${m("blueprint", ".sb-intel li,&[data-motif='blueprint'] .sb-clues li")}{border:0;border-top:1px solid var(--m-line);padding:.45em 0 0;background:none}
${m("blueprint", ".sb-suspect")}{background:none}

${m("dossier", ".sb-way")}{background:none;border:0;border-bottom:1px solid var(--m-line);padding:.7em .2em}
${m("dossier", ".sb-way.is-on")}{box-shadow:none;border-bottom:3px solid var(--m-accent)}
${m("dossier", ".sb-intel ul")}{background:var(--m-lift);padding:.9em 1em;rotate:.7deg;box-shadow:.1em .2em .5em rgba(0,0,0,.28)}
${m("dossier", ".sb-intel li")}{border-left:0;padding-left:0}
${m("dossier", ".sb-redact")}{height:1em;background:var(--m-ink)}

${m("signal", ".sb-way")}{background:none;border:0;border-left:2px solid var(--m-line);padding:.5em .9em}
${m("signal", ".sb-way:is(:focus,:hover)")}{border-left-color:var(--m-accent);background:var(--m-lift);outline:0}
${m("signal", ".sb-steps li")}{border-top:0;border-left:.5em solid var(--m-line);padding:0 0 0 .6em}
${m("signal", ".sb-steps li.is-done")}{border-left-color:var(--m-dim)}
${m("signal", ".sb-steps li.is-at")}{border-left-color:var(--m-accent)}
${m("signal", ".sb-clues li,&[data-motif='signal'] .sb-suspect,&[data-motif='signal'] .sb-moments li")}{background:none;border-width:0 0 0 2px;border-radius:0}
${m("signal", ".sb-redact")}{background:repeating-linear-gradient(90deg,var(--m-dim) 0 .2em,transparent .2em .5em);opacity:.55}
${m("signal", ".sb-pads")}{background:repeating-linear-gradient(0deg,var(--m-lift) 0 1px,transparent 1px 4px)}

${m("stencil", ".sb-way")}{grid-template-columns:3.2em minmax(0,1fr);padding:0;gap:.9em;border-width:2px;align-items:stretch}
${m("stencil", ".sb-way-n")}{display:grid;place-items:center;min-width:0;background:var(--m-ink);color:var(--m-paper);font-size:1.5em;width:auto}
${m("stencil", ".sb-way[aria-disabled=true] .sb-way-n")}{background:var(--m-line);color:var(--m-ink)}
${m("stencil", ".sb-way>span:nth-child(2)")}{padding:.65em .6em .65em 0}
${m("stencil", ".sb-steps li")}{border-top:0;background:var(--m-lift);padding:.45em .6em;opacity:1}
${m("stencil", ".sb-steps li.is-at")}{background:var(--m-ink);color:var(--m-paper)}
${m("stencil", ".sb-clues li,&[data-motif='stencil'] .sb-suspect")}{border-width:2px;border-radius:0}

${m("ledger", ".sb-way")}{background:none;border:0;border-bottom:1px solid var(--m-line);grid-template-columns:minmax(0,1fr) auto;padding:.6em .2em}
${m("ledger", ".sb-way-n")}{grid-column:2;grid-row:1;border-left:1px solid var(--m-line);padding-left:.7em}
${m("ledger", ".sb-way>span:nth-child(2)")}{grid-column:1;grid-row:1}
${m("ledger", ".sb-intel li,&[data-motif='ledger'] .sb-clues li")}{border:0;border-bottom:1px solid var(--m-line);padding:0 0 .45em;background:none;border-radius:0}
${m("ledger", ".sb-suspect")}{background:none;border:0;border-bottom:1px solid var(--m-line);border-radius:0}
${m("ledger", ".sb-redact")}{height:1px;margin-block:.5em;width:100%;background:var(--m-dim)}

${m("carved", ".sb-way,&[data-motif='carved'] .sb-clues li,&[data-motif='carved'] .sb-suspect")}{background:var(--m-paper);border:0;border-radius:0;box-shadow:inset .14em .14em .3em rgba(0,0,0,.55),0 1px 0 var(--m-line)}
${m("carved", ".sb-way.is-on")}{box-shadow:inset 0 0 0 2px var(--m-accent)}
${m("carved", ".sb-steps")}{gap:0}
${m("carved", ".sb-steps li")}{border-top:0;border-bottom:1px solid var(--m-line);justify-content:center;padding:.4em}
${m("carved", ".sb-steps li.is-at")}{border-bottom:3px solid var(--m-accent)}
${m("carved", ".sb-intel li")}{border-left:0;padding-left:1.2em;position:relative}
${m("carved", ".sb-intel li::before")}{content:"";position:absolute;left:0;top:.45em;width:.5em;height:.5em;rotate:45deg;background:var(--m-accent)}
${m("carved", ".sb-intel li.is-blank::before")}{background:none;border:1px solid var(--m-dim)}
${m("carved", ".sb-redact")}{background:repeating-linear-gradient(70deg,var(--m-line) 0 2px,transparent 2px .5em)}

${m("glass", ".sb-way,&[data-motif='glass'] .sb-clues li,&[data-motif='glass'] .sb-suspect,&[data-motif='glass'] .sb-pads,&[data-motif='glass'] .sb-moments li")}{border:0;border-radius:1em;background-color:var(--m-lift)}
${m("glass", ".sb-steps")}{background:var(--m-lift);border-radius:99px;padding:.25em}
${m("glass", ".sb-steps li")}{border-top:0;border-radius:99px;padding:.4em .8em;justify-content:center}
${m("glass", ".sb-steps li.is-at")}{background:var(--m-acc);color:var(--m-paper)}
${m("glass", ".sb-redact")}{border-radius:99px;background:var(--m-line);height:.6em}

${m("poster", ".sb-way")}{border:0;grid-template-columns:3em minmax(0,1fr);padding:.5em .9em .5em 0;clip-path:polygon(0 0,100% 0,calc(100% - 1em) 100%,0 100%)}
${m("poster", ".sb-way-n")}{font-size:2.8em;line-height:.8;min-width:0;letter-spacing:-.04em}
${m("poster", ".sb-way:is(:focus,:hover)")}{background:var(--m-acc);color:var(--m-paper);outline:0}
${m("poster", ".sb-way:is(:focus,:hover) *")}{color:var(--m-paper);opacity:1}
${m("poster", ".sb-steps li")}{border-top-width:6px}
${m("poster", ".sb-clues li,&[data-motif='poster'] .sb-suspect")}{border:0;border-top:4px solid var(--m-ink);border-radius:0}

${m("thread", ".sb-way")}{background:none;border:0;padding:.55em 0 .55em 1.6em;position:relative;grid-template-columns:minmax(0,1fr) auto}
${m("thread", ".sb-way::before")}{content:"";position:absolute;left:.4em;top:0;bottom:-.5em;border-left:1px solid var(--m-accent)}
${m("thread", ".sb-way::after")}{content:"";position:absolute;left:.05em;top:1em;width:.7em;height:.7em;box-sizing:border-box;border-radius:50%;background:var(--m-paper);border:2px solid var(--m-accent)}
${m("thread", ".sb-way:is(:focus,:hover)::after,&[data-motif='thread'] .sb-way.is-on::after")}{background:var(--m-accent)}
${m("thread", ".sb-way.is-on")}{box-shadow:none}
${m("thread", ".sb-way-n")}{display:none}
${m("thread", ".sb-steps li")}{border-top:1px solid var(--m-line);position:relative}
${m("thread", ".sb-steps li.is-at")}{border-top:1px solid var(--m-accent)}
${m("thread", ".sb-steps li.is-at::before")}{content:"";position:absolute;left:0;top:-.35em;width:.65em;height:.65em;border-radius:50%;background:var(--m-accent)}
${m("thread", ".sb-clues li,&[data-motif='thread'] .sb-suspect")}{background:none;border:0;border-top:1px solid var(--m-line);border-radius:0}
${m("thread", ".sb-intel li")}{border-left:0;padding-left:0;border-top:1px solid var(--m-line);padding-top:.35em}
${m("thread", ".sb-redact")}{height:1px;background:repeating-linear-gradient(90deg,var(--m-dim) 0 .5em,transparent .5em .9em)}
${m("thread", ".sb-menu .sb-way-n")}{display:block;grid-column:2;grid-row:1}
${m("thread", ".sb-menu .sb-way>span:nth-child(2)")}{grid-column:1;grid-row:1}
`;
