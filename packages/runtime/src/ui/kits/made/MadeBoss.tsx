import type { ReactElement } from "react";
import type { HudGauge, HudMotif, SimState } from "@gen/spec";
import { Gauge } from "../../play/gauge";

type Boss = NonNullable<SimState["boss"]>;
interface BossParts { b: Boss; f: number; pips: ReactElement | null }

const FORM: Readonly<Record<HudMotif, HudGauge>> = {
  instrument: "bar", blueprint: "cells", dossier: "bar", signal: "pulse", stencil: "cells", ledger: "bar", carved: "bar", glass: "bar", poster: "bar", thread: "thread",
};

const Name = ({ b }: { b: Boss }) => <span className="gx-boss-name gx-display">{b.name}</span>;
const Role = ({ b }: { b: Boss }) => (b.title ? <span className="gx-boss-title">{b.title}</span> : null);

const BARS: Readonly<Record<HudMotif, (p: BossParts) => ReactElement>> = {
  instrument: ({ b, f, pips }) => <div className="mb-scale"><Name b={b} /><Gauge form="bar" fill={f} /><span className="mb-marks" aria-hidden>{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</span>{pips}</div>,
  blueprint: ({ b, f, pips }) => <div className="mb-part"><Gauge form="cells" fill={f} /><span className="mb-lead" aria-hidden /><Name b={b} /><Role b={b} />{pips}</div>,
  dossier: ({ b, f, pips }) => <div className="mb-label"><span className="mb-strip"><Name b={b} /><Role b={b} /></span><Gauge form="bar" fill={f} />{pips}</div>,
  signal: ({ b, f, pips }) => <div className="mb-trace"><Gauge form="pulse" fill={f} /><Name b={b} />{pips}</div>,
  stencil: ({ b, f, pips }) => <div className="mb-plate"><Name b={b} /><span className="mb-stripe" aria-hidden /><Gauge form="cells" fill={f} />{pips}</div>,
  ledger: ({ b, f, pips }) => <div className="mb-account"><Name b={b} /><b className="gk-num mb-owed">{Math.ceil(b.hp)}</b><Gauge form="bar" fill={f} />{pips}</div>,
  carved: ({ b, f, pips }) => <div className="mb-lintel"><Gauge form="bar" fill={f} /><Name b={b} /><Role b={b} />{pips}</div>,
  glass: ({ b, f, pips }) => <div className="mb-lens"><span className="mb-lens-head"><Name b={b} />{pips}</span><Gauge form="bar" fill={f} /></div>,
  poster: ({ b, f, pips }) => <div className="mb-versus" style={{ ["--f" as string]: f.toFixed(3) }}><span className="mb-fill" aria-hidden /><Name b={b} /><Role b={b} />{pips}</div>,
  thread: ({ b, f, pips }) => <div className="mb-cord"><Name b={b} /><Gauge form="thread" fill={f} />{pips}</div>,
};

export function MadeBoss({ motif, boss }: { motif: HudMotif; boss: Boss }): ReactElement {
  const f = boss.maxHp > 0 ? Math.max(0, Math.min(1, boss.hp / boss.maxHp)) : 0;
  const left = Math.max(1, boss.phases - boss.phase);
  const pips = boss.phases > 1 ? <span className="mb-pips">{Array.from({ length: boss.phases }, (_, i) => <i key={i} className={i < left ? "is-on" : ""} />)}</span> : null;
  return (
    <div className="mb" data-gauge={FORM[motif]} role="img" aria-label={`${boss.name}, ${Math.round(f * 100)} percent health, phase ${boss.phase + 1} of ${boss.phases}`}>
      {BARS[motif]({ b: boss, f, pips })}
    </div>
  );
}

