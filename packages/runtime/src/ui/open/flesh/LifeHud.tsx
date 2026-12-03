/**
 * L1 life: the nearby prompt, companions, the street event card (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of
 * `state.open` and renders nothing when that part is absent. The work package owns
 * this file and any others it adds beside it; it does not edit OpenHud.tsx.
 *
 * - Nearby prompt (bottom centre, above the core's interact chip): the bystander,
 *   companion or character in front of the player and what can be done, each act with
 *   its control (Interact for the first, then T and U, input/openBindings LIFE_ACT_KEYS)
 *   and each also a button.
 * - Companion strip (left): name, health, what they are doing, and one order for all.
 * - Event card (top centre): the engine's text and the time left.
 * Labels and text all come from the sim. While a menu, dialogue or cutscene has the
 * screen (`quiet`), only the event card's timer stays, smaller.
 */
import { useEffect, useInsertionEffect, useRef, type ReactElement } from "react";
import type { CompanionView } from "@gen/spec";
import { useHud } from "../../context";
import { Glyph } from "../../Glyph";
import { UI_ATTR } from "../../../input/dom";
import { COMPANION_STATE, actForKey, promptActs, stripOrder, timeLeftText, type PromptAct } from "./life";

const uiAttr = { [UI_ATTR]: "" };
const STYLE_ID = "gx-life-css";

const CSS = `
.gx-life-prompt{position:absolute;left:50%;bottom:calc(var(--gx-eb) + 4.6em);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.3em;pointer-events:none}
.gx-life-name{font-weight:800;font-size:.9em;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.gx-life-acts{display:flex;flex-wrap:wrap;justify-content:center;gap:.35em}
.gx-life-act{display:inline-flex;align-items:center;gap:.45em;font:inherit;font-weight:700;padding:.32em .8em .32em .45em;cursor:pointer;color:inherit;pointer-events:auto}
.gx-life-act:hover,.gx-life-act:focus-visible{outline:2px solid var(--gx-accent);outline-offset:1px}
.gx-life-strip{position:absolute;left:var(--gx-el);top:42%;display:flex;flex-direction:column;gap:.35em;width:min(13em,32cqw)}
.gx-life-comp{display:flex;flex-direction:column;gap:.2em;padding:.35em .6em}
.gx-life-comp b{font-size:.9em}
.gx-life-comp small{font-size:.75em;color:var(--gx-ink-dim);font-weight:600}
.gx-life-comp.is-down small{color:var(--gx-bad);font-weight:800}
.gx-life-hp{height:.35em;border-radius:99px;background:rgba(0,0,0,.35);overflow:hidden}
.gx-life-hp i{display:block;height:100%;background:var(--gx-good,#5fe08f)}
.gx-life-order{align-self:flex-start;font:inherit;font-size:.8em;font-weight:700;padding:.25em .7em;cursor:pointer;color:inherit;pointer-events:auto}
.gx-life-event{position:absolute;left:50%;top:calc(var(--gx-et) + 3.4em);transform:translateX(-50%);width:min(24em,56cqw);display:flex;gap:.6em;align-items:flex-start;padding:.5em .8em;animation:gx-rise .2s ease both}
.gx-life-event .gx-life-kind{font-size:.68em;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-ow-side,#5cc8ff)}
.gx-life-event p{margin:.1em 0 0;font-weight:700;line-height:1.3}
.gx-life-event time{margin-left:auto;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.gx-life-event.is-quiet{width:auto;padding:.25em .6em;font-size:.8em;opacity:.85}
`;

function useLifeStyles(): void {
  useInsertionEffect(() => {
    if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
    const el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = CSS;
    document.head.appendChild(el);
  }, []);
}

const isTextEntry = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

/** T and U do the second and third act while the prompt is up (Y cycles the camera). */
function useActKeys(acts: readonly PromptAct[], send: (id: string) => void, active: boolean): void {
  const ref = useRef({ acts, send });
  ref.current = { acts, send };
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntry(document.activeElement)) return;
      const id = actForKey(ref.current.acts, e.code);
      if (!id) return;
      e.preventDefault();
      ref.current.send(id);
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, [active]);
}

function ActControl({ act }: { act: PromptAct }): ReactElement | null {
  const { kind } = useHud();
  if (act.control === "interact") return <Glyph action="interact" />;
  if (!act.control || kind !== "keyboard") return null;
  return <span className="gx-glyph"><span className="gx-key">{act.control}</span></span>;
}

function NearbyPrompt({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, send, sound } = useHud();
  const nb = state.open?.nearby;
  const acts = promptActs(state, nb);
  const doAct = (id: string) => {
    sound("ui_select");
    send({ type: "act", act: id });
  };
  useActKeys(acts, doAct, !quiet && acts.length > 0);
  if (quiet || !nb || !acts.length) return null;
  return (
    <div className="gx-life-prompt" role="group" aria-label={`${nb.name}: what you can do`} {...uiAttr}>
      <div className="gx-life-name">{nb.name}</div>
      <div className="gx-life-acts">
        {acts.map((a) => (
          <button key={a.id} type="button" className="gx-chip gx-life-act" onClick={() => doAct(a.id)}>
            <ActControl act={a} />
            <span>{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function CompanionCard({ c }: { c: CompanionView }): ReactElement {
  const pct = c.maxHp > 0 ? Math.round(Math.max(0, Math.min(1, c.hp / c.maxHp)) * 100) : 0;
  return (
    <div className={`gx-chip gx-life-comp${c.state === "down" ? " is-down" : ""}`} role="status" aria-label={`${c.name}: ${COMPANION_STATE[c.state]}, health ${c.hp} of ${c.maxHp}`}>
      <b>{c.name}</b>
      <div className="gx-life-hp" aria-hidden><i style={{ width: `${pct}%` }} /></div>
      <small>{COMPANION_STATE[c.state]}</small>
    </div>
  );
}

function CompanionStrip({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, send, sound } = useHud();
  const comps = state.open?.companions;
  if (quiet || !comps?.length) return null;
  const order = stripOrder(comps);
  return (
    <div className="gx-life-strip" {...uiAttr}>
      {comps.map((c) => <CompanionCard key={c.npc} c={c} />)}
      {order ? (
        <button type="button" className="gx-chip gx-life-order" onClick={() => { sound("ui_select"); send({ type: "act", act: order.id }); }}>
          {order.label}
        </button>
      ) : null}
    </div>
  );
}

function EventCard({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state } = useHud();
  const ev = state.open?.event;
  if (!ev) return null;
  if (quiet) {
    return <div className="gx-chip gx-life-event is-quiet" role="timer"><time>{timeLeftText(ev.timeLeft)}</time></div>;
  }
  return (
    <div className="gx-chip gx-life-event" role="status" aria-live="polite">
      <div>
        <div className="gx-life-kind">Street event</div>
        <p>{ev.text}</p>
      </div>
      <time aria-label={`${Math.ceil(ev.timeLeft)} seconds left`}>{timeLeftText(ev.timeLeft)}</time>
    </div>
  );
}

export function LifeHud({ quiet }: { quiet: boolean }): ReactElement | null {
  useLifeStyles();
  const { state } = useHud();
  const o = state.open;
  if (!o || (o.nearby === undefined && o.companions === undefined && o.event === undefined)) return null;
  return (
    <>
      <EventCard quiet={quiet} />
      <CompanionStrip quiet={quiet} />
      <NearbyPrompt quiet={quiet} />
    </>
  );
}
