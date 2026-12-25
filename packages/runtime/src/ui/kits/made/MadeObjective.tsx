import type { ReactElement, ReactNode } from "react";
import type { HudMotif } from "@gen/spec";
import { Crosses, Measure, Notch } from "./Dress";

export interface ObjectiveParts {
  kind: string;
  title: string;
  step: string;
  line: string;
  next: string;
  why: string;
  dist: string;
  timer: string;
  timerLow: boolean;
  count: { n: number; of: number; text: string } | null;
  fails: readonly string[];
  sides: readonly { key: string; line: string; count: string }[];
  more: ReactNode;
}

function Line({ p, bare }: { p: ObjectiveParts; bare?: boolean }): ReactElement | null {
  if (!p.line) return null;
  return <div className="gk-obj-line" key={p.line}><span>{p.line}</span>{p.dist && !bare ? <b className="gk-num gk-obj-dist">{p.dist}</b> : null}</div>;
}

const Dist = ({ p }: { p: ObjectiveParts }) => (p.dist ? <b className="gk-num gk-obj-dist">{p.dist}</b> : null);
const Timer = ({ p }: { p: ObjectiveParts }) => (p.timer ? <span className={`gk-num gk-obj-timer${p.timerLow ? " is-low" : ""}`} role="timer">{p.timer}</span> : null);

function Tail({ p }: { p: ObjectiveParts }): ReactElement {
  return (
    <>
      {p.next ? <div className="gk-obj-why gk-obj-next"><span className="gk-k">Next</span> {p.next}</div> : null}
      {p.why ? <div className="gk-obj-why">{p.why}</div> : null}
      {p.fails.length ? <ul className="gk-obj-fails" aria-label="Mission rules">{p.fails.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {p.sides.length ? <ul className="gk-obj-sides">{p.sides.map((s) => <li key={s.key}><span>{s.line}</span>{s.count ? <b className="gk-num">{s.count}</b> : null}</li>)}</ul> : null}
      {p.more ? <div className="gk-obj-more">{p.more}</div> : null}
    </>
  );
}

function Pips({ c, className }: { c: ObjectiveParts["count"]; className: string }): ReactElement | null {
  if (!c) return null;
  if (c.of > 12) return <span className={`${className} is-text gk-num`}>{c.text}</span>;
  return <span className={className} role="img" aria-label={c.text}>{Array.from({ length: c.of }, (_, i) => <i key={i} className={i < c.n ? "is-on" : ""} />)}</span>;
}

const SHAPES: Readonly<Record<HudMotif, (p: ObjectiveParts) => ReactElement>> = {
  instrument: (p) => (
    <div className="mo-panel">
      <div className="mo-lamp"><i /><span className="gk-k">{p.kind}</span><Timer p={p} /></div>
      <Line p={p} />
      <Pips c={p.count} className="mo-lights" />
      <Tail p={p} />
    </div>
  ),
  blueprint: (p) => (
    <div className="mo-sheet">
      <Crosses />
      <div className="mo-cells"><span className="gk-k">{p.kind}</span>{p.dist ? <span className="mo-scale"><Dist p={p} /><Measure side="top" /></span> : null}<Timer p={p} /></div>
      <Line p={p} bare />
      <Pips c={p.count} className="mo-boxes" />
      <Tail p={p} />
    </div>
  ),
  dossier: (p) => (
    <div className="mo-card">
      <span className="mo-tab gk-k">{p.title || p.kind}</span>
      <Line p={p} />
      <div className="mo-foot">{p.count ? <span className="mo-stamp gk-num">{p.count.text}</span> : null}<Timer p={p} /></div>
      <Tail p={p} />
    </div>
  ),
  signal: (p) => (
    <div className="mo-feed">
      <span className="mo-cursor" />
      <Line p={p} />
      <div className="mo-status">{p.count ? <span className="gk-num">{p.count.text}</span> : null}<Timer p={p} /></div>
      <Tail p={p} />
    </div>
  ),
  stencil: (p) => (
    <div className="mo-placard">
      <div className="mo-head"><b className="gk-k">{p.kind}</b><Dist p={p} /></div>
      <Line p={p} bare />
      {p.count ? <div className="mo-tally gk-num"><b>{p.count.n}</b><span>/{p.count.of}</span></div> : null}
      <Timer p={p} />
      <Tail p={p} />
    </div>
  ),
  ledger: (p) => (
    <div className="mo-page">
      <div className="mo-row is-main"><span className="mo-entry"><Line p={p} bare /></span><span className="mo-sum">{p.count ? <b className="gk-num">{p.count.text}</b> : <Dist p={p} />}</span></div>
      {p.timer ? <div className="mo-row"><span className="mo-entry">Time left</span><span className="mo-sum"><Timer p={p} /></span></div> : null}
      <Tail p={p} />
    </div>
  ),
  carved: (p) => (
    <div className="mo-slab">
      <Line p={p} bare />
      <Notch />
      <div className="mo-under"><Pips c={p.count} className="mo-cuts" /><Dist p={p} /><Timer p={p} /></div>
      <Tail p={p} />
    </div>
  ),
  glass: (p) => (
    <div className="mo-pane">
      <div className="mo-top"><span className="gk-k">{p.title || p.kind}</span><Timer p={p} /></div>
      <Line p={p} />
      {p.count ? <span className="mo-beam" role="img" aria-label={p.count.text}><i style={{ width: `${(Math.min(p.count.n, p.count.of) / p.count.of) * 100}%` }} /></span> : null}
      <Tail p={p} />
    </div>
  ),
  poster: (p) => (
    <div className="mo-bill">
      {p.count ? <b className="mo-huge gk-num">{p.count.n}<small>/{p.count.of}</small></b> : null}
      <div className="mo-copy"><Line p={p} /><Timer p={p} /><Tail p={p} /></div>
    </div>
  ),
  thread: (p) => (
    <div className="mo-string">
      <Line p={p} />
      <Pips c={p.count} className="mo-beads" />
      <Timer p={p} />
      <Tail p={p} />
    </div>
  ),
};

export function MadeObjective({ motif, parts }: { motif: HudMotif; parts: ObjectiveParts }): ReactElement {
  return SHAPES[motif](parts);
}
