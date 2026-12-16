/**
 * The never-folded lines of a change list are few by construction (second review of round C, item 4): each kind is
 * folded beyond its bound in REVISION_NEVER_CUT (@gen/spec) into one line that names a few and counts the rest, so
 * the longest list the pipeline can produce is REVISION_LIMITS.changeLinesMax and the server and the web, which keep
 * lists up to that bound, never cut one. Lines are told apart by their own wording (answer.ts, already.ts, truth.ts,
 * run.ts retunedLines, cover.ts, asked.ts).
 */
import { REVISION_NEVER_CUT as B } from "@gen/spec";

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
/** A count in words: "six", "21". */
export const countWord = (n: number) => WORDS[n] ?? String(n);
const capFirst = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

interface Kind {
  test: RegExp;
  max: number;
  /** The one line for all of them, when there are more than `max`. */
  fold(lines: string[]): string;
}

const nameOf = (re: RegExp) => (l: string) => re.exec(l)?.[1] ?? l;
const firstThree = (names: string[]) => `${names.slice(0, 3).join(", ")} and ${countWord(names.length - 3)} more`;

const KINDS: Kind[] = [
  {
    // asked.ts: a part of the request the built change does not answer.
    test: /^Not done: /,
    max: B.notDone,
    fold: (ls) => {
      const asks = ls.map(nameOf(/^Not done: (.+?): /));
      return `Not done: ${countWord(asks.length)} parts of your request, among them ${asks.slice(0, 3).map((a) => `"${a}"`).join(", ")}.`;
    },
  },
  {
    test: /^(.+?) (already has that name|is already called that)/,
    max: B.alreadyNamed,
    fold: (ls) => `${firstThree(ls.map(nameOf(/^(.+?) (already has that name|is already called that)/)))} already had those names, so nothing needed renaming.`,
  },
  {
    test: /^This game has no setting for /,
    max: B.missing,
    fold: (ls) => {
      const names = ls.map(nameOf(/^This game has no setting for (.+?)\.$/));
      return `This game has no setting for ${names.slice(0, 3).join(", ")} or ${countWord(names.length - 3)} more things you asked to change.`;
    },
  },
  {
    test: /number of waves|now happens after wave|^Changed "after wave/,
    max: B.truth,
    fold: (ls) => `Corrected the number of waves in ${ls.length} lines to match the game.`,
  },
  {
    test: /^Our playtest also re-balanced /,
    max: B.retuned,
    fold: (ls) => `Our playtest also re-balanced ${firstThree(ls.map(nameOf(/^Our playtest also re-balanced (.+?), so the game/)))}, so the game can still be finished.`,
  },
];

/** cover.ts's lines for balance that moved: "<Name>: damage higher." */
const BALANCE: Kind = {
  test: /^.+?: .*\b(higher|lower|changed)\.$/,
  max: B.balance,
  fold: (ls) => `How hard ${firstThree(ls.map(nameOf(/^(.+?): /)))} are also changed.`,
};

/**
 * The never-folded lines with each kind folded beyond its bound, in the order they came. `balance` are cover.ts's
 * balance lines (told apart by the caller, not by their words).
 */
export function foldNeverCut(lines: readonly string[], balance: readonly string[] = []): string[] {
  const out: string[] = [];
  const groups = new Map<Kind, string[]>();
  const slot = new Map<Kind, number>();
  const put = (k: Kind, l: string) => {
    if (!groups.has(k)) {
      groups.set(k, []);
      slot.set(k, out.length);
      out.push("");
    }
    groups.get(k)!.push(l);
  };
  for (const l of lines) {
    const k = KINDS.find((x) => x.test.test(l));
    if (k) put(k, l);
    else out.push(l);
  }
  for (const l of balance) put(BALANCE, l);
  // Each kind's lines stand where its first line stood: all of them, or the one line that folds them.
  const result: string[] = [];
  for (let i = 0; i < out.length; i++) {
    const k = [...slot].find(([, at]) => at === i)?.[0];
    if (!k) {
      result.push(out[i]!);
      continue;
    }
    const ls = groups.get(k)!;
    if (ls.length <= k.max) result.push(...ls);
    else result.push(capFirst(k.fold(ls)));
  }
  return result;
}

/** "The Brass Owl was kept ...", "A, B and C were kept ...", "Nine enemies and bosses were kept ...: A, B, C and six more." */
export function keptLine(names: readonly string[]): string[] {
  if (!names.length) return [];
  if (names.length === 1) return [`${capFirst(names[0]!)} was kept at its earlier strength.`];
  if (names.length <= 3) return [`${capFirst(list([...names]))} were kept at their earlier strength.`];
  return [`${capFirst(countWord(names.length))} enemies and bosses were kept at their earlier strength: ${firstThree([...names])}.`];
}
