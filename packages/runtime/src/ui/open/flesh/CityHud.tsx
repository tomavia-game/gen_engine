import { useInsertionEffect, type ReactElement } from "react";
import type { JobView, PropertyView, UiCommand } from "@gen/spec";
import { useHud } from "../../context";
import { useScreen } from "../../screenText";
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
  const line = useScreen().job;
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
            <p className="gx-city-step">{line}</p>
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
