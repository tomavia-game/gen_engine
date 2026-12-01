/** The in-play overlay: layout of every widget around the edges of the screen. */
import type { ReactElement } from "react";
import { useHud } from "../context";
import { Icon } from "../icons";
import { UI_ATTR } from "../../input/dom";
import { Counters, Health, XpBar } from "./Status";
import { AbilitySlots, BossBar, InteractPrompt, QuestTracker, WaveAndTimer } from "./Widgets";
import { Banners, Bark, HintView, Toasts } from "./NoticeViews";

export function PauseButton({ onClick }: { onClick(): void }): ReactElement {
  return (
    <button type="button" className="gx-btn gx-pausebtn" {...{ [UI_ATTR]: "" }} aria-label="Pause" onClick={onClick}>
      <Icon name="pause" />
    </button>
  );
}

/**
 * `quiet` keeps only status (health, counters, quests) for when a dialogue,
 * shop or level-up panel is open over play.
 */
export function PlayHud({ quiet, onPause }: { quiet?: boolean; onPause(): void }): ReactElement {
  const { kind, state } = useHud();
  const transition = state.mode === "transition";
  return (
    <>
      <div className="gx-tl">
        <Health />
        <XpBar />
        <Counters />
        {!quiet ? <Toasts /> : null}
      </div>
      <div className="gx-tr">
        <QuestTracker />
        {!quiet && !transition ? <PauseButton onClick={onPause} /> : null}
      </div>
      {!quiet && !transition ? (
        <>
          <div className="gx-tc">
            <WaveAndTimer />
            <HintView />
          </div>
          <Banners />
          <div className="gx-bc">
            <InteractPrompt />
            <Bark />
            <BossBar />
          </div>
          {kind !== "touch" ? <div className="gx-br"><AbilitySlots /></div> : null}
        </>
      ) : null}
    </>
  );
}
