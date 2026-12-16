/** Title card and the opening lines. */
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { useHud } from "../context";
import { resolveAssetId, resolveSlot } from "../assets";
import { useNavHandler } from "../nav";
import { ConfirmPrompt, Glyph } from "../Glyph";
import { TitleArt } from "./TitleArt";
import { goalText, introLines } from "../objectives";
import { UI_ATTR } from "../../input/dom";

export function TitleBackdrop({ dim }: { dim?: boolean }): ReactElement {
  const { assets, spec } = useHud();
  const img = resolveSlot(assets, "titlecard") ?? resolveAssetId(assets, spec.look.titleCard);
  const [failed, setFailed] = useState(false);
  const style = dim ? { filter: "blur(6px) brightness(.55)", transform: "scale(1.04)" } : undefined;
  if (img && !failed) {
    return <img className="gx-title-art" src={img.url} alt="" style={style} onError={() => setFailed(true)} draggable={false} />;
  }
  return <TitleArt spec={spec} className="gx-title-art" />;
}

/** Said on the title screen of a game with permadeath. */
export const PERMADEATH_NOTE = "One life: if you fall, the run ends and starts over from the beginning.";
/** #220: the same for a game with run worlds (meta.runs): the next run is played in another of its proven worlds. */
export const RUNS_NOTE = "One life: if you fall, the run starts over from the beginning in rebuilt rooms with other foes.";

export function TitleScreen({ active }: { active: boolean }): ReactElement {
  const { spec, send, sound } = useHud();
  const goal = goalText(spec);
  const sent = useRef(false);
  const start = () => {
    if (sent.current) return;
    sent.current = true;
    sound("ui_select");
    send({ type: "start" });
  };
  useNavHandler((n) => {
    if (n === "confirm" || n === "pause") start();
    return true;
  }, active);
  return (
    <div className="gx-screen gx-title" {...{ [UI_ATTR]: "" }} onClick={start} role="dialog" aria-label={spec.meta.title}>
      <TitleBackdrop />
      <div className="gx-title-shade" />
      <div className="gx-title-body">
        <h1 className="gx-title-name gx-display">{spec.meta.title}</h1>
        {spec.meta.tagline ? <p className="gx-title-tag">{spec.meta.tagline}</p> : null}
        {goal ? (
          <p className="gx-title-goal"><span className="gx-title-goal-k">Your goal</span><span>{goal}</span></p>
        ) : null}
        {/* The synopsis is the goal's fallback; show it only when it is not already standing in for it. */}
        {spec.meta.synopsis && goal !== spec.meta.synopsis.trim() ? <p className="gx-title-syn">{spec.meta.synopsis}</p> : null}
        {/* Permadeath is the creator's choice; the player hears it before starting. */}
        {spec.lose.death === "permadeath" ? <p className="gx-title-syn" data-gx-permadeath="">{spec.meta.runs ? RUNS_NOTE : PERMADEATH_NOTE}</p> : null}
        <button type="button" className="gx-prompt" data-gx-autofocus onClick={(e) => { e.stopPropagation(); start(); }}>
          <span><ConfirmPrompt text="to begin" /></span>
        </button>
      </div>
    </div>
  );
}

export function IntroScreen({ active }: { active: boolean }): ReactElement {
  const { spec, send, sound } = useHud();
  const lines = useMemo(() => introLines(spec), [spec]);
  const [i, setI] = useState(0);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    send({ type: "start" });
  };
  const next = () => {
    if (i + 1 >= lines.length) finish();
    else {
      sound("ui_move");
      setI(i + 1);
    }
  };
  useEffect(() => {
    if (lines.length === 0) finish();
  }, [lines.length]);
  useNavHandler((n) => {
    if (n === "confirm") next();
    else if (n === "back" || n === "pause") finish();
    return true;
  }, active);
  return (
    <div className="gx-screen gx-intro" {...{ [UI_ATTR]: "" }} onClick={next} role="dialog" aria-label="Story">
      <TitleBackdrop dim />
      <div className="gx-title-shade" style={{ background: "rgba(0,0,0,.55)" }} />
      <p key={i} className="gx-intro-line" aria-live="polite" style={{ position: "relative" }}>{lines[i] ?? ""}</p>
      <div className="gx-intro-foot">
        <span className="gx-dots" aria-hidden>{lines.map((_, k) => <i key={k} className={k <= i ? "is-on" : ""} />)}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: ".4em" }}>
          <ConfirmPrompt text={i + 1 >= lines.length ? "to start" : "to continue"} />
        </span>
      </div>
      <button type="button" className="gx-btn gx-skip" onClick={(e) => { e.stopPropagation(); finish(); }}>
        Skip <Glyph action="back" />
      </button>
    </div>
  );
}
