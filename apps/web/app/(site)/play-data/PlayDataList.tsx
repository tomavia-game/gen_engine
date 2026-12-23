"use client";

import Link from "next/link";
import { useCallback } from "react";
import { parseBriefIndex, parseProbeFile, type PlayDataListResponse, type TelemetryDayCounts } from "@gen/spec";
import { api } from "../../../lib/api";
import { KeyForm } from "./KeyForm";
import { usePrivate } from "./usePrivate";
import styles from "./play-data.module.css";

const REASON_TEXT: Record<string, string> = {
  off: "recording switched off",
  draft: "a game that is not published",
  unpublished: "a game that is not published",
  session_cap: "too many plays from one address or of one game in a day",
  game_cap: "too many reports for one game in a day",
  duplicate: "sent twice",
  invalid: "not in a format the server knows",
  unknown_game: "a game the server does not have",
  rate_limited: "too many requests from one address",
  unavailable: "the server could not store it",
};

function reasons(c: TelemetryDayCounts): string {
  const rows = Object.entries(c.reasons).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return rows.map(([why, n]) => `${n} ${REASON_TEXT[why] ?? why}`).join("; ");
}

function Day({ label, counts }: { label: string; counts: TelemetryDayCounts }) {
  return (
    <div className={styles.tile} data-testid={`play-data-counts-${label.toLowerCase()}`}>
      <span className={styles.tileLabel}>{label}, {counts.day} (UTC)</span>
      <span className={styles.tileValue}>{counts.accepted}</span>
      <span className={styles.tileNote}>
        reports stored{counts.duplicate ? `, ${counts.duplicate} sent twice` : ""}
        {counts.refused ? `. ${counts.refused} refused: ${reasons(counts)}.` : ". None refused."}
      </span>
    </div>
  );
}

export function PlayDataList() {
  const fetcher = useCallback((key: string) => api.listPlayData(key), []);
  const state = usePrivate<PlayDataListResponse>(fetcher);
  const data = state.data;
  const index = data ? parseBriefIndex(data.index) : null;
  const probe = data ? parseProbeFile(data.probe) : null;
  const lastProbe = probe?.sessions.map((s) => s.day).sort().at(-1);
  const games = [...(data?.games ?? [])].sort((a, b) => b.serious - a.serious || b.sessions - a.sessions || a.title.localeCompare(b.title));
  const sessions = games.reduce((n, g) => n + g.sessions, 0);

  return (
    <>
      <header className={styles.head}>
        <p className="eyebrow left">Private</p>
        <h1 className={styles.title}>Play data</h1>
        <p className={styles.lede}>
          {data
            ? `${sessions} play${sessions === 1 ? "" : "s"} by people across ${games.filter((g) => g.sessions > 0).length} game${games.filter((g) => g.sessions > 0).length === 1 ? "" : "s"}.`
            : "How people play each game: where they stall, fall and leave."}{" "}
          Play is recorded without names, addresses or free text. Where a number of people is shown it is a number of address-days: one sender address on one UTC day.
        </p>
      </header>

      <KeyForm state={state} />

      {data ? (
        <section className={`parchment ${styles.card}`} aria-label="Collection today">
          <h2>Is play arriving?</h2>
          <div className={styles.tiles}>
            {data.counts ? (
              <>
                <Day label="Today" counts={data.counts.today} />
                <Day label="Yesterday" counts={data.counts.yesterday} />
              </>
            ) : (
              <div className={styles.tile}>
                <span className={styles.tileLabel}>Reports</span>
                <span className={styles.tileNote}>The server gave no counts.</span>
              </div>
            )}
            <div className={styles.tile}>
              <span className={styles.tileLabel}>Last export</span>
              <span className={styles.tileValue}>{data.at ? new Date(data.at).toLocaleDateString() : "none"}</span>
              <span className={styles.tileNote}>{data.at ? `at ${new Date(data.at).toLocaleTimeString()}. Reports reach this page with the next export.` : "No export has stored play for this page yet."}</span>
            </div>
            <div className={styles.tile} data-testid="play-data-probe">
              <span className={styles.tileLabel}>Probe</span>
              <span className={styles.tileValue}>{lastProbe ?? "none"}</span>
              <span className={styles.tileNote}>{lastProbe ? `${probe!.sessions.length} scripted probe play${probe!.sessions.length === 1 ? "" : "s"} arrived end to end; the newest on this day.` : "No scripted probe play has arrived yet."}</span>
            </div>
          </div>
        </section>
      ) : null}

      {index && index.across.length > 0 ? (
        <section className={`parchment ${styles.card}`}>
          <h2>The same problem in several games</h2>
          <ul className={styles.plain}>
            {index.across.map((a) => (
              <li key={`${a.kind}:${a.subject}`}>
                <strong>{a.note}</strong> {a.hurt} of {a.of} plays, in {a.games.length} games.
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data && games.length === 0 ? <p className={styles.lede}>No play has been exported yet.</p> : null}

      <div className={styles.list}>
        {games.map((g) => (
          <Link key={g.id} href={`/play-data/${g.id}`} className={`parchment ${styles.game}`} data-testid="play-data-game">
            <span className={styles.thumb}>{g.thumbUrl ? <img src={g.thumbUrl} alt="" /> : null}</span>
            <span className={styles.info}>
              <span className={styles.gameTitle}>{g.title}</span>
              <span className={styles.meta}>
                {g.sessions} play{g.sessions === 1 ? "" : "s"} from {g.people} address-day{g.people === 1 ? "" : "s"} · {g.wins} won · {Math.round(g.minutes * 10) / 10} min per play
                {g.automated ? ` · ${g.automated} automated, kept apart` : ""}
              </span>
              {g.worst ? (
                <span className={styles.worst}>
                  {g.serious > 0 ? <span className={styles.serious}>▲ Serious</span> : null} {g.worst}
                </span>
              ) : (
                <span className={styles.meta}>No findings.</span>
              )}
              <span className={styles.meta}>
                {g.findings} finding{g.findings === 1 ? "" : "s"}
                {g.serious ? `, ${g.serious} serious` : ""} · updated {g.updated.slice(0, 10)}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
