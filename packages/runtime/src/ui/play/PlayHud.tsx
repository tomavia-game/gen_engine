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
import { PowerMeter } from "./Power";
import { ShapeStrip } from "../shape/ShapeStrip";

export function PauseButton({ onClick }: { onClick(): void }): ReactElement {
  return (
    <button type="button" className="gx-btn gx-pausebtn" {...{ [UI_ATTR]: "" }} aria-label="Pause" onClick={onClick}>
      <Icon name="pause" />
    </button>
  );
}

export function HelpButton(): ReactElement {
  const { openHelp, kind } = useHud();
  return (
    <button type="button" className="gx-btn gx-pausebtn gx-helpbtn" {...{ [UI_ATTR]: "" }} aria-label="Help" title="Help" onClick={openHelp}>
      <Icon name="help" />
      {kind !== "touch" ? <span className="gx-helpbtn-key"><HelpGlyph /></span> : null}
    </button>
  );
}

export function PlayHud({ quiet, onPause }: { quiet?: boolean; onPause(): void }): ReactElement {
  const { kind, state, view } = useHud();
  const transition = state.mode === "transition";
  const bossTop = bossSlot(view, kind, !!state.open) === "top";
  return (
    <>
      {!quiet && !transition ? <Waypoint /> : null}
      {!quiet && !transition ? <WaveMarkers /> : null}
      {state.open ? <OpenHud quiet={!!quiet || transition} /> : null}
      <div className="gx-tl">
        <Health />
        <PowerMeter form="bar" />
        <XpBar />
        <Counters />
        {!quiet && !state.open ? <Toasts /> : null}
      </div>
      <div className="gx-tr">
        <QuestTracker />
        <ShapeStrip />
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
