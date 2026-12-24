import { mergeVer, newVerAcc, type GameAcc, type VerAcc } from "./acc";

export type EpochMap = Record<string, readonly number[]>;

export const ONE_EPOCH: readonly number[] = [1];

export function epochStart(epochs: readonly number[], version: number): number {
  let best = 0;
  for (const e of epochs) if (e <= version && e > best) best = e;
  return best;
}

export interface GameView {
  game: string;
  version: number;
  epoch: number;
  versions: number[];
  v: VerAcc;
}

const hasData = (v: VerAcc) => v.batches > 0 || v.began > 0;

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
