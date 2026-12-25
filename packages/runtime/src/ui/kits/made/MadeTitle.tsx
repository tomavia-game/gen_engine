import type { ReactElement, ReactNode } from "react";
import type { HudMotif } from "@gen/spec";
import { Bezel, Clip, Crosses, Hazard, Measure, Notch, Wave } from "./Dress";

export interface TitleParts {
  name: string;
  tag: string;
  goal: string;
  notes: readonly ReactNode[];
  prompt: ReactNode;
  art: ReactNode;
  place: string;
}

const Name = ({ p, children }: { p: TitleParts; children?: ReactNode }) => <h1 className="gx-title-name gx-display">{children ?? p.name}</h1>;
const Tag = ({ p }: { p: TitleParts }) => (p.tag ? <p className="gx-title-tag">{p.tag}</p> : null);
const Goal = ({ p, label = true }: { p: TitleParts; label?: boolean }) => (p.goal ? <p className="gx-title-goal">{label ? <span className="gx-title-goal-k">Your goal</span> : null}<span>{p.goal}</span></p> : null);
const Notes = ({ p }: { p: TitleParts }) => <>{p.notes}</>;

const TITLES: Readonly<Record<HudMotif, (p: TitleParts) => ReactElement>> = {
  instrument: (p) => (
    <div className="mt-console">
      <div className="mt-port">{p.art}<Bezel className="mt-ring" /></div>
      <div className="mt-nameplate"><Tag p={p} /><Name p={p} /><Goal p={p} /><Notes p={p} />{p.prompt}</div>
    </div>
  ),
  blueprint: (p) => (
    <div className="mt-drawing">
      <Crosses /><Measure side="top" /><Measure side="left" />
      <Name p={p} />
      <div className="mt-block">
        <div className="mt-cell is-wide"><Tag p={p} /></div>
        <div className="mt-cell is-wide"><Goal p={p} /></div>
        {p.notes.length ? <div className="mt-cell is-wide"><Notes p={p} /></div> : null}
        <div className="mt-cell">{p.place}</div>
        <div className="mt-cell is-go">{p.prompt}</div>
      </div>
    </div>
  ),
  dossier: (p) => (
    <div className="mt-folder">
      <span className="mt-foldertab">{p.place}</span>
      <figure className="mt-photo"><Clip />{p.art}</figure>
      <div className="mt-typed"><Name p={p} /><Tag p={p} /><Goal p={p} /><Notes p={p} />{p.prompt}</div>
    </div>
  ),
  signal: (p) => (
    <div className="mt-monitor">
      <div className="mt-ghosts"><span className="gx-display" aria-hidden>{p.name}</span><span className="gx-display" aria-hidden>{p.name}</span><Name p={p} /></div>
      <Wave fill={0.95} />
      <div className="mt-caption"><Tag p={p} /><Goal p={p} label={false} /><Notes p={p} />{p.prompt}</div>
    </div>
  ),
  stencil: (p) => (
    <div className="mt-hoarding">
      <Hazard />
      <Name p={p} />
      <div className="mt-orders"><Tag p={p} /><Goal p={p} /><Notes p={p} /></div>
      {p.prompt}
    </div>
  ),
  ledger: (p) => (
    <div className="mt-book">
      <div className="mt-heading"><Name p={p} /><Tag p={p} /></div>
      <div className="mt-lines"><Goal p={p} /><Notes p={p} /></div>
      <div className="mt-sign">{p.prompt}</div>
    </div>
  ),
  carved: (p) => (
    <div className="mt-stone">
      <Notch />
      <Name p={p} />
      <Tag p={p} />
      <Notch />
      <Goal p={p} label={false} />
      <Notes p={p} />
      {p.prompt}
    </div>
  ),
  glass: (p) => (
    <div className="mt-panes">
      <div className="mt-pane is-back" aria-hidden />
      <div className="mt-pane is-front"><Tag p={p} /><Name p={p} /><Goal p={p} /><Notes p={p} />{p.prompt}</div>
    </div>
  ),
  poster: (p) => {
    const words = p.name.split(/\s+/);
    return (
      <div className="mt-bill">
        <div className="mt-slash" aria-hidden />
        <Name p={p}>{words.map((w, i) => <span key={`${w}${i}`} className={i % 2 ? "is-alt" : ""}>{w}{i < words.length - 1 ? " " : ""}</span>)}</Name>
        <div className="mt-strap"><Tag p={p} /><Goal p={p} label={false} /><Notes p={p} />{p.prompt}</div>
      </div>
    );
  },
  thread: (p) => (
    <div className="mt-line">
      <i className="mt-cord" aria-hidden />
      <div className="mt-hang"><Name p={p} /><Tag p={p} /><Goal p={p} label={false} /><Notes p={p} />{p.prompt}</div>
    </div>
  ),
};

export function MadeTitle({ motif, parts }: { motif: HudMotif; parts: TitleParts }): ReactElement {
  return TITLES[motif](parts);
}
