"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { parseGameBrief, parseGameSummary, parseGameTraces, type BriefFinding, type GameSummary, type PlayDataGameResponse } from "@gen/spec";
import { api } from "../../../lib/api";
import { areaMaps, funnelRows, inputsUsed, MARK_KINDS, MARK_LABEL, namer, namesFromSpec, percent, sessionRow, shares, span, type AreaMap, type AreaMark, type Names } from "../../../lib/playData";
import { KeyForm } from "./KeyForm";
import { usePrivate } from "./usePrivate";
import styles from "./play-data.module.css";

const CAUSE_TEXT: Record<BriefFinding["cause"]["where"], string> = {
  content: "Likely this game's content",
  engine: "Likely the engine",
  unclear: "We can't tell yet whether it is the content or the engine",
};

function Finding({ f, n }: { f: BriefFinding; n: number }) {
  return (
    <article className={styles.finding} data-testid="play-data-finding" data-kind={f.kind}>
      <h3>
        <span className={styles.rank}>{n}</span> {f.title}
      </h3>
      <p className={styles.meta}>
        {f.serious ? <span className={styles.serious}>▲ Serious</span> : <span className={styles.minor}>Note</span>} · {f.hurt} of {f.of} plays · {CAUSE_TEXT[f.cause.where]}
      </p>
      <ul className={styles.plain}>
        {f.evidence.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {f.cause.why.length ? (
        <p>
          <strong>Why we think so.</strong> {f.cause.why.join(" ")}
        </p>
      ) : null}
      <details>
        <summary>Reproduce, read, prove</summary>
        {f.place.specPath ? (
          <p>
            <strong>In the game's spec:</strong> <code>{f.place.specPath}</code>
            {f.place.subjectPath ? (
              <>
                {" "}
                and <code>{f.place.subjectPath}</code>
              </>
            ) : null}
          </p>
        ) : null}
        {f.repro.length ? (
          <>
            <strong>Reproduce</strong>
            <pre className={styles.code}>{f.repro.join("\n")}</pre>
          </>
        ) : null}
        {f.read.length ? (
          <>
            <strong>Read</strong>
            <ul className={styles.plain}>
              {f.read.map((p) => (
                <li key={p}>
                  <code>{p}</code>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {f.prove.length ? (
          <>
            <strong>A fix must prove</strong>
            <ul className={styles.plain}>
              {f.prove.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </>
        ) : null}
        {f.sessions.length ? <p className={styles.meta}>Plays: {f.sessions.join(", ")}</p> : null}
      </details>
    </article>
  );
}

function shape(mark: AreaMark, r: number) {
  if (mark.kind === "stall") return <circle cx={mark.x} cy={mark.y} r={r} />;
  if (mark.kind === "down") return <polygon points={`${mark.x},${mark.y - r * 1.2} ${mark.x + r * 1.1},${mark.y + r * 0.9} ${mark.x - r * 1.1},${mark.y + r * 0.9}`} />;
  return <rect x={mark.x - r * 0.9} y={mark.y - r * 0.9} width={r * 1.8} height={r * 1.8} />;
}

function Legend() {
  const mark = { x: 8, y: 8, text: "" };
  return (
    <ul className={styles.legend}>
      {MARK_KINDS.map((kind) => (
        <li key={kind}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className={styles[kind]}>
            {shape({ ...mark, kind }, 5)}
          </svg>
          {MARK_LABEL[kind]}
        </li>
      ))}
      <li>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <circle cx="8" cy="8" r="5" className={styles.guide} />
        </svg>
        Where the guide pointed
      </li>
      <li>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <line x1="1" y1="8" x2="15" y2="8" className={styles.path} />
        </svg>
        Paths walked
      </li>
    </ul>
  );
}

function MapCard({ map, name }: { map: AreaMap; name: (id: string | undefined) => string }) {
  const [hover, setHover] = useState<string>();
  const r = Math.max(map.w / 180, map.h / 75);
  const counts = MARK_KINDS.map((k) => `${map.marks.filter((m) => m.kind === k).length} ${MARK_LABEL[k].toLowerCase()}`).join(" · ");
  return (
    <figure className={styles.map} data-testid="play-data-map">
      <figcaption>
        <strong>{name(map.area)}</strong> <span className={styles.meta}>{counts}</span>
      </figcaption>
      <svg viewBox={`-1 -1 ${map.w + 2} ${map.h + 2}`} role="img" aria-label={`Where plays stalled, fell and ended in ${name(map.area)}: ${counts}`} style={{ aspectRatio: `${map.w + 2} / ${map.h + 2}` }}>
        <rect x={0} y={0} width={map.w} height={map.h} className={styles.ground} />
        {map.paths.map((p, i) => (
          <polyline key={i} points={p} className={styles.path} />
        ))}
        {map.guides.map((g, i) => (
          <circle key={i} cx={g.x} cy={g.y} r={r * 1.5} className={styles.guide} />
        ))}
        {map.marks.map((m, i) => {
          const at = { ...m, x: m.x + (MARK_KINDS.indexOf(m.kind) - 1) * r * 1.4 };
          return (
            <g key={i} className={`${styles.mark} ${styles[m.kind]}`} onMouseEnter={() => setHover(m.text)} onMouseLeave={() => setHover(undefined)} onFocus={() => setHover(m.text)} onBlur={() => setHover(undefined)} tabIndex={0}>
              <circle cx={at.x} cy={at.y} r={r * 2.4} className={styles.hit} />
              {shape(at, r)}
              <title>{m.text}</title>
            </g>
          );
        })}
      </svg>
      <p className={styles.readout} aria-live="polite">
        {hover ?? "Point at a mark to read what happened there. Marks of different kinds on one tile sit side by side."}
      </p>
    </figure>
  );
}

function Funnel({ summary, names }: { summary: GameSummary; names: Names }) {
  const rows = funnelRows(summary, namer(names));
  if (rows.length === 0) return <p className={styles.meta}>No objective has been reached yet.</p>;
  return (
    <div className={styles.scroll}>
      <table className={styles.table} data-testid="play-data-funnel">
        <thead>
          <tr>
            <th>Objective</th>
            <th>Reached and finished</th>
            <th>Median time</th>
            <th>Knocked down</th>
            <th>Stalls</th>
            <th>Help</th>
            <th>Left here</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>
                {r.label}
                <span className={styles.meta}>
                  {" "}
                  {r.objective}
                  {r.main ? "" : " · optional"}
                </span>
              </td>
              <td className={styles.barCell}>
                <span className={styles.track} style={{ width: `${Math.max(4, r.share * 100)}%` }} title={`${r.reached} reached, ${r.finished} finished`}>
                  <span className={styles.fill} style={{ width: `${r.reached ? (r.finished / r.reached) * 100 : 0}%` }} />
                </span>
                <span className={styles.barLabel}>
                  {r.finished} of {r.reached}
                </span>
              </td>
              <td>{r.median}</td>
              <td>{r.falls || ""}</td>
              <td>{r.stuck || ""}</td>
              <td>{r.help || ""}</td>
              <td>{r.quits || ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Shares({ title, record }: { title: string; record: Record<string, number> | undefined }) {
  const rows = shares(record);
  if (rows.length === 0) return null;
  return (
    <p>
      <strong>{title}:</strong> {rows.map((r) => `${r.key.replace(/_/g, " ")} ${percent(r.share)}`).join(", ")}
    </p>
  );
}

function Tally({ title, record, unit }: { title: string; record: Record<string, number> | undefined; unit: string }) {
  const rows = Object.entries(record ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (rows.length === 0) return null;
  return (
    <p>
      <strong>{title}:</strong> {rows.map(([k, v]) => `${k.replace(/_/g, " ")} ${Math.round(v)}${unit}`).join(", ")}
    </p>
  );
}

export function PlayDataGame({ id }: { id: string }) {
  const fetcher = useCallback((key: string) => api.getPlayData(id, key), [id]);
  const state = usePrivate<PlayDataGameResponse>(fetcher);
  const [names, setNames] = useState<Names>({});
  const [copied, setCopied] = useState(false);
  const data = state.data;

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const game = await api.getGame(id);
        const bundle = await api.getBundle(game.specUrl);
        if (live) setNames(namesFromSpec(bundle.spec));
      } catch {
        if (live) setNames({});
      }
    })();
    return () => {
      live = false;
    };
  }, [id]);

  const summary = useMemo(() => (data?.summary ? parseGameSummary({ ...(data.summary as object), acc: null }) : null), [data]);
  const traces = useMemo(() => (data ? parseGameTraces(data.traces) : null), [data]);
  const brief = useMemo(() => (data ? parseGameBrief(data.brief) : null), [data]);
  const name = useMemo(() => namer(names), [names]);
  const maps = useMemo(() => (traces ? areaMaps(traces, summary, name) : []), [traces, summary, name]);
  const rows = useMemo(() => (traces ? traces.sessions.map((t) => sessionRow(t, name)) : []), [traces, name]);
  const people = rows.filter((r) => r.who === "person");
  const fared = summary?.fared;

  return (
    <>
      <header className={styles.head}>
        <p className="eyebrow left">Private</p>
        <h1 className={styles.title}>{data?.game.title ?? "Play data"}</h1>
        <p className={styles.lede}>
          <Link href="/play-data">← All games</Link> · <Link href={`/g/${id}`}>Play the game →</Link>
          {data?.at ? ` · exported ${new Date(data.at).toLocaleString()}` : ""}
        </p>
      </header>

      <KeyForm state={state} />

      {data && !summary && !traces ? <p className={styles.lede}>No play of this game has been exported yet. A play shows up here after the next export.</p> : null}

      {fared ? (
        <section className={`parchment ${styles.card}`}>
          <div className={styles.tiles}>
            <div className={styles.tile}>
              <span className={styles.tileLabel}>Plays by people</span>
              <span className={styles.tileValue}>{fared.sessions}</span>
              <span className={styles.tileNote}>
                from {fared.people ?? 0} address-day{fared.people === 1 ? "" : "s"} (an address on a day stands in for a person)
              </span>
            </div>
            <div className={styles.tile}>
              <span className={styles.tileLabel}>Won</span>
              <span className={styles.tileValue}>{fared.wins}</span>
              <span className={styles.tileNote}>{fared.sessions ? `${percent(fared.wins / fared.sessions)} of plays` : ""}</span>
            </div>
            <div className={styles.tile}>
              <span className={styles.tileLabel}>Time per play</span>
              <span className={styles.tileValue}>{span(fared.minutes * 60)}</span>
              <span className={styles.tileNote}>the middle play of all, half were shorter{summary?.time ? `; ${percent(summary.time.idle)} idle, ${percent(summary.time.menu)} in menus, ${percent(summary.time.hidden)} away from the page` : ""}</span>
            </div>
            <div className={styles.tile}>
              <span className={styles.tileLabel}>Automated plays</span>
              <span className={styles.tileValue}>{summary?.automated?.sessions ?? 0}</span>
              <span className={styles.tileNote}>scripted browsers, kept apart from people</span>
            </div>
          </div>
        </section>
      ) : null}

      {data ? (
        <section className={`parchment ${styles.card}`} data-testid="play-data-brief">
          <div className={styles.cardHead}>
            <h2>What to fix</h2>
            {data.briefMarkdown ? (
              <button
                type="button"
                className="btn btn-sepia"
                onClick={() => {
                  void navigator.clipboard?.writeText(data.briefMarkdown ?? "").then(() => setCopied(true));
                }}
              >
                {copied ? "Copied" : "Copy the brief for a coding agent"}
              </button>
            ) : null}
          </div>
          {brief && brief.findings.length > 0 ? (
            brief.findings.map((f, i) => <Finding key={f.id} f={f} n={i + 1} />)
          ) : (
            <p className={styles.meta}>No findings: nothing in the recorded plays crossed a threshold.</p>
          )}
          {brief?.quality.length ? (
            <ul className={`${styles.plain} ${styles.meta}`}>
              {brief.quality.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {summary ? (
        <section className={`parchment ${styles.card}`}>
          <h2>Objectives</h2>
          <p className={styles.meta}>The bar's length is how many plays reached the objective; the dark part is how many finished it.</p>
          <Funnel summary={summary} names={names} />
        </section>
      ) : null}

      {maps.length > 0 ? (
        <section className={`parchment ${styles.card}`}>
          <h2>Where people stall, fall and leave</h2>
          <Legend />
          <div className={styles.maps}>
            {maps.map((m) => (
              <MapCard key={m.area} map={m} name={name} />
            ))}
          </div>
        </section>
      ) : null}

      {summary && summary.bosses.length > 0 ? (
        <section className={`parchment ${styles.card}`}>
          <h2>Bosses</h2>
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Boss</th>
                  <th>Plays that fought</th>
                  <th>Attempts</th>
                  <th>Won</th>
                  <th>Lost</th>
                  <th>Walked away</th>
                  <th>Median winning fight</th>
                </tr>
              </thead>
              <tbody>
                {summary.bosses.map((b) => (
                  <tr key={b.boss}>
                    <td>{name(b.boss)}</td>
                    <td>{b.fights}</td>
                    <td>{b.attempts}</td>
                    <td>{b.wins}</td>
                    <td>{b.losses}</td>
                    <td>{b.left}</td>
                    <td>{b.medianWinS === null ? "" : span(b.medianWinS)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {rows.length > 0 ? (
        <section className={`parchment ${styles.card}`}>
          <h2>Plays</h2>
          <p className={styles.meta}>
            {people.length} by people{rows.length > people.length ? `, ${rows.length - people.length} automated` : ""}. Each is one page load; nothing links two plays to one person. Times are minutes and seconds of play.
          </p>
          <div className={styles.sessions}>
            {rows.map((r) => (
              <details key={r.id} className={styles.session} data-testid="play-data-session" data-who={r.who}>
                <summary>
                  <span className={styles.sessionEnd} data-end={r.ending}>
                    {r.ending}
                  </span>
                  <span>
                    {r.day} · {r.played}
                    {r.last ? ` · last on ${r.last}` : ""}
                  </span>
                  <span className={styles.meta}>
                    {r.who === "person" ? "" : `${r.who} · `}
                    {r.setup}
                    {r.quality ? ` · ${r.quality}` : ""}
                  </span>
                </summary>
                <ol className={styles.events}>
                  {r.events.map((e, i) => (
                    <li key={i} data-kind={e.kind}>
                      <time>{e.t}</time> {e.text}
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {summary ? (
        <section className={`parchment ${styles.card}`}>
          <h2>Devices and habits</h2>
          <Shares title="Device" record={summary.devices.device} />
          <Shares title="Input a play began with" record={summary.devices.input} />
          {traces ? <Tally title="Plays listed above that used, at any time" record={inputsUsed(traces)} unit="" /> : null}
          <Shares title="Screen" record={summary.devices.screen} />
          <Shares title="Frames per second" record={summary.devices.fps} />
          <Shares title="Load time" record={summary.devices.load} />
          <Shares title="Camera" record={summary.devices.camera} />
          <Shares title="Actions people gave their own keys" record={summary.devices.rebound} />
          <Tally title="Presses per minute" record={summary.devices.actions} unit="" />
          <Tally title="Seconds driven" record={summary.uses?.vehicles} unit=" s" />
          <Tally title="Weapon uses" record={summary.uses?.weapons} unit="" />
          <Tally title="Health lost to" record={summary.uses?.damage} unit="" />
          <Tally title="Faults" record={summary.faults} unit="" />
          {summary.panels && Object.keys(summary.panels).length > 0 ? (
            <p>
              <strong>Panels opened:</strong>{" "}
              {Object.entries(summary.panels)
                .sort((a, b) => b[1].opens - a[1].opens)
                .map(([k, v]) => `${k} ${v.opens} time${v.opens === 1 ? "" : "s"} (${span(v.seconds)})`)
                .join(", ")}
            </p>
          ) : null}
          {summary.lostBatches ? <p className={styles.meta}>{summary.lostBatches} reports were dropped by players' pages before they could be sent.</p> : null}
          <details>
            <summary>How to read these numbers</summary>
            <ul className={`${styles.plain} ${styles.meta}`}>
              {summary.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </>
  );
}
