/**
 * Mission cards over a frozen world: the offer (what, where, the first step, the time
 * limit, what fails it and the reward, before the player commits), the failure (why,
 * with Retry and Abandon), Abandon in "What now?" and the sleep screen.
 */
import { useRef, type ReactElement } from "react";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { UI_ATTR } from "../../input/dom";
import { MarkerBadge, OwIcon } from "./icons";
import { KIND_LABEL, activeMission, rewardParts } from "./missions";
import { clockText } from "./status";
import { ItemIcon } from "../play/Status";

const navAttr = { [NAV_ATTR]: "" };
const uiAttr = { [UI_ATTR]: "" };

export function OfferCard({ active }: { active: boolean }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const offer = state.open?.offer ?? null;
  const decline = () => {
    sound("ui_back");
    send({ type: "decline" });
  };
  useMenu(ref, { active: active && !!offer, onBack: decline, guardMs: 350, onMove: () => sound("ui_move") });
  if (!offer) return null;
  const rewards = rewardParts(spec, offer);
  const cur = offer.currency || spec.progression.currency;
  return (
    <div className="gx-screen gx-scrim" {...uiAttr}>
      <div className={`gx-panel gx-modal gx-ow-offer kind-${offer.kind}`} ref={ref} role="dialog" aria-label={`${KIND_LABEL[offer.kind]}: ${offer.title}`}>
        <div className="gx-ow-offer-top">
          <MarkerBadge icon={offer.kind} />
          <span className="gx-card-k">{KIND_LABEL[offer.kind]}</span>
          {offer.giver ? <span className="gx-ow-from">from {offer.giver}</span> : null}
        </div>
        <h2 className="gx-modal-title gx-display">{offer.title}</h2>
        {offer.desc ? <p className="gx-ow-desc">{offer.desc}</p> : null}
        {offer.first ? (
          <div className="gx-brief-first gx-ow-first"><b>First</b><span>{offer.first}</span></div>
        ) : null}
        {offer.timeText ? (
          <div className="gx-ow-reward gx-ow-timed"><b>Time</b><span>{offer.timeText}</span></div>
        ) : null}
        {offer.fails?.length ? (
          <div className="gx-ow-reward gx-ow-rules"><b>Fails if</b><span>{offer.fails.join(". ")}.</span></div>
        ) : null}
        {rewards.length ? (
          <div className="gx-ow-reward">
            <b>Reward</b>
            <span className="gx-ow-reward-list">
              {offer.reward > 0 && cur ? <span className="gx-ow-rchip is-money"><ItemIcon item={cur} />{rewards[0]}</span> : null}
              {(offer.reward > 0 && cur ? rewards.slice(1) : rewards).map((r) => <span key={r} className="gx-ow-rchip">{r}</span>)}
            </span>
          </div>
        ) : null}
        <div className="gx-ow-actions">
          <button type="button" className="gx-btn gx-ow-primary" data-gx-autofocus {...navAttr} onClick={() => { sound("ui_select"); send({ type: "accept" }); }}>
            Accept <Glyph action="confirm" />
          </button>
          <button type="button" className="gx-btn" {...navAttr} onClick={decline}>
            Not now <Glyph action="back" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function FailedCard({ active }: { active: boolean }): ReactElement | null {
  const { state, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const f = state.open?.failed ?? null;
  useMenu(ref, { active: active && !!f, guardMs: 600, onMove: () => sound("ui_move") });
  if (!f) return null;
  return (
    <div className="gx-screen gx-ow-failwrap" {...uiAttr}>
      <div className="gx-panel gx-modal gx-ow-failed" ref={ref} role="alertdialog" aria-label={`Mission failed: ${f.why}`}>
        <span className="gx-end-kicker gx-ow-failk">Mission failed</span>
        <h2 className="gx-modal-title gx-display">{f.title}</h2>
        <p className="gx-ow-why"><OwIcon name="warn" />{f.why}</p>
        <div className="gx-ow-choices">
          {f.canRetry ? (
            <button type="button" className="gx-btn gx-ow-choice gx-ow-primary" data-gx-autofocus {...navAttr} onClick={() => { sound("ui_select"); send({ type: "retry" }); }}>
              <span className="gx-ow-choice-t"><OwIcon name="retry" />Retry</span>
              <span className="gx-ow-choice-d">Start this step again from where it began.</span>
            </button>
          ) : null}
          <button type="button" className="gx-btn gx-ow-choice" {...navAttr} onClick={() => { sound("ui_back"); send({ type: "abandon" }); }}>
            <span className="gx-ow-choice-t"><OwIcon name="minus" />Abandon</span>
            <span className="gx-ow-choice-d">Give up for now. You can take it again from its marker on the map.</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Abandon in "What now?": a running mission can always be given up, not only from the failed card, so a stage
 * that cannot be finished never keeps the player (issue #1). It goes back on the map from its first step.
 */
export function AbandonMission({ onDone }: { onDone(): void }): ReactElement | null {
  const { state, send, sound } = useHud();
  const m = state.open && state.mode === "playing" ? activeMission(state) : null;
  if (!m) return null;
  return (
    <button type="button" className="gx-btn gx-ow-choice gx-ow-abandon" {...navAttr} onClick={() => { sound("ui_back"); send({ type: "abandon" }); onDone(); }}>
      <span className="gx-ow-choice-t"><OwIcon name="minus" />Abandon {m.title || "this mission"}</span>
      <span className="gx-ow-choice-d">Give up for now. You can take it again from its marker on the map.</span>
    </button>
  );
}

export function SleepScreen(): ReactElement {
  const { state } = useHud();
  const c = state.open?.clock;
  return (
    <div className="gx-screen gx-ow-sleep" {...uiAttr} role="status" aria-label="Sleeping until morning">
      <OwIcon name="zzz" className="gx-ow-zzz" />
      <p className="gx-display gx-ow-sleep-t">Sleeping until morning</p>
      {c ? <p className="gx-ow-sleep-c">{clockText(c.hour)} · Day {c.day}</p> : null}
      <p className="gx-ow-sleep-s">Your health comes back and the game saves when you wake.</p>
    </div>
  );
}
