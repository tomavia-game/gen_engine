import type { ReactElement, ReactNode } from "react";
import type { EndingTone, HudMotif } from "@gen/spec";
import { Bezel, Clip, Crosses, Hazard, Notch, Wave } from "./Dress";

export interface EndParts {
  won: boolean;
  game: string;
  title: string;
  text: string;
  tone: EndingTone | null;
  why: readonly string[];
  others: string;
  stats: readonly (readonly [string, string | number])[];
  again: ReactNode;
}

const Head = ({ p }: { p: EndParts }) => <h2 className="gx-end-title gx-display">{p.title}</h2>;
const Text = ({ p }: { p: EndParts }) => (p.text ? <p className="gx-end-text">{p.text}</p> : null);
const Why = ({ p }: { p: EndParts }) => (p.why.length ? <ul className="en-why">{p.why.map((w) => <li key={w}>{w}</li>)}</ul> : null);
const Others = ({ p }: { p: EndParts }) => (p.others ? <p className="en-others">{p.others}</p> : null);
const Stats = ({ p }: { p: EndParts }) => <dl className="en-stats">{p.stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="gk-num">{v}</dd></div>)}</dl>;

const ENDS: Readonly<Record<HudMotif, (p: EndParts) => ReactElement>> = {
  instrument: (p) => <div className="me-panel"><Bezel /><div className="me-read"><Head p={p} /><Text p={p} /><Why p={p} /><Stats p={p} /><Others p={p} />{p.again}</div></div>,
  blueprint: (p) => <div className="me-revision"><Crosses /><Head p={p} /><div className="me-two"><div><Text p={p} /><Why p={p} /></div><div className="me-table"><Stats p={p} /></div></div><Others p={p} />{p.again}</div>,
  dossier: (p) => <div className="me-report"><Clip /><span className={`me-stamp is-${p.won ? "won" : "lost"}`}>{p.won ? "Closed" : "Unsolved"}</span><Head p={p} /><Text p={p} /><Why p={p} /><Stats p={p} /><Others p={p} />{p.again}</div>,
  signal: (p) => <div className="me-last"><Wave fill={p.won ? 0.9 : 0.02} /><Head p={p} /><Text p={p} /><Why p={p} /><Others p={p} /><Stats p={p} />{p.again}</div>,
  stencil: (p) => <div className="me-notice"><Hazard /><Head p={p} /><Text p={p} /><div className="me-cols"><Why p={p} /><Stats p={p} /></div><Others p={p} />{p.again}<Hazard /></div>,
  ledger: (p) => <div className="me-balance"><Head p={p} /><Text p={p} /><div className="me-entries"><Why p={p} /><Stats p={p} /></div><Others p={p} />{p.again}</div>,
  carved: (p) => <div className="me-stele"><Head p={p} /><Notch /><Text p={p} /><Why p={p} /><Notch /><Others p={p} /><Stats p={p} />{p.again}</div>,
  glass: (p) => <div className="me-lens"><div className="me-lens-main"><Head p={p} /><Text p={p} /><Others p={p} />{p.again}</div><div className="me-lens-side"><Why p={p} /><Stats p={p} /></div></div>,
  poster: (p) => <div className="me-final"><Head p={p} /><div className="me-strap"><Text p={p} /><Why p={p} /></div><div className="me-base"><Stats p={p} /><Others p={p} />{p.again}</div></div>,
  thread: (p) => <div className="me-tail"><i className="mt-cord" aria-hidden /><Text p={p} /><Head p={p} /><Why p={p} /><Others p={p} /><Stats p={p} />{p.again}</div>,
};

export function MadeEnd({ motif, parts }: { motif: HudMotif; parts: EndParts }): ReactElement {
  return <div className={`me${parts.tone ? ` is-${parts.tone}` : ""}`}>{ENDS[motif](parts)}</div>;
}
