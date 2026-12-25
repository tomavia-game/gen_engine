import { useEffect, useRef, type ReactElement } from "react";
import { controlKind } from "@gen/spec";
import { UI_ATTR } from "../../input/dom";
import { useHud } from "../context";
import { Icon, type IconName } from "../icons";
import { formatTime } from "../labels";
import { boardKeyLabel, digitIndex } from "./keys";
import { BOARD_NAME, HEIST_STEP, HEIST_STEPS, buildOffer, clockLeft, cluesShort, heartFill, momentAt, wayShown, type CaseView, type ClockView, type HeistView, type HoldView } from "./words";

const uiAttr = { [UI_ATTR]: "" };
const SHAPE_ICON: Record<string, IconName> = { heist: "plan", clock: "clock", case: "eye", hold: "wall" };
const LATE = 30;

function HeistStrip({ v }: { v: HeistView }): ReactElement {
  const at = HEIST_STEPS.indexOf(v.step);
  const found = v.intel.filter((i) => i.found).length;
  const way = wayShown(v);
  return (
    <>
      <span className="sh-line"><b>{HEIST_STEP[v.step]}</b>{v.trouble ? <em className="sh-alert">Trouble</em> : null}</span>
      <span className="sh-steps" role="img" aria-label={`Step ${at + 1} of ${HEIST_STEPS.length}`}>{HEIST_STEPS.map((s, i) => <i key={s} className={i < at ? "is-done" : i === at ? "is-at" : ""} />)}</span>
      {v.step === "scout" || v.step === "choose"
        ? v.intel.length ? <span className="sh-small">{found} of {v.intel.length} things learned</span> : null
        : way ? <span className="sh-small">{v.step === "out" && !way.chosen ? "Way out: " : ""}{way.name}</span> : null}
    </>
  );
}

export function MomentLine({ v }: { v: ClockView }): ReactElement {
  return (
    <span className="sh-day" style={{ ["--t" as string]: (v.of > 0 ? Math.min(1, v.t / v.of) : 0).toFixed(3) }} aria-hidden>
      <i className="sh-day-run" />
      {v.moments.map((m) => <i key={m.id} className={`sh-day-mark is-${m.state}${v.next?.id === m.id ? " is-next" : ""}`} style={{ left: `${momentAt(v, m.at) * 100}%` }} />)}
      <i className="sh-day-now" />
    </span>
  );
}

function ClockStrip({ v }: { v: ClockView }): ReactElement {
  const left = clockLeft(v);
  return (
    <>
      <span className="sh-line">
        <b className={`gk-num sh-time${left < LATE ? " is-low" : ""}`} role="timer" aria-label={`${formatTime(left)} left. ${v.what}`}>{formatTime(left)}</b>
        <span className="sh-what">{v.what}{v.mode === "loop" ? <small> Day {v.round}</small> : null}</span>
      </span>
      <MomentLine v={v} />
      {v.next ? <span className="sh-small sh-next"><span>{v.next.name}</span><b className="gk-num">{formatTime(v.next.in)}</b></span> : null}
    </>
  );
}

function CaseStrip({ v }: { v: CaseView }): ReactElement {
  const short = cluesShort(v);
  const named = v.suspects.find((s) => s.npc === v.named);
  return (
    <>
      <span className="sh-line"><b className="gk-num">{v.clues.length}</b><span className="sh-what">{v.clues.length === 1 ? "clue" : "clues"}</span></span>
      <span className="sh-small">{named ? `You named ${named.name}` : v.ready ? <em className="sh-ready">You can name somebody</em> : short ? `${short} more before you can name anybody` : "Keep looking"}</span>
    </>
  );
}

function HoldStrip({ v }: { v: HoldView }): ReactElement {
  const f = heartFill(v);
  return (
    <>
      <span className="sh-line">
        <b>Round <span className="gk-num">{v.round}</span><small className="gk-num">/{v.of}</small></b>
        <span className="sh-what">{v.state === "build" ? <>They come in <b className="gk-num">{formatTime(v.left)}</b></> : v.state === "attack" ? v.left > 0 ? <><b className="gk-num">{Math.ceil(v.left)}</b> left</> : "Under attack" : "It held"}</span>
      </span>
      <span className={`sh-heart${f <= 0.3 ? " is-low" : ""}`} role="img" aria-label={`Heart ${Math.round(f * 100)} percent`}><i style={{ width: `${f * 100}%` }} /></span>
      <span className="sh-small"><Icon name="wall" /> <b className="gk-num">{v.material}</b> to build with</span>
    </>
  );
}

export function ShapeStrip(): ReactElement | null {
  const { state, spec, kind, openBoard, send, sound } = useHud();
  const v = state.shape;
  if (!v) return null;
  const waiting = v.kind === "hold" && v.state === "build" && state.mode === "playing";
  return (
    <div className="sh-strip" data-shape={v.kind} data-step={v.kind === "heist" ? v.step : v.kind === "hold" ? v.state : v.kind === "case" && v.ready ? "ready" : undefined}>
      <button type="button" className="sh-open" {...uiAttr} onClick={() => openBoard?.()} aria-label={`Open ${BOARD_NAME[v.kind].toLowerCase()}`}>
        <span className="sh-mark"><Icon name={SHAPE_ICON[v.kind] ?? "plan"} /></span>
        <span className="sh-body">
          {v.kind === "heist" ? <HeistStrip v={v} /> : v.kind === "clock" ? <ClockStrip v={v} /> : v.kind === "case" ? <CaseStrip v={v} /> : <HoldStrip v={v} />}
        </span>
        {kind === "keyboard" ? <span className="sh-key"><span className="gx-key">{boardKeyLabel(controlKind(spec))}</span></span> : null}
      </button>
      {waiting ? (
        <button type="button" className="sh-go" {...uiAttr} onClick={() => { sound("ui_select"); send({ type: "begin_round" }); }}>Start now</button>
      ) : null}
    </div>
  );
}

export function BuildMenu(): ReactElement | null {
  const { state, send, sound, paused } = useHud();
  const v = state.shape?.kind === "hold" ? state.shape : null;
  const live = !!v && !!v.at && v.menu.length > 0 && state.mode === "playing" && !paused;
  const pick = (i: number) => {
    const o = v?.menu[i];
    if (!v || !o) return;
    sound(o.can ? "ui_select" : "ui_back");
    if (o.can) send({ type: "raise", pad: v.at, build: o.build });
  };
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    if (!live) return;
    const onKey = (e: KeyboardEvent) => {
      const i = digitIndex(e);
      if (i < 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      pickRef.current(i);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [live]);
  if (!v || !live) return null;
  const pad = v.pads.find((p) => p.id === v.at);
  return (
    <div className="sh-build" data-state={v.state} data-gx-avoid="" role="group" aria-label="Build here">
      <span className="sh-build-k">{pad?.built ? "Build something else here" : "Build here"}</span>
      <div className="sh-build-list">
        {v.menu.map((o) => ({ o, said: buildOffer(v, o) })).map(({ o, said }, i) => (
          <button key={o.build} type="button" className="sh-build-item" {...uiAttr} aria-disabled={!o.can} onClick={() => pick(i)} title={o.desc}>
            <span className="sh-build-n gk-num">{i + 1}</span>
            <span className="sh-build-t"><b>{said.name}</b><small>{o.desc}</small></span>
            <span className={`sh-build-c gk-num${said.whole ? " is-whole" : ""}`}>{said.cost}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
