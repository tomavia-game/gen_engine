import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { useHud } from "../context";
import { Icon } from "../icons";
import { NAV_ATTR } from "../nav";
import { humanize } from "../notices";
import { formatTime } from "../labels";
import { Portrait } from "../screens/Dialogue";
import { MomentLine } from "./ShapeStrip";
import { HEIST_STEP, HEIST_STEPS, REGARD_STEP, REGARD_WORD, buildOffer, clockLeft, cluesShort, heartFill, momentAt, peopleShown, wayShown, type CaseView, type ClockView, type HeistView, type HoldView } from "./words";

const navAttr = { [NAV_ATTR]: "" };

export function HeistBoard({ v, onDone }: { v: HeistView; onDone(): void }): ReactElement {
  const { send, sound } = useHud();
  const at = HEIST_STEPS.indexOf(v.step);
  const open = v.step === "scout" || v.step === "choose";
  const chosen = v.approaches.find((a) => a.chosen);
  const mine = wayShown(v);
  const [pick, setPick] = useState("");
  const picked = v.approaches.find((a) => a.id === pick && a.can);
  const first = v.approaches.findIndex((a) => a.can);
  return (
    <div className="sb-heist">
      <ol className="sb-steps">{HEIST_STEPS.map((s, i) => <li key={s} className={i < at ? "is-done" : i === at ? "is-at" : ""}><i>{i + 1}</i>{HEIST_STEP[s]}</li>)}</ol>
      <section className="sb-ways">
        <h3 className="sb-h">{open && !chosen ? "Ways in" : mine && !mine.chosen ? "Your way out" : "Your way in"}</h3>
        <div className="sb-way-list">
          {v.approaches.filter((a) => (open && !chosen) || a === mine).map((a, i) => (
            <button key={a.id} type="button" className={`sb-way${a === mine || a === picked ? " is-on" : ""}`} {...navAttr} aria-pressed={a === mine || a === picked} aria-disabled={!a.can}
              {...(i === first ? { "data-gx-autofocus": "" } : {})}
              onClick={() => {
                if (!a.can) return;
                sound("ui_move");
                setPick(a.id);
              }}>
              <span className="sb-way-n gk-num">{String.fromCharCode(65 + i)}</span>
              <span><b>{a.name}</b><small>{a.desc}</small>{a.needs && a !== mine ? <small className="sb-needs">You need the {a.needs}.</small> : null}</span>
              {a === mine ? <Icon name="check" /> : null}
            </button>
          ))}
        </div>
        {open && !chosen ? <p className="sb-note">{first < 0 ? "You cannot choose from here." : "When you choose one, the others are shut."}</p> : null}
        {open && !chosen && picked ? (
          <div className="sb-sure">
            <button type="button" className="gx-btn sb-yes" {...navAttr} onClick={() => { sound("ui_select"); send({ type: "approach", id: picked.id }); onDone(); }}>Choose {picked.name}</button>
            <button type="button" className="gx-btn" {...navAttr} onClick={() => { sound("ui_back"); setPick(""); }}>Not yet</button>
          </div>
        ) : null}
        {v.trouble ? <p className="sb-note is-bad">The alarm is up, so get out.</p> : null}
      </section>
      <section className="sb-intel">
        <h3 className="sb-h">What you know</h3>
        <ul>
          {v.intel.map((i) => (
            <li key={i.id} className={i.found ? "is-found" : "is-blank"}>
              {i.found ? <><b>{i.name}</b><span>{i.desc}</span></> : <><b>Not known yet</b><span aria-hidden className="sb-redact" /></>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const MOMENT_WORD = { ahead: "Still to come", saved: "You stopped it", happened: "It happened" } as const;

export function ClockBoard({ v, onDone }: { v: ClockView; onDone(): void }): ReactElement {
  const { send, sound } = useHud();
  return (
    <div className="sb-clock">
      <div className="sb-clock-top"><b className="gk-num">{formatTime(clockLeft(v))}</b><span>{v.what}{v.mode === "loop" ? <small> Day {v.round}</small> : null}</span></div>
      <MomentLine v={v} />
      <ol className="sb-moments">
        {[...v.moments].sort((a, b) => a.at - b.at).map((m) => (
          <li key={m.id} className={`is-${m.state}${v.next?.id === m.id ? " is-next" : ""}`} style={{ ["--at" as string]: momentAt(v, m.at).toFixed(3) }}>
            <i aria-hidden>{m.state === "saved" ? <Icon name="check" /> : m.state === "happened" ? <Icon name="close" /> : null}</i>
            <b>{m.name}</b>
            <span>{v.next?.id === m.id ? `In ${formatTime(v.next.in)}` : MOMENT_WORD[m.state]}</span>
          </li>
        ))}
      </ol>
      {v.mode === "loop" ? <button type="button" className="gx-btn" {...navAttr} onClick={() => { sound("ui_select"); send({ type: "begin_round" }); onDone(); }}>Start the day again</button> : null}
    </div>
  );
}

interface Line { key: string; x1: number; y1: number; x2: number; y2: number; clears: boolean; lit: boolean }

function placeIn(host: HTMLElement, selector: string): { x: number; y: number; w: number; h: number } | null {
  const el = host.querySelector<HTMLElement>(selector);
  if (!el) return null;
  let x = 0;
  let y = 0;
  for (let at: HTMLElement | null = el; at && at !== host; at = at.offsetParent as HTMLElement | null) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

export function CaseBoard({ v, onDone }: { v: CaseView; onDone(): void }): ReactElement {
  const { send, sound, spec } = useHud();
  const [who, setWho] = useState(v.named);
  const [sure, setSure] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const suspect = v.suspects.find((s) => s.npc === who);
  const nameOf = (npc: string) => v.suspects.find((s) => s.npc === npc)?.name ?? humanize(npc);
  const short = cluesShort(v);
  const hearer = spec.shape?.kind === "case" ? spec.shape.hearer : "";
  const told = spec.npcs.find((n) => n.id === hearer)?.name;
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const draw = () => {
      const out: Line[] = [];
      const top = placeIn(el, "[data-clue]")?.y ?? 0;
      for (const c of v.clues) {
        const from = placeIn(el, `[data-clue="${c.id}"]`);
        if (!from || from.y > top + 4) continue;
        for (const npc of [c.points, ...c.clears].filter(Boolean)) {
          const to = placeIn(el, `[data-suspect="${npc}"]`);
          if (!to) continue;
          out.push({ key: `${c.id}:${npc}`, clears: npc !== c.points, lit: npc === who, x1: from.x + from.w / 2, y1: from.y, x2: to.x + to.w / 2, y2: to.y + to.h });
        }
      }
      setLines((old) => (JSON.stringify(old) === JSON.stringify(out) ? old : out));
    };
    draw();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [v.clues, who]);
  return (
    <div className="sb-case" ref={host}>
      <svg className="sb-strings" aria-hidden>{lines.map((l) => (
        <g key={l.key} className={`${l.clears ? "is-clear" : ""}${l.lit ? " is-lit" : ""}`}><line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} /><circle cx={l.x1} cy={l.y1} r="3" /></g>
      ))}</svg>
      <p className="sb-question">{v.question}</p>
      <div className="sb-suspects">
        {v.suspects.map((s, i) => (
          <button key={s.npc} type="button" data-suspect={s.npc} className={`sb-suspect${s.cleared ? " is-cleared" : ""}${who === s.npc ? " is-on" : ""}`} {...navAttr} aria-pressed={who === s.npc}
            {...(i === 0 ? { "data-gx-autofocus": "" } : {})}
            onClick={() => { sound("ui_move"); setWho(s.npc); setSure(false); }}>
            <span className="sb-face"><Portrait who={s.npc} name={s.name} /></span>
            <b>{s.name}</b>
            <small>{s.cleared ? "Cleared" : s.points ? `${s.points} against` : "Nothing yet"}</small>
          </button>
        ))}
      </div>
      <ul className="sb-clues">
        {v.clues.map((c) => {
          const lit = !!who && (c.points === who || c.clears.includes(who));
          return (
            <li key={c.id} data-clue={c.id} className={who ? (lit ? "is-lit" : "is-dim") : ""}>
              <b>{c.name}</b>
              <span>{c.text}</span>
              {c.points ? <em>Points to {nameOf(c.points)}</em> : null}
              {c.clears.length ? <em className="is-clear">Clears {c.clears.map(nameOf).join(" and ")}</em> : null}
            </li>
          );
        })}
        {!v.clues.length ? <li className="is-blank"><span>No clues yet. Ask people and look at things.</span></li> : null}
      </ul>
      <div className="sb-accuse">
        {v.named ? <p>You named {nameOf(v.named)}.</p>
          : !v.ready ? <p>{short ? `Find ${short} more ${short === 1 ? "clue" : "clues"} before you name somebody.` : "You cannot name anybody yet."}</p>
          : !v.here ? <p>{told ? `Go to ${told} and say who did it.` : "Go and say who did it."}</p>
          : !suspect ? <p>Pick the person you think did it.</p>
          : !sure ? <button type="button" className="gx-btn" {...navAttr} onClick={() => { sound("ui_select"); setSure(true); }}>Name {suspect.name}</button>
          : (
            <>
              <p>You only get to do this once, and you may be wrong.</p>
              <button type="button" className="gx-btn sb-yes" {...navAttr} onClick={() => { sound("ui_select"); send({ type: "accuse", npc: suspect.npc }); onDone(); }}>Yes, {suspect.name} did it</button>
              <button type="button" className="gx-btn" {...navAttr} onClick={() => { sound("ui_back"); setSure(false); }}>Not yet</button>
            </>
          )}
      </div>
    </div>
  );
}

export function HoldBoard({ v, onDone }: { v: HoldView; onDone(): void }): ReactElement {
  const { send, sound, spec, state } = useHud();
  const f = heartFill(v);
  const heart = v.pads.length ? state.entities.find((e) => e.id === v.heart.entity) : undefined;
  const spots = [...v.pads, ...v.from, ...(heart ? [heart] : [])];
  const xs = spots.map((p) => p.x), ys = spots.map((p) => p.y);
  const foe = (id: string) => spec.enemies.find((e) => e.id === id)?.name ?? humanize(id);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const flat = (y1 - y0) * 4 < x1 - x0;
  const names = new Map(v.menu.map((m) => [m.build, m.name]));
  const place = (n: number, a: number, b: number) => (b - a < 0.5 ? 50 : 10 + ((n - a) / (b - a)) * 78);
  return (
    <div className={`sb-hold${v.at ? " is-at" : ""}`}>
      <div className="sb-hold-top">
        <b>Round <span className="gk-num">{v.round} of {v.of}</span></b>
        <span className="sh-heart" role="img" aria-label={`Heart ${Math.round(f * 100)} percent`}><i style={{ width: `${f * 100}%` }} /></span>
        <span><b className="gk-num">{v.material}</b> to build with</span>
        {v.state === "build" ? <button type="button" className="gx-btn sb-start" {...navAttr} onClick={() => { sound("ui_select"); send({ type: "begin_round" }); onDone(); }}>Start round {Math.max(1, v.round)}</button> : null}
      </div>
      {v.coming.length ? <p className="sb-coming">{v.state === "build" ? "Next" : "Now"}: {v.coming.map((c) => `${c.n} × ${foe(c.ref)}`).join(", ")}</p> : null}
      <div className="sb-ground">
      <div className={`sb-pads${flat ? " is-flat" : ""}`} aria-label="Places to build">
        {heart ? <span className="sb-heart" style={{ left: `${place(heart.x, x0, x1)}%`, top: `${place(heart.y, y0, y1)}%` }}><Icon name="heart" /></span> : null}
        {v.from.map((p, i) => <span key={`from:${i}`} className="sb-from" style={{ left: `${place(p.x, x0, x1)}%`, top: `${place(p.y, y0, y1)}%` }}><Icon name="crit" /></span>)}
        {v.pads.map((p) => (
          <span key={p.id} title={p.built ? undefined : "Empty"} className={`sb-pad${p.built ? " is-built" : ""}${p.id === v.at ? " is-at" : ""}`} style={{ left: `${place(p.x, x0, x1)}%`, top: `${place(p.y, y0, y1)}%` }}>
            <i style={{ ["--h" as string]: p.built ? Math.max(0, Math.min(1, p.hp)).toFixed(2) : "0" }} />{p.built ? <small>{names.get(p.built) ?? humanize(p.built)}</small> : null}
          </span>
        ))}
      </div>
      {v.from.length || heart ? <p className="sb-key">{heart ? <span className="is-heart"><Icon name="heart" /> Keep this standing</span> : null}{v.from.length ? <span><Icon name="crit" /> They come from here</span> : null}</p> : null}
      </div>
      <div className="sb-menu">
        <h3 className="sb-h">{v.at ? "Build here" : "What you can build"}</h3>
        {v.menu.map((o) => ({ o, said: buildOffer(v, o) })).map(({ o, said }) => (
          <button key={o.build} type="button" className="sb-way" {...navAttr} aria-disabled={!v.at || !o.can}
            onClick={() => {
              if (!v.at || !o.can) return;
              sound("ui_select");
              send({ type: "raise", pad: v.at, build: o.build });
              onDone();
            }}>
            <span className="sb-way-n gk-num">{said.whole ? <Icon name="check" /> : said.cost}</span>
            <span><b>{said.name}</b><small>{said.whole ? "It is built here and nothing is broken." : o.desc}</small></span>
          </button>
        ))}
        {!v.at ? <p className="sb-note">Stand at a building place to build.</p> : null}
      </div>
    </div>
  );
}

export function PeopleBoard(): ReactElement {
  const { state, spec } = useHud();
  const list = peopleShown(state.regard);
  return (
    <ul className="sb-people">
      {list.map((r) => {
        const name = spec.npcs.find((n) => n.id === r.npc)?.name ?? humanize(r.npc);
        return (
          <li key={r.npc} className={`is-${r.regard}${r.gone ? " is-gone" : ""}`}>
            <span className="sb-face"><Portrait who={r.npc} name={name} /></span>
            <span className="sb-person">
              <b>{name}</b>
              <span>{r.gone ? "Has gone" : REGARD_WORD[r.regard]}</span>
              {r.because ? <small>{r.because}</small> : null}
            </span>
            <span className="sb-regard" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i === REGARD_STEP[r.regard] ? "is-at" : ""} />)}</span>
          </li>
        );
      })}
    </ul>
  );
}
