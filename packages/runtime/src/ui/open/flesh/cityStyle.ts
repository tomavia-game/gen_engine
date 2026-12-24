/**
 * Styles and the prompt key of the city layer (CityHud, CitySell). The key is a HUD key,
 * not a sim button: T is free in both binding profiles (J attacks, E interacts), and
 * pressing it sends the UI command of the prompt on screen.
 */
export const CITY_KEY = "KeyT";
export const CITY_KEY_LABEL = "T";

export const CITY_CSS = `
.gx-city{position:absolute;left:50%;bottom:calc(var(--gx-eb) + 6.5em);transform:translateX(-50%);display:flex;flex-direction:column;gap:.45em;width:min(24em,64cqw);align-items:stretch}
.gx-city .gx-panel{padding:.6em .8em;display:flex;flex-direction:column;gap:.35em}
.gx-city-top{display:flex;align-items:baseline;gap:.55em}
.gx-city-k{font-size:.72em;text-transform:uppercase;letter-spacing:.08em;color:var(--gx-accent)}
.gx-city-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gx-city-time{font-variant-numeric:tabular-nums;font-weight:700}
.gx-city-time.is-low{color:var(--gx-bad);animation:gx-blink 1s ease-in-out infinite}
.gx-city-price{font-weight:700;color:var(--gx-accent)}
.gx-city-step{margin:0;line-height:1.3}
.gx-city-short{margin:0;color:var(--gx-ink-dim);font-size:.9em}
.gx-city-tally{display:flex;align-items:center;gap:.8em;font-size:.88em;color:var(--gx-ink-dim)}
.gx-city-tally>span{display:inline-flex;align-items:center;gap:.25em}
.gx-city-tally .gx-img,.gx-city-tally .gx-icon{width:1.2em;height:1.2em}
.gx-city-stop{margin-left:auto;min-height:2em;padding:.2em .8em}
.gx-city-go{align-self:flex-start}
.gx-city-prompt.is-owned .gx-city-k{color:var(--gx-good)}
.gx-city-key{display:inline-flex;align-items:center;justify-content:center;min-width:1.5em;padding:0 .3em;border-radius:.3em;border:1px solid currentColor;font:inherit;font-size:.85em;opacity:.85}
.gx-city-armor{position:absolute;left:var(--gx-el);top:calc(var(--gx-et) + 2.4em);display:flex;align-items:center;gap:.45em;font-size:.8em;color:var(--gx-ink-dim);pointer-events:none}
.gx-city-armor .gx-bar{width:11em;height:.5em}
.gx-city-armor .gx-bar-fill{background:#7fb3ff}
.gx-city-tabs{display:flex;gap:.4em}
.gx-city-tab{flex:1;min-height:2.1em}
.gx-city-tab.is-on{background:var(--gx-btn-on-bg)!important;color:var(--gx-btn-on-ink)!important}
.gx-city-empty{padding:1em;color:var(--gx-ink-dim)}
.gx-ow[data-kind="touch"] .gx-city{bottom:auto;top:calc(var(--gx-et) + 3em);left:auto;right:var(--gx-er);transform:none;width:min(20em,46cqw)}
`;
