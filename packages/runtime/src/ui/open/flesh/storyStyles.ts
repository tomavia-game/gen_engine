/**
 * Styles of the M1 story HUD (StoryHud.tsx), built only from the theme variables and
 * the open-world HUD's own colours so every theme carries over.
 */
const css = String.raw;

export const STORY_CSS = css`
.gx-ow-call{position:absolute;left:50%;top:calc(var(--gx-et) + 4.6em);transform:translateX(-50%);width:min(26em,70cqw);padding:.6em .8em;display:flex;flex-direction:column;gap:.3em;pointer-events:auto;animation:gx-ow-callin .25s ease-out}
.gx-ow-callhead{display:flex;align-items:center;gap:.5em}
.gx-ow-callicon{font-size:1.2em;color:var(--gx-ow-story)}
.gx-ow-callname{flex:1;font-weight:800;letter-spacing:.04em}
.gx-ow-calldismiss{font-size:.78em;padding:.2em .7em}
.gx-ow-calltext{margin:0;font-size:1em;line-height:1.3}
@keyframes gx-ow-callin{from{opacity:0;transform:translate(-50%,-.6em)}to{opacity:1;transform:translate(-50%,0)}}
.gx-ow-actbanner{position:absolute;left:50%;top:28%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.25em;text-align:center;width:min(34em,86cqw);text-shadow:0 2px 6px rgba(0,0,0,.6);color:#fff}
/* On a touch layout the status column sits where the banner's text runs: it steps aside for the banner's few seconds. */
.gx-ow[data-kind="touch"]:has(.gx-ow-actbanner) .gx-fl-col{opacity:0}
.gx-ow-actn{font-size:.85em;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--gx-ow-story)}
.gx-ow-acttitle{font-family:var(--gx-font-display, var(--gx-t-font-display));font-size:2.2em;line-height:1.05}
.gx-ow-actintro{font-size:1.05em;font-weight:600;line-height:1.3}
.gx-ow-actchip{position:absolute;left:50%;bottom:calc(var(--gx-eb, 1em) + .4em);transform:translateX(-50%);padding:.2em .8em;border-radius:99px;font-size:.8em;font-weight:800;letter-spacing:.08em;background:var(--gx-accent-soft);color:var(--gx-ink);z-index:5}
.gx-ow-stealth{position:absolute;left:50%;bottom:calc(var(--gx-eb, 1em) + 5.5em);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.35em;width:min(16em,50cqw)}
.gx-ow-notice,.gx-ow-tail{display:flex;flex-direction:column;align-items:center;gap:.15em;width:100%}
.gx-ow-noticelabel{font-size:.78em;font-weight:800;letter-spacing:.06em;text-shadow:0 1px 3px rgba(0,0,0,.6);color:#fff}
.gx-ow-bar{display:block;width:100%;height:.45em;border-radius:99px;background:rgba(0,0,0,.45);overflow:hidden}
.gx-ow-bar i{display:block;height:100%;background:var(--gx-ow-warn);transition:width .12s linear}
.gx-ow-notice.is-high .gx-ow-bar i{background:var(--gx-bad)}
.gx-ow-bar.is-lost i{background:var(--gx-bad)}
.gx-ow-tailtrack{position:relative;display:block;width:100%;height:.6em;border-radius:99px;background:rgba(0,0,0,.45)}
.gx-ow-tailband{position:absolute;top:0;bottom:0;border-radius:99px;background:var(--gx-ow-activity);opacity:.75}
.gx-ow-taildot{position:absolute;top:50%;width:.8em;height:.8em;margin-left:-.4em;transform:translateY(-50%);border-radius:50%;background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.5)}
.gx-ow-tail.is-close .gx-ow-taildot,.gx-ow-tail.is-far .gx-ow-taildot{background:var(--gx-ow-warn)}
`;
