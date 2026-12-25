import { useEffect, useInsertionEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { UI_ATTR } from "../../input/dom";
import { useDirector } from "../screenText";
import { TitleBackdrop, TitleScreen, startPlace } from "../screens/TitleIntro";
import { MadeTitle } from "../kits/made/MadeTitle";
import { OwIcon } from "./icons";
import { injectOpenStyles } from "./styles";

const navAttr = { [NAV_ATTR]: "" };

export function agoText(then: number, now: number): string {
  const s = Math.max(0, (now - then) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return m === 1 ? "a minute ago" : `${m} minutes ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? "an hour ago" : `${h} hours ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function ContinueMenu({ active, save }: { active: boolean; save: { label: string; savedAt: number } }): ReactElement {
  const { spec, send, sound, saves, kit } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const [ask, setAsk] = useState(false);
  const [failed, setFailed] = useState(false);
  const sent = useRef(false);
  const goal = useDirector().opening().goal;
  const cont = () => {
    if (sent.current) return;
    sound("ui_select");
    if (saves?.continueGame()) sent.current = true;
    else setFailed(true);
  };
  const fresh = () => {
    if (sent.current) return;
    sent.current = true;
    sound("ui_select");
    send({ type: "start" });
  };
  useMenu(ref, { active, guardMs: 300, onBack: ask ? () => setAsk(false) : undefined, onMove: () => sound("ui_move") });
  useEffect(() => {
    if (active) ref.current?.querySelector<HTMLElement>("[data-gx-autofocus]")?.focus({ preventScroll: true });
  }, [ask, active]);
  const menu = !ask ? (
    <div className="gx-ow-titlemenu" key="main">
      <button type="button" className="gx-btn gx-ow-tbtn gx-ow-primary" data-gx-autofocus {...navAttr} onClick={cont}>
        <span className="gx-ow-tbtn-t"><OwIcon name="retry" />Continue</span>
        <span className="gx-ow-tbtn-d">{save.label || "Your saved game"} · saved {agoText(save.savedAt, Date.now())}</span>
      </button>
      <button type="button" className="gx-btn gx-ow-tbtn" {...navAttr} onClick={() => { sound("ui_move"); setAsk(true); }}>
        <span className="gx-ow-tbtn-t"><OwIcon name="plus" />New game</span>
        <span className="gx-ow-tbtn-d">Start again from the beginning</span>
      </button>
      {failed ? <p className="gx-ow-titlenote" role="alert">This save could not be loaded. Start a new game instead.</p> : null}
    </div>
  ) : (
    <div className="gx-ow-titlemenu" key="ask" role="alertdialog" aria-label="Start a new game?">
      <p className="gx-ow-titlenote">Start a new game? Your saved game ({save.label || "the one above"}) is replaced the next time this game saves.</p>
      <button type="button" className="gx-btn gx-ow-tbtn" data-gx-autofocus {...navAttr} onClick={fresh}>
        <span className="gx-ow-tbtn-t">Yes, start a new game</span>
      </button>
      <button type="button" className="gx-btn gx-ow-tbtn" {...navAttr} onClick={() => { sound("ui_back"); setAsk(false); }}>
        <span className="gx-ow-tbtn-t">No, go back <Glyph action="back" /></span>
      </button>
    </div>
  );
  const motif = kit?.design?.motif;
  if (motif) {
    return (
      <div className="gx-screen gx-title" {...{ [UI_ATTR]: "" }} role="dialog" aria-label={spec.meta.title} style={{ cursor: "default" }}>
        <TitleBackdrop />
        <div className="gx-title-shade" />
        <div className="mt-host" ref={ref}>
          <MadeTitle motif={motif} parts={{ name: spec.meta.title, tag: spec.meta.tagline, goal, notes: [], prompt: menu, art: <TitleBackdrop />, place: startPlace(spec) }} />
        </div>
      </div>
    );
  }
  return (
    <div className="gx-screen gx-title" {...{ [UI_ATTR]: "" }} role="dialog" aria-label={spec.meta.title} style={{ cursor: "default" }}>
      <TitleBackdrop />
      <div className="gx-title-shade" />
      <div className="gx-title-body" ref={ref}>
        <h1 className="gx-title-name gx-display">{spec.meta.title}</h1>
        {spec.meta.tagline ? <p className="gx-title-tag">{spec.meta.tagline}</p> : null}
        {goal ? <p className="gx-title-goal"><span className="gx-title-goal-k">Your goal</span><span>{goal}</span></p> : null}
        {menu}
      </div>
    </div>
  );
}

export function OpenTitle({ active }: { active: boolean }): ReactElement {
  const { saves } = useHud();
  useInsertionEffect(() => injectOpenStyles(), []);
  const save = useMemo(() => saves?.peek() ?? null, [saves]);
  if (!save) return <TitleScreen active={active} />;
  return <ContinueMenu active={active} save={save} />;
}
