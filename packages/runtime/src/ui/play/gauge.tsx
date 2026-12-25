import type { ReactElement } from "react";
import type { HudGauge } from "@gen/spec";

export interface GaugeProps {
  form: HudGauge;
  fill: number;
  text?: string;
  of?: string;
  units?: { n: number; of: number };
}

const CELLS = 10;
const TICKS = 27;
const SWEEP = 270;
const WAVE_STEPS = 9;
const clamp = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

export function polar(angle: number, r: number, c = 50): [number, number] {
  const a = ((angle - 90) * Math.PI) / 180;
  return [c + Math.cos(a) * r, c + Math.sin(a) * r];
}

export function arc(from: number, to: number, r: number): string {
  const [x1, y1] = polar(from, r);
  const [x2, y2] = polar(to, r);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function wavePath(fill: number): string {
  const f = clamp(fill);
  const tall = 4 + f * 15;
  let d = "M0 22";
  for (let i = 0; i < WAVE_STEPS; i++) {
    const x = i * 20;
    const beat = i % 3 === 1;
    d += beat
      ? `L${x + 4} 22L${x + 7} ${(22 - tall * 0.3).toFixed(1)}L${x + 10} ${(22 + tall * 0.35).toFixed(1)}L${x + 12} ${(22 - tall).toFixed(1)}L${x + 15} ${(22 + tall * 0.75).toFixed(1)}L${x + 17} 22L${x + 20} 22`
      : `L${x + 20} 22`;
  }
  return d;
}

function Dial({ fill, text }: { fill: number; text: string | undefined }): ReactElement {
  const at = -SWEEP / 2 + SWEEP * fill;
  const [nx, ny] = polar(at, 33);
  const [bx, by] = polar(at + 180, 7);
  return (
    <svg className="gz-dial" viewBox="0 0 100 100" aria-hidden>
      <circle className="gz-face" cx="50" cy="50" r="47" />
      <path className="gz-back" d={arc(-SWEEP / 2, SWEEP / 2, 41)} />
      <path className="gz-danger" d={arc(-SWEEP / 2, -SWEEP / 2 + SWEEP * 0.25, 41)} />
      {Array.from({ length: TICKS + 1 }, (_, i) => {
        const a = -SWEEP / 2 + (SWEEP / TICKS) * i;
        const long = i % 9 === 0;
        const [x1, y1] = polar(a, 38);
        const [x2, y2] = polar(a, long ? 29 : 34);
        return <line key={i} className={`gz-tick${long ? " is-long" : ""}`} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      <line className="gz-needle" x1={bx} y1={by} x2={nx} y2={ny} />
      <circle className="gz-hub" cx="50" cy="50" r="4.4" />
      {text ? <text className="gz-text gk-num" x="50" y="83" textAnchor="middle">{text}</text> : null}
    </svg>
  );
}

export function Gauge({ form, fill, text, of, units }: GaugeProps): ReactElement {
  const f = clamp(fill);
  const style = { ["--f" as string]: f.toFixed(3) };
  if (units && units.of <= CELLS + 2 && form !== "count") {
    return (
      <span className={`gz gz-units is-${form}`} style={style}>
        {Array.from({ length: units.of }, (_, i) => <i key={i} className={i < units.n ? "is-on" : i === units.n ? "is-next" : ""} />)}
      </span>
    );
  }
  switch (form) {
    case "dial":
      return <span className="gz is-dial" style={style}><Dial fill={f} text={text} /></span>;
    case "cells":
      return (
        <span className="gz is-cells" style={style}>
          <span className="gz-cells">{Array.from({ length: CELLS }, (_, i) => <i key={i} className={i < Math.ceil(f * CELLS - 1e-6) ? "is-on" : ""} />)}</span>
          {text ? <b className="gz-n gk-num">{text}</b> : null}
        </span>
      );
    case "pulse":
      return (
        <span className="gz is-pulse" style={style}>
          <svg className="gz-wave" viewBox="0 0 180 44" preserveAspectRatio="none" aria-hidden>
            <path className="gz-back" d="M0 22H180" />
            <path className="gz-line" d={wavePath(f)} />
          </svg>
          {text ? <b className="gz-n gk-num">{text}</b> : null}
        </span>
      );
    case "column":
      return (
        <span className="gz is-column" style={style}>
          <span className="gz-tube"><i className="gz-level" />{[25, 50, 75].map((t) => <i key={t} className="gz-mark" style={{ bottom: `${t}%` }} />)}</span>
          {text ? <b className="gz-n gk-num">{text}</b> : null}
        </span>
      );
    case "thread":
      return (
        <span className="gz is-thread" style={style}>
          <span className="gz-string"><i className="gz-run" /><i className="gz-knot" /></span>
          {text ? <b className="gz-n gk-num">{text}</b> : null}
        </span>
      );
    case "count":
      return (
        <span className="gz is-count" style={style}>
          <b className="gz-big gk-num">{text ?? Math.round(f * 100)}</b>
          {of ? <span className="gz-of gk-num">{of}</span> : null}
        </span>
      );
    default:
      return (
        <span className="gz is-bar" style={style}>
          <span className="gz-track"><i className="gz-trail" /><i className="gz-fill" /></span>
          {text ? <b className="gz-n gk-num">{text}</b> : null}
        </span>
      );
  }
}
