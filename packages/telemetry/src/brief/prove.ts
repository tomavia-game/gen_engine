import type { BriefPlace, FindingKind } from "@gen/spec";
import type { CauseWhere } from "./causes";
import { UNKNOWN, secondsText } from "./text";

const REPLAY = "After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, \"Checks before a release\") shows no stored game changed, or every changed line is explained.";
const VERSIONED = "A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).";
const TEST = "A test next to the fix fails on the old behaviour and passes on the new one.";
const CONTENT = "If the cause is this game's content: a check in `packages/verify` or a rule in `packages/pipeline` now refuses a game with this fault, with a test. A published game's JSON is never edited by hand; the game itself is mended by a republish or its creator's edit.";

const located = (p: BriefPlace) => p.quest !== undefined && p.quest !== UNKNOWN;

function stageProof(p: BriefPlace, bot: number | null): string {
  if (!located(p)) return "The reproduce command shows the bot winning the game from the start.";
  const from = p.x !== undefined ? ` from tile ${p.x},${p.y}` : "";
  return `The reproduce command ends with exit code 0: the bot finishes stage ${p.stage} of \`${p.quest}\`${from}${bot !== null ? ` (it needed ${secondsText(bot)} when the game was proved)` : ""}.`;
}

export function proveFor(kind: FindingKind, place: BriefPlace, cause: CauseWhere, bot: number | null): string[] {
  const stage = stageProof(place, bot);
  switch (kind) {
    case "stall": case "quit":
      return [stage, "The same command's second run, which follows only the guide on the screen, finishes the stage too (where the command can try it): a bot that knows the world can pass where the guide misleads people.", TEST, VERSIONED, REPLAY, CONTENT];
    case "slow": case "lost":
      return ["The reproduce command's second run, which follows only the guide on the screen, finishes the stage in about the time of the first.", TEST, VERSIONED, REPLAY];
    case "deaths": case "boss":
      return [`${stage} It is knocked down less often than before; compare the knock-downs and the health lost it prints before and after.`, TEST, ...(cause === "content" ? [CONTENT] : []), "A republish never makes a published number harder (`neverHarder` in `packages/pipeline/src/rebalance.ts`).", VERSIONED, REPLAY];
    case "mission":
      return [`${stage} It does so without failing the mission.`, TEST, VERSIONED, REPLAY, CONTENT];
    case "first_minute":
      return ["The game opens from the play page to its first objective in a browser, on the device class named in the evidence.", TEST, "`scripts/flows.sh` passes after a change to the site or the player (`CLAUDE.md`)."];
    case "fault":
      return ["The fault is provoked on purpose in a test or a browser script, and the game then goes on or says plainly what to do.", TEST, "`scripts/flows.sh` passes after a change to the site or the player (`CLAUDE.md`)."];
    case "performance":
      return ["Frame times at the same place are measured before and after on the same machine, and are lower after.", "`scripts/flows.sh` passes after a change to the player (`CLAUDE.md`)."];
    case "unused":
      return ["Nothing has to be proved unless you change something: this is information about what players find."];
    case "transport":
      return ["The end-to-end script shows every batch of a play arriving, also when one request is lost."];
  }
}
