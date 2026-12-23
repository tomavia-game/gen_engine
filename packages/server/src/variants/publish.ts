import type { GameBundle, VariantMark } from "@gen/spec";
import { updateGame } from "../games";
import { assetKey, versionKeys } from "../keys";
import { variantSets } from "../pipeline";
import { publishVersion } from "../publish";
import type { Storage, StoredGame } from "../storage/types";
import { variantGames } from "./list";
import { variantThumb } from "./thumb";

export interface VariantOutcome {
  set: string;
  key: string;
  id: string;
  title: string;
  outcome: "would_publish" | "published" | "would_relabel" | "relabelled" | "unchanged" | "not_built" | "stale" | "skipped" | "would_unpublish" | "unpublished";
  version?: number;
  note: string;
}

type Deps = { storage: Storage };
type VariantSet = variantSets.VariantSet;
type ReadRepo = variantSets.ReadRepo;
const { markOf, readBuilt, reportPath, SetError, variantGameId, variantInput, variantTitle } = variantSets;

function comparable(bundle: GameBundle): string {
  const human = bundle.human ? { ...(bundle.human as unknown as Record<string, unknown>) } : undefined;
  if (human) delete human.ms;
  return JSON.stringify({ spec: bundle.spec, assets: bundle.assets, balance: bundle.balance, ...(human ? { human } : {}) });
}

const sameMark = (a: VariantMark | undefined, b: VariantMark) => JSON.stringify(a ?? null) === JSON.stringify(b);

function whyNotBuilt(set: VariantSet, key: string, read: ReadRepo): string {
  try {
    const report = JSON.parse(read(reportPath(set.id)) ?? "null") as variantSets.BuildReport | null;
    const row = report?.rows?.find((r) => r.key === key);
    if (row && row.outcome !== "proved") return `the build did not prove it${row.codes?.length ? ` [${row.codes.join(", ")}]` : ""}${row.notes[0] ? `: ${row.notes[0].slice(0, 160)}` : ""}`;
  } catch {
    return "it has no built file and the set's build report cannot be read";
  }
  return "it has no built file: run the build and commit built/";
}

export async function publishVariants(deps: Deps, sets: VariantSet[], read: ReadRepo, opts: { apply: boolean }): Promise<VariantOutcome[]> {
  const { storage } = deps;
  const out: VariantOutcome[] = [];
  for (const set of sets) {
    for (const v of set.variants) {
      const id = variantGameId(set.id, v.key);
      const mark = markOf(set, v);
      const row = { set: set.id, key: v.key, id, title: "" };
      try {
        const input = variantInput(set, v.key, read);
        row.title = variantTitle(input.baseTitle, mark);
        const built = readBuilt(set, v.key, read);
        if (!built) {
          out.push({ ...row, outcome: "not_built", note: whyNotBuilt(set, v.key, read) });
          continue;
        }
        if (built.built.input !== input.hash) {
          out.push({ ...row, outcome: "stale", note: "the set or its base changed after this variant was built: build it again and commit built/" });
          continue;
        }
        const bundle: GameBundle = { ...built.bundle, assets: { ...built.bundle.assets, base: storage.libraryBase() } };
        const cur = await storage.getGame(id);
        if (cur && !cur.variant) {
          out.push({ ...row, outcome: "skipped", note: "a game that is not a variant already has this id" });
          continue;
        }
        const stored = cur && cur.version > 0 ? await storage.getFile(versionKeys(id, cur.version).bundle) : null;
        const sameBundle = !!stored && comparable(JSON.parse(new TextDecoder().decode(stored)) as GameBundle) === comparable(bundle);
        const thumb = variantThumb(mark, input.baseTitle);
        const thumbKey = assetKey(id, "variant.svg", thumb, "image/svg+xml");
        if (cur && sameBundle) {
          const sameLabel = sameMark(cur.variant, mark) && cur.title === row.title && cur.thumbUrl === storage.publicUrl(thumbKey);
          if (cur.published && sameLabel) {
            out.push({ ...row, outcome: "unchanged", version: cur.version, note: `version ${cur.version} is already this build` });
            continue;
          }
          const back = !cur.published;
          if (!opts.apply) {
            out.push({ ...row, outcome: back ? "would_publish" : "would_relabel", version: cur.version, note: back ? `back in the gallery as version ${cur.version}, the game unchanged` : "same game, new label or picture; no new version" });
            continue;
          }
          await storage.putFile(thumbKey, thumb, { contentType: "image/svg+xml" });
          await updateGame(deps, id, (g) => ({ ...g, title: row.title, variant: mark, thumbUrl: storage.publicUrl(thumbKey), published: true, updatedAt: Date.now() }));
          out.push({ ...row, outcome: back ? "published" : "relabelled", version: cur.version, note: back ? `back in the gallery as version ${cur.version}, the game unchanged` : "label and picture updated; no new version" });
          continue;
        }
        const next = (cur?.version ?? 0) + 1;
        if (!opts.apply) {
          out.push({ ...row, outcome: "would_publish", version: next, note: cur ? `next version ${next}` : "new game, version 1" });
          continue;
        }
        await storage.putFile(thumbKey, thumb, { contentType: "image/svg+xml" });
        const meta = bundle.spec.meta;
        const res = await publishVersion(deps, {
          gameId: id, bundle, reason: "variant", create: { jobId: "", editTokenHash: "" }, variant: mark, title: row.title, thumbUrl: storage.publicUrl(thumbKey),
          ...(meta.mature ? { mature: { themes: meta.themes ?? [] } } : {}),
        });
        out.push({ ...row, outcome: "published", version: res.version, note: `version ${res.version}` });
      } catch (err) {
        out.push({ ...row, outcome: "skipped", note: err instanceof SetError ? err.message.slice(0, 300) : String((err as Error).message).slice(0, 200) });
      }
    }
  }
  return out;
}

export async function unpublishVariants(deps: Deps, setIds: string[], opts: { apply: boolean }): Promise<VariantOutcome[]> {
  const out: VariantOutcome[] = [];
  for (const set of [...new Set(setIds)]) {
    const games: StoredGame[] = await variantGames(deps.storage, set);
    for (const g of games) {
      const row = { set, key: g.variant!.key, id: g.id, title: g.title, version: g.version };
      if (!opts.apply) {
        out.push({ ...row, outcome: "would_unpublish", note: "would leave the gallery; its record and files stay" });
        continue;
      }
      try {
        await updateGame(deps, g.id, (cur) => (cur.published ? { ...cur, published: false, updatedAt: Date.now() } : null));
        out.push({ ...row, outcome: "unpublished", note: "left the gallery; its record and files stay" });
      } catch (err) {
        out.push({ ...row, outcome: "skipped", note: String((err as Error).message).slice(0, 200) });
      }
    }
  }
  return out;
}
