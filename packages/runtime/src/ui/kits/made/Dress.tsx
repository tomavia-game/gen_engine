import type { ReactElement } from "react";
import type { HudMotif } from "@gen/spec";
import { useHud } from "../../context";
import { arc, polar, wavePath } from "../../play/gauge";

export type DressAt = "plate" | "sheet" | "board" | "talk" | "dead" | "end";

function Screws(): ReactElement {
  return <span className="md-screws">{["a", "b", "c", "d"].map((k) => <i key={k} data-c={k} />)}</span>;
}

export function Bezel({ className }: { className?: string }): ReactElement {
  return (
    <svg className={`md-bezel${className ? ` ${className}` : ""}`} viewBox="0 0 100 100" aria-hidden>
      <circle className="md-bezel-rim" cx="50" cy="50" r="48" />
      {Array.from({ length: 72 }, (_, i) => {
        const [x1, y1] = polar(i * 5, 45);
        const [x2, y2] = polar(i * 5, i % 6 === 0 ? 38 : 42);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={i % 6 === 0 ? "is-long" : ""} />;
      })}
      <path className="md-bezel-arc" d={arc(200, 316, 34)} />
      <line className="md-bezel-needle" x1="50" y1="50" x2={polar(258, 32)[0]} y2={polar(258, 32)[1]} />
      <circle className="md-bezel-hub" cx="50" cy="50" r="3" />
    </svg>
  );
}

export function Measure({ side }: { side: "top" | "left" }): ReactElement {
  return <span className={`md-measure is-${side}`}><i /><b /><i /></span>;
}

export function Crosses(): ReactElement {
  return <span className="md-crosses">{["a", "b", "c", "d"].map((k) => <i key={k} data-c={k} />)}</span>;
}

export function Clip(): ReactElement {
  return (
    <svg className="md-clip" viewBox="0 0 24 60" aria-hidden>
      <path d="M7 16v28a5 5 0 0 0 10 0V12a7.5 7.5 0 0 0-15 0v34a10 10 0 0 0 20 0V18" />
    </svg>
  );
}

export function Wave({ fill = 0.8 }: { fill?: number }): ReactElement {
  return <svg className="md-wave" viewBox="0 0 180 44" preserveAspectRatio="none" aria-hidden><path d={wavePath(fill)} /></svg>;
}

export function Hazard(): ReactElement {
  return <span className="md-hazard" />;
}

export function Notch(): ReactElement {
  return (
    <span className="md-notch">
      <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden><path d="M0 1H70L77 7H93L100 13L107 7H123L130 1H200" /></svg>
    </span>
  );
}

const PLATE: Readonly<Record<HudMotif, () => ReactElement>> = {
  instrument: () => <Screws />,
  blueprint: () => <><Crosses /><Measure side="top" /></>,
  dossier: () => <span className="md-holes"><i /><i /></span>,
  signal: () => <span className="md-carrier" />,
  stencil: () => <span className="md-tape" />,
  ledger: () => <span className="md-rules"><i /><i /></span>,
  carved: () => <span className="md-chisel" />,
  glass: () => <span className="md-glint" />,
  poster: () => <span className="md-wedge" />,
  thread: () => <span className="md-knot"><i /></span>,
};

const SHEET: Readonly<Record<HudMotif, () => ReactElement>> = {
  instrument: () => <><Screws /><Bezel /></>,
  blueprint: () => <><Crosses /><Measure side="top" /><Measure side="left" /></>,
  dossier: () => <><Clip /><span className="md-holes"><i /><i /></span></>,
  signal: () => <><span className="md-carrier" /><Wave /></>,
  stencil: () => <><Hazard /><span className="md-tape" /></>,
  ledger: () => <span className="md-rules"><i /><i /></span>,
  carved: () => <><span className="md-chisel" /><Notch /></>,
  glass: () => <><span className="md-glint" /><span className="md-layer" /></>,
  poster: () => <><span className="md-wedge" /><span className="md-block" /></>,
  thread: () => <span className="md-knot is-long"><i /><i /><i /></span>,
};

export function Dress({ at }: { at: DressAt }): ReactElement | null {
  const design = useHud().kit?.design;
  if (!design) return null;
  const parts = at === "plate" ? PLATE : SHEET;
  return <span className="md-dress" data-at={at} aria-hidden>{parts[design.motif]()}</span>;
}
