/**
 * M1 story: the call card, the act banner and chip, the notice meter and the tail gauge
 * (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of `state.open`
 * (`act`, `call`, `stealth`) and renders nothing when that part is absent, so a game
 * without acts, calls or stealth shows nothing new.
 *
 * - Call card: who calls and what they say (model text, shown as written), with a
 *   control that puts it away (`call_dismiss`). The sim holds calls while a dialogue,
 *   menu or cutscene has the screen, so the card never covers one.
 * - Act banner: the act's number, title and intro, shown while its card (pushed from the
 *   sim's `act` event, ui/open/status.ts) has its turn in the notice queue, so it never
 *   shares the screen with the goal card (#29). While the map or the pause menu is open
 *   (`quiet` or paused), a small "Act 2 of 3".
 * - Notice meter: how close the most suspicious watcher is to spotting the player,
 *   and whether the player is sneaking.
 * - Tail gauge: the distance to the target against the band to keep, and the lost timer.
 */
import { useEffect, type ReactElement } from "react";
import type { OpenView, StealthView } from "@gen/spec";
import { useHud } from "../../context";
import { UI_ATTR } from "../../../input/dom";
import { STORY_CSS } from "./storyStyles";

const uiAttr = { [UI_ATTR]: "" };
const STYLE_ID = "gx-ow-story-css";

function useStoryStyles(): void {
  useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
    const el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = STORY_CSS;
    document.head.appendChild(el);
  }, []);
}

export function StoryHud({ quiet }: { quiet: boolean }): ReactElement | null {
  useStoryStyles();
  const { state, paused, notices } = useHud();
  const open = state.open;
  if (!open) return null;
  const covered = quiet || paused;
  // #29: the banner is the act's card in the notice queue (ui/open/status.ts), so it takes its turn after the goal card.
  const card = notices.held ? undefined : notices.visible("major")[0];
  if (!covered && card?.kind === "act") {
    return (
      <div className="gx-ow-actbanner" role="status" key={card.id}>
        <span className="gx-ow-actn">{card.sub}</span>
        <span className="gx-ow-acttitle">{card.title}</span>
        {card.body ? <span className="gx-ow-actintro">{card.body}</span> : null}
      </div>
    );
  }
  // A playthrough found the chip drawn over an open dialogue: both sit at the bottom centre, and the talk is what matters there.
  if (state.mode === "dialogue" || state.dialogue) return null;
  return open.act ? <ActLayer act={open.act} covered={covered} /> : null;
}

/** The call card, in the flesh HUD's top-centre column (G2: index.tsx lays the columns out). */
export function StoryCall({ quiet }: { quiet: boolean }): ReactElement | null {
  useStoryStyles();
  const { state, paused } = useHud();
  const call = state.open?.call;
  return !quiet && !paused && call ? <CallCard call={call} /> : null;
}

/** The notice meter and the tail gauge, in the flesh HUD's bottom-centre column. */
export function StoryStealth({ quiet }: { quiet: boolean }): ReactElement | null {
  useStoryStyles();
  const { state, paused } = useHud();
  const s = state.open?.stealth;
  return !quiet && !paused && s ? <StealthLayer s={s} /> : null;
}

function ActLayer({ act, covered }: { act: NonNullable<OpenView["act"]>; covered: boolean }): ReactElement | null {
  if (covered) return <div className="gx-ow-actchip" aria-label={`Act ${act.n} of ${act.of}`}>Act {act.n} of {act.of}</div>;
  return null;
}

function CallCard({ call }: { call: NonNullable<OpenView["call"]> }): ReactElement {
  const { send, sound } = useHud();
  return (
    <div className="gx-panel gx-ow-call" role="status" aria-live="polite" {...uiAttr}>
      <div className="gx-ow-callhead">
        <span className="gx-ow-callicon" aria-hidden="true">&#9742;</span>
        <span className="gx-ow-callname">{call.name}</span>
        <button type="button" className="gx-btn gx-ow-calldismiss" aria-label="Put the call away"
          onClick={() => { sound("ui_back"); send({ type: "call_dismiss" }); }}>Hang up</button>
      </div>
      <p className="gx-ow-calltext">{call.text}</p>
    </div>
  );
}

/** What the notice meter says, plainly. */
export function noticeLabel(s: StealthView): string {
  if (s.notice >= 0.66) return "Almost spotted";
  if (s.notice > 0.02) return "Someone is noticing you";
  return s.sneaking ? "Sneaking, unseen" : "Unseen";
}

/** What the tail gauge says, plainly. */
export function tailLabel(s: StealthView): string {
  if (s.tail === undefined) return "";
  if (s.tail < 0) return "Too close";
  if (s.tail > 0) return "Falling behind";
  return "Good distance";
}

function StealthLayer({ s }: { s: StealthView }): ReactElement | null {
  const showMeter = s.sneaking || s.notice > 0 || (s.watchers?.length ?? 0) > 0 || s.tail !== undefined;
  if (!showMeter) return null;
  const pct = Math.round(Math.max(0, Math.min(1, s.notice)) * 100);
  return (
    <div className="gx-ow-stealth" role="status">
      <div className={`gx-ow-notice${s.notice >= 0.66 ? " is-high" : ""}`}>
        <span className="gx-ow-noticelabel">{noticeLabel(s)}</span>
        <span className="gx-ow-bar" aria-label={`Noticed ${pct}%`}><i style={{ width: `${pct}%` }} /></span>
      </div>
      {s.tail !== undefined ? <TailGauge s={s} /> : null}
    </div>
  );
}

function TailGauge({ s }: { s: StealthView }): ReactElement {
  const near = s.near ?? 0;
  const far = s.far ?? 1;
  const span = Math.max(1, far * 1.25);
  const at = (d: number) => `${Math.round(Math.max(0, Math.min(1, d / span)) * 100)}%`;
  const lost = Math.max(0, Math.min(1, s.lost ?? 0));
  const cls = s.tail! < 0 ? " is-close" : s.tail! > 0 ? " is-far" : "";
  return (
    <div className={`gx-ow-tail${cls}`}>
      <span className="gx-ow-noticelabel">{tailLabel(s)}</span>
      <span className="gx-ow-tailtrack" aria-label={`${Math.round(s.dist ?? 0)} tiles away; keep between ${Math.round(near)} and ${Math.round(far)}`}>
        <span className="gx-ow-tailband" style={{ left: at(near), width: `calc(${at(far)} - ${at(near)})` }} />
        <span className="gx-ow-taildot" style={{ left: at(s.dist ?? 0) }} />
      </span>
      {lost > 0 ? <span className="gx-ow-bar is-lost" aria-label={`Losing them: ${Math.round(lost * 100)}%`}><i style={{ width: `${Math.round(lost * 100)}%` }} /></span> : null}
    </div>
  );
}
