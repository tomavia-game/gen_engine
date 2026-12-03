/**
 * C1 city depth: the side job panel and armour (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of
 * `state.open` and renders nothing when that part is absent.
 *
 * - A running job: its name, the sim's instruction for the step, the step's clock, what
 *   the run has earned and what the next one pays, and a Stop button with the control the
 *   prompt stack gives it.
 * - The prompts at a job's sign or a place for sale (Start, Buy, how much more money it
 *   takes) are in the prompt stack (PromptStack.tsx, input/prompts.ts), so T never means
 *   two things at once.
 * - Armour: a thin bar under the health bar while armour is worn.
 */
import { useInsertionEffect, type ReactElement } from "react";
import type { JobView, PropertyView, UiCommand } from "@gen/spec";
import { useHud } from "../../context";
import { UI_ATTR } from "../../../input/dom";
import { promptStack } from "../../../input/prompts";
import { ItemIcon } from "../../play/Status";
import { CITY_CSS } from "./cityStyle";
import { StackGlyph } from "./PromptStack";

const uiAttr = { [UI_ATTR]: "" };

function injectCityStyles(): void {
  if (typeof document === "undefined") return;
  const id = "gx-city-css";
  const el = document.getElementById(id) ?? Object.assign(document.createElement("style"), { id });
  if (el.textContent !== CITY_CSS) el.textContent = CITY_CSS;
  if (!el.parentNode) document.head.appendChild(el);
}

/**
 * What the city's part of the prompt does now: buy here, start the job offered, or stop
 * the running one (the prompt stack lists them in this order).
 */
export function cityCommand(job: JobView | null | undefined, here: PropertyView | undefined, money: number): UiCommand | null {
  if (here && !here.owned && money >= here.price) return { type: "buy_property", property: here.id };
  if (job?.state === "offer") return { type: "job", job: job.job };
  if (job && !(here && !here.owned)) return { type: "job", job: job.job };
  return null;
}

export function CityHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  useInsertionEffect(() => injectCityStyles(), []);
  const open = state.open;
  const job = open?.job ?? null;
  const playing = state.mode === "playing" && !quiet;
  if (!open || (!job && !state.player.armor)) return null;
  const cur = spec.progression.currency;
  const armor = state.player.armor ?? 0;
  const stop = job && job.state !== "offer" ? promptStack(state, spec).entries.find((e) => e.id === `city:stop:${job.job}`) : undefined;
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
      {playing && job && job.state !== "offer" ? (
        <div className="gx-city" data-gx-avoid="" {...uiAttr}>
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
                Stop {stop ? <StackGlyph control={stop.control} /> : null}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
