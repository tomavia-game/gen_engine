"use client";

import { useEffect, useRef, useState } from "react";
import { SHOTS_LIMITS, type GameBundle, type Job, type Shot } from "@gen/spec";
import { api } from "../../lib/api";
import { toShots } from "../../lib/shots";
import { IS_MOCK } from "../../lib/site";
import { Player } from "../player/Player";

/**
 * If the player has not handed back screenshots by then, upload none so the
 * pipeline is not stuck waiting on this browser (the server decides what an
 * empty visual check means). Matches the server's slow wait (it applies once
 * this browser has said it started), plus a little for the poll that found the job.
 */
const GIVE_UP_MS = IS_MOCK ? 4_000 : SHOTS_LIMITS.slowWaitMs + 5_000;

/**
 * While the job is `needs_shots`: load the draft bundle, run the real player
 * off screen in verification mode, and upload its screenshots.
 */
export function ShotTaker({ job, onUploaded }: { job: Job; onUploaded(job: Job): void }) {
  const [bundle, setBundle] = useState<GameBundle | null>(null);
  const sent = useRef(false);
  const sendRef = useRef<(shots: Shot[]) => Promise<void>>(async () => {});
  const url = job.draftBundleUrl;

  useEffect(() => {
    if (!url) return;
    let alive = true;

    async function send(shots: Shot[]) {
      if (sent.current || !alive) return;
      sent.current = true;
      try {
        onUploaded(await api.postShots(job.id, shots));
      } catch {
        sent.current = false; // let the next attempt (or the fallback) try again
      }
    }
    sendRef.current = send;

    api
      .getBundle(url)
      .then((b) => {
        if (!alive) return;
        setBundle(b);
        // Ask the server to wait for a slow render; a failure only means it waits the short time.
        api.postShotsStarted(job.id).catch(() => undefined);
      })
      .catch(() => void send([]));
    const timer = setTimeout(() => void send([]), GIVE_UP_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [url, job.id, onUploaded]);

  if (!bundle) return null;
  return (
    <div
      aria-hidden="true"
      // inert keeps the hidden game out of the tab order and away from assistive tech
      {...{ inert: true }}
      style={{ position: "fixed", left: -10_000, top: 0, width: 960, height: 540, overflow: "hidden", pointerEvents: "none" }}
    >
      <Player
        spec={bundle.spec}
        assets={bundle.assets}
        balance={bundle.balance}
        onShots={async (raw) => {
          await sendRef.current(await toShots(raw));
        }}
      />
    </div>
  );
}
