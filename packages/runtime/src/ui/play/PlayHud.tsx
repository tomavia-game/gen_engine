/** The in-play overlay: layout of every widget around the edges of the screen. */
import type { ReactElement } from "react";
import { useHud } from "../context";
import { Icon } from "../icons";
import { UI_ATTR } from "../../input/dom";
import { Counters, Health, XpBar } from "./Status";
import { AbilitySlots, BossBar, InteractPrompt, QuestTracker, WaveAndTimer } from "./Widgets";
import { Banners, Bark, HintView, Toasts } from "./NoticeViews";
import { Waypoint } from "./Waypoint";
import { WaveMarkers } from "./WaveMarkers";
import { HelpGlyph } from "../HelpGlyph";
import { OpenHud } from "../open";
import { bossSlot } from "./layout";

export function PauseButton({ onClick }: { onClick(): void }): ReactElement {
  return (
    <button type="button" className="gx-btn gx-pausebtn" {...{ [UI_ATTR]: "" }} aria-label="Pause" onClick={onClick}>
      <Icon name="pause" />
    </button>
  );
}

/** Opens "What now?". Shown on every device: it is the touch way in, and a visible reminder elsewhere. */
export function HelpButton(): ReactElement {
  const { openHelp, kind } = useHud();
  return (
    <button type="button" className="gx-btn gx-pausebtn gx-helpbtn" {...{ [UI_ATTR]: "" }} aria-label="What now?" title="What now?" onClick={openHelp}>
      <Icon name="help" />
      {kind !== "touch" ? <span className="gx-helpbtn-key"><HelpGlyph /></span> : null}
    </button>
  );
}

/**
 * `quiet` keeps only status (health, counters, quests) for when a dialogue,
 * shop or level-up panel is open over play.
 */
export function PlayHud({ quiet, onPause }: { quiet?: boolean; onPause(): void }): ReactElement {
  const { kind, state, view } = useHud();
  const transition = state.mode === "transition";
  // #126: in side view the boss bar and its caption go to the top centre (play/layout.ts).
  const bossTop = bossSlot(view, kind, !!state.open) === "top";
  return (
    <>
      {!quiet && !transition ? <Waypoint /> : null}
      {!quiet && !transition ? <WaveMarkers /> : null}
      {state.open ? <OpenHud quiet={!!quiet || transition} /> : null}
      <div className="gx-tl">
        <Health />
        <XpBar />
        <Counters />
        {/* #140: an open world's toasts head its status column (ui/open/flesh), above the chips. */}
        {!quiet && !state.open ? <Toasts /> : null}
      </div>
      <div className="gx-tr">
        <QuestTracker />
        {!quiet && !transition ? (
          <div className="gx-trbtns">
            <PauseButton onClick={onPause} />
            <HelpButton />
          </div>
        ) : null}
      </div>
      {!quiet && !transition ? (
        <>
          <div className={`gx-tc${bossTop && state.boss ? " has-boss" : ""}`}>
            {bossTop ? <BossBar /> : null}
            {bossTop ? <Bark /> : null}
            <WaveAndTimer />
            <HintView />
          </div>
          <Banners />
          <div className="gx-bc">
            {!state.open ? <InteractPrompt /> : null}
            {!bossTop ? <Bark /> : null}
            {!bossTop ? <BossBar /> : null}
          </div>
          {kind !== "touch" ? <div className="gx-br"><AbilitySlots /></div> : null}
        </>
      ) : null}
    </>
  );
}
