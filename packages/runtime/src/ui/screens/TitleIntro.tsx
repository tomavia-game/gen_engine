import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import type { GameSpec } from "@gen/spec";
import { useHud } from "../context";
import { resolveAssetId, resolveSlot } from "../assets";
import { useNavHandler } from "../nav";
import { ConfirmPrompt, Glyph } from "../Glyph";
import { TitleArt } from "./TitleArt";
import { useDirector } from "../screenText";
import { UI_ATTR } from "../../input/dom";
import { MadeTitle } from "../kits/made/MadeTitle";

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

export const PERMADEATH_NOTE = "You have one life. If you lose it, you start again from the beginning.";
export const RUNS_NOTE = "You have one life. If you lose it, you start again from the beginning, and the rooms and enemies are different.";

export function startPlace(spec: GameSpec): string {
  return (spec.regions.find((r) => r.id === spec.start) ?? spec.regions[0])?.name ?? "";
}

export function TitleScreen({ active }: { active: boolean }): ReactElement {
  const { spec, send, sound, kit } = useHud();
  const goal = useDirector().opening().goal;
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
  const synopsis = spec.meta.synopsis && goal !== spec.meta.synopsis.trim() ? <p key="syn" className="gx-title-syn">{spec.meta.synopsis}</p> : null;
  const once = spec.lose.death === "permadeath" ? <p key="once" className="gx-title-syn" data-gx-permadeath="">{spec.meta.runs ? RUNS_NOTE : PERMADEATH_NOTE}</p> : null;
  const prompt = (
    <button type="button" className="gx-prompt" data-gx-autofocus onClick={(e) => { e.stopPropagation(); start(); }}>
      <span><ConfirmPrompt text="to start" /></span>
    </button>
  );
  const motif = kit?.design?.motif;
  if (motif) {
    return (
      <div className="gx-screen gx-title" {...{ [UI_ATTR]: "" }} onClick={start} role="dialog" aria-label={spec.meta.title}>
        <TitleBackdrop />
        <div className="gx-title-shade" />
        <MadeTitle motif={motif} parts={{ name: spec.meta.title, tag: spec.meta.tagline, goal, notes: [synopsis, once].filter(Boolean), prompt, art: <TitleBackdrop />, place: startPlace(spec) }} />
      </div>
    );
  }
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
        {synopsis}
        {once}
        {prompt}
      </div>
    </div>
  );
}

export function IntroScreen({ active }: { active: boolean }): ReactElement {
  const { send, sound } = useHud();
  const director = useDirector();
  const lines = useMemo(() => director.opening().intro, [director]);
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
          <ConfirmPrompt text={i + 1 >= lines.length ? "to play" : "to continue"} />
        </span>
      </div>
      <button type="button" className="gx-btn gx-skip" onClick={(e) => { e.stopPropagation(); finish(); }}>
        Skip <Glyph action="back" />
      </button>
    </div>
  );
}
