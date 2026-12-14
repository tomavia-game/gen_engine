/**
 * The six games of the match suite and the library they are matched against.
 *
 * Four are the hand-written fixtures; two are generated specs copied from stored smoke results
 * into `games/` (dialogues removed: the asset job never reads them), so a later smoke run cannot
 * change what this suite measures.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { entitySlots, type SlotNeed } from "@gen/pipeline/assets/slots";
import { entityNeeds, resolveNeeds, type Candidate } from "@gen/pipeline/assets/offline";

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(here, "../../../../..");

export interface MatchGame {
  id: string;
  label: string;
  spec: GameSpec;
}

const STORED: { id: string; label: string }[] = [
  { id: "stored_mole_shop", label: "Generated: a cosy top-view shop story (reliability-c)" },
  { id: "stored_open_city", label: "Generated: an open-world crime city (flesh-f)" },
];

const FIXTURE_LABELS: Record<string, string> = {
  side_emberwake: "Fixture: side-view mountain beacon climb",
  top_lanternfox: "Fixture: top-view lantern fox adventure",
  open_saltmarrow: "Fixture: open-world harbour city",
  open_sundered_vale: "Fixture: open-world survival valley",
};

let games: MatchGame[] | undefined;
export function matchGames(): MatchGame[] {
  return (games ??= [
    ...Object.keys(FIXTURE_LABELS).map((id) => ({ id, label: FIXTURE_LABELS[id]!, spec: FIXTURES[id]! })),
    ...STORED.map((s) => ({ ...s, spec: parseSpec(JSON.parse(readFileSync(path.join(here, "games", `${s.id}.json`), "utf8")).spec) })),
  ]);
}

let manifest: AssetManifest | undefined;
export function libraryManifest(): AssetManifest {
  return (manifest ??= JSON.parse(readFileSync(path.join(REPO, "library/manifest.json"), "utf8")) as AssetManifest);
}

export interface AskedSlot {
  need: SlotNeed;
  /** The offline shortlist, best first; the model is shown the first six. */
  candidates: Candidate[];
}

/**
 * The slots the asset job sends to the model, with their shortlists: entity slots that are not world
 * slots or portraits and have more than one candidate (AssetJob.matchEntities; with images off no title
 * card hero is pinned). Used to label the gold set and to check it covers every slot.
 */
export function askedSlots(spec: GameSpec, m: AssetManifest = libraryManifest()): AskedSlot[] {
  // The needs the asset job matches (offline.ts `entityNeeds`: the bare entity slots with the open world's and the theme's refinements).
  const needs = entityNeeds(spec);
  const offline = resolveNeeds(m, needs);
  return needs
    .filter((n) => !n.world && !n.sameAs && (offline.get(n.key)?.candidates.length ?? 0) > 1)
    .map((need) => ({ need, candidates: offline.get(need.key)!.candidates }));
}
