/**
 * C1 city depth: the side job panel, property prompts, armour (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of
 * `state.open` and renders nothing when that part is absent. The work package owns
 * this file and any others it adds beside it; it does not edit OpenHud.tsx.
 *
 * - A running job: its name, the sim's instruction for the step, the step's clock, what
 *   the run has earned and what the next one pays, and a Stop button.
 * - The prompts: a job offered here (Start) and a place for sale here (Buy, or how much
 *   more money it takes). Every word of the instruction is the sim's; the HUD names the
 *   control. T (CITY_KEY) answers the prompt on a keyboard; touch and mouse press the
 *   button. While a job runs and no prompt shows, T stops it.
 * - Armour: a thin bar under the health bar while armour is worn.
 */
import { useEffect, useInsertionEffect, useRef, type ReactElement } from "react";
import type { JobView, PropertyView, UiCommand } from "@gen/spec";
import { useHud } from "../../context";
import { UI_ATTR } from "../../../input/dom";
import { ItemIcon } from "../../play/Status";
import { CITY_CSS, CITY_KEY, CITY_KEY_LABEL } from "./cityStyle";

const uiAttr = { [UI_ATTR]: "" };

const isTextEntry = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

function injectCityStyles(): void {
  if (typeof document === "undefined") return;
  const id = "gx-city-css";
  const el = document.getElementById(id) ?? Object.assign(document.createElement("style"), { id });
  if (el.textContent !== CITY_CSS) el.textContent = CITY_CSS;
  if (!el.parentNode) document.head.appendChild(el);
}

/** What the prompt key does now: buy here, start the job offered, or stop the running one. */
export function cityCommand(job: JobView | null | undefined, here: PropertyView | undefined, money: number): UiCommand | null {
  if (here && !here.owned && money >= here.price) return { type: "buy_property", property: here.id };
  if (job?.state === "offer") return { type: "job", job: job.job };
  if (job && !(here && !here.owned)) return { type: "job", job: job.job };
  return null;
}

function Key({ show }: { show: boolean }): ReactElement | null {
  return show ? <kbd className="gx-city-key">{CITY_KEY_LABEL}</kbd> : null;
}

export function CityHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, spec, send, sound, kind } = useHud();
  useInsertionEffect(() => injectCityStyles(), []);
  const open = state.open;
  const job = open?.job ?? null;
  const here = open?.properties?.find((p) => p.here);
  const money = open?.money ?? 0;
  const playing = state.mode === "playing" && !quiet;
  const cmd = useRef<UiCommand | null>(null);
  cmd.current = playing ? cityCommand(job, here, money) : null;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onDown = (e: KeyboardEvent) => {
      if (e.code !== CITY_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntry(document.activeElement)) return;
      const c = cmd.current;
      if (!c) return;
      e.preventDefault();
      sound("ui_select");
      send(c);
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, [send, sound]);

  if (!open || (!job && !here && !state.player.armor)) return null;
  const keys = kind === "keyboard";
  const cur = spec.progression.currency;
  const armor = state.player.armor ?? 0;
  const go = (c: UiCommand) => {
    sound("ui_select");
    send(c);
  };

  return (
    <>
      {armor > 0 ? (
        <div className="gx-city-armor" role="img" aria-label={`Armour ${Math.round(armor * 100)} percent`}>
          <span>Armour</span>
          <div className="gx-bar"><div className="gx-bar-fill" style={{ width: `${armor * 100}%` }} /></div>
        </div>
      ) : null}
      {playing && (job || here) ? (
        <div className="gx-city" data-gx-avoid="" {...uiAttr}>
          {job && job.state !== "offer" ? (
            <div className="gx-panel gx-city-job" role="status" aria-live="polite">
              <div className="gx-city-top">
                <span className="gx-city-k">Side job</span>
                <b className="gx-city-name">{job.name}</b>
                {job.timeLeft >= 0 ? <span className={`gx-city-time${job.timeLeft <= 10 ? " is-low" : ""}`}>{job.timeLeft}s</span> : null}
              </div>
              <p className="gx-city-step">{job.instruction}</p>
              <div className="gx-city-tally">
                <span>{job.done} done</span>
                <span>{cur ? <ItemIcon item={cur} /> : null}{job.earned} earned</span>
                {job.pay ? <span>next pays {job.pay}</span> : null}
                <button type="button" className="gx-btn gx-city-stop" onClick={() => go({ type: "job", job: job.job })}>
                  Stop <Key show={keys && !(here && !here.owned)} />
                </button>
              </div>
            </div>
          ) : null}
          {job?.state === "offer" ? (
            <div className="gx-panel gx-city-prompt">
              <div className="gx-city-top">
                <span className="gx-city-k">Side job</span>
                <b className="gx-city-name">{job.name}</b>
              </div>
              <p className="gx-city-step">{job.instruction}{job.pay ? ` Pays ${job.pay} for the first, more for each after.` : ""}</p>
              <button type="button" className="gx-btn gx-city-go" onClick={() => go({ type: "job", job: job.job })}>
                Start <Key show={keys && !(here && !here.owned && money >= here.price)} />
              </button>
            </div>
          ) : null}
          {here ? <PropertyPrompt p={here} money={money} keys={keys} go={go} /> : null}
        </div>
      ) : null}
    </>
  );
}

function PropertyPrompt({ p, money, keys, go }: { p: PropertyView; money: number; keys: boolean; go(c: UiCommand): void }): ReactElement {
  const { spec } = useHud();
  const curName = spec.items.find((i) => i.id === spec.progression.currency)?.name.toLowerCase() ?? "money";
  if (p.owned) {
    return (
      <div className="gx-panel gx-city-prompt is-owned">
        <div className="gx-city-top">
          <span className="gx-city-k">{p.safehouse ? "Your safehouse" : "Yours"}</span>
          <b className="gx-city-name">{p.name}</b>
        </div>
        <p className="gx-city-step">
          {p.safehouse ? "Coming here heals you and saves the game." : ""}
          {p.income ? ` It earns ${p.income} ${curName} a day, collected here.` : ""}
        </p>
      </div>
    );
  }
  const short = Math.max(0, p.price - money);
  const what = [p.safehouse ? "a safehouse: rest, heal and save here" : "", p.income ? `earns ${p.income} ${curName} a day` : ""].filter(Boolean).join("; ");
  return (
    <div className="gx-panel gx-city-prompt">
      <div className="gx-city-top">
        <span className="gx-city-k">For sale</span>
        <b className="gx-city-name">{p.name}</b>
        <span className="gx-city-price">{p.price} {curName}</span>
      </div>
      {what ? <p className="gx-city-step">Buy it to make it {what}.</p> : null}
      {short > 0 ? (
        <p className="gx-city-short">You need {short} more {curName}. Missions and side jobs pay.</p>
      ) : (
        <button type="button" className="gx-btn gx-city-go" onClick={() => go({ type: "buy_property", property: p.id })}>
          Buy for {p.price} <Key show={keys} />
        </button>
      )}
    </div>
  );
}
