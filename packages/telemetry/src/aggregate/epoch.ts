/**
 * Content epochs: a game's play data belongs to the versions since the last publish whose
 * reason was not a controls save. The accumulator stays per version; every number the files
 * show for a game comes from the merged accumulator of the versions in its latest epoch with
 * data, so a controls-only version does not reset a game's numbers and a revised boss does not
 * inherit the old boss's.
 */
import { mergeVer, newVerAcc, type GameAcc, type VerAcc } from "./acc";

/** Versions that begin an epoch, ascending, per game. A game without an entry is one epoch from version 1. */
export type EpochMap = Record<string, readonly number[]>;

export const ONE_EPOCH: readonly number[] = [1];

/** The epoch a version belongs to: the largest epoch start at or before it (0 for versions before the first). */
export function epochStart(epochs: readonly number[], version: number): number {
  let best = 0;
  for (const e of epochs) if (e <= version && e > best) best = e;
  return best;
}

/** One section (people's or automated) of a game merged over its latest epoch with data. */
export interface GameView {
  game: string;
  /** The newest version with data in the epoch, the epoch's first version, and every version with data in it (descending). */
  version: number;
  epoch: number;
  versions: number[];
  v: VerAcc;
}

const hasData = (v: VerAcc) => v.batches > 0 || v.began > 0;

/**
 * The latest epoch of a section that has sessions that began play (else any batch), merged.
 * Null when the section has no data.
 */
export function sectionView(game: string, section: Record<string, VerAcc> | undefined, epochs: readonly number[] = ONE_EPOCH): GameView | null {
  if (!section) return null;
  const vers = Object.keys(section).map(Number).filter((n) => hasData(section[String(n)]!)).sort((a, b) => b - a);
  const pick = vers.find((n) => section[String(n)]!.began > 0) ?? vers[0];
  if (pick === undefined) return null;
  const start = epochStart(epochs, pick);
  const next = Math.min(...epochs.filter((e) => e > start), Infinity);
  const members = vers.filter((n) => n >= start && n < next);
  const v = newVerAcc();
  for (const n of [...members].sort((a, b) => a - b)) mergeVer(v, section[String(n)]!);
  return { game, version: members[0]!, epoch: start, versions: members, v };
}

export function humanView(acc: GameAcc, epochs?: readonly number[]): GameView | null {
  return sectionView(acc.game, acc.versions, epochs);
}

export function autoView(acc: GameAcc, epochs?: readonly number[]): GameView | null {
  return sectionView(acc.game, acc.auto, epochs);
}
