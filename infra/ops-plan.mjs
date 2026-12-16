// What an ops request asks for that the commit before it did not: the plan ops-request.yml acts on.
//
//   node infra/ops-plan.mjs <previous ops-request.json> <new ops-request.json>
//
// Prints key=value lines (the workflow appends them to $GITHUB_OUTPUT). A line left in the file from an
// earlier request does nothing on a later push: only what CHANGED since the previous commit is acted on.
//   delete=<ids newly listed in deleteGames>
//   drafts=<"" | dry-run | apply | only>   only=<ids>   expect=<count>
//       acts when publishDrafts or publishDraftsCount changed. "apply" (every old draft) needs
//       publishDraftsCount, the number a dry run printed, so it cannot happen by a leftover or by guesswork.
//   republish=<ids>   republishApply=<true|false>
//       acts when republish or republishApply changed. republish may be "all": a check of every
//       published game that never publishes. republishMark=true (a check only) records each verdict
//       on its game, where that game's creator can see it.
//   republishSim=<true|false>
//       with republish: each named game is verified and published at the current simulation version
//       (its numbers never made harder). Named games only: refused with "all".
// Exits 1 with an ::error line on a malformed request; nothing is printed to act on then.
import { readFileSync } from "node:fs";

const ID = /^[a-z0-9]{8,32}$/;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function plan(prev, next) {
  const errors = [];
  const ids = (value, what) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.some((x) => typeof x !== "string" || !ID.test(x))) {
      errors.push(`${what} must be a list of game ids`);
      return [];
    }
    return [...new Set(value)];
  };
  const out = { delete: "", drafts: "", only: "", expect: "", republish: "", republishApply: "false", republishMark: "false", republishSim: "false" };

  const had = new Set(ids(prev.deleteGames, "the previous deleteGames").map(String));
  out.delete = ids(next.deleteGames, "deleteGames").filter((id) => !had.has(id)).join(",");

  const drafts = next.publishDrafts;
  if (drafts !== undefined && drafts !== null && !(same(drafts, prev.publishDrafts) && same(next.publishDraftsCount, prev.publishDraftsCount))) {
    if (Array.isArray(drafts)) {
      const only = ids(drafts, "publishDrafts");
      if (only.length) Object.assign(out, { drafts: "only", only: only.join(",") });
    } else if (drafts === "dry-run") out.drafts = "dry-run";
    else if (drafts === "apply") {
      const n = next.publishDraftsCount;
      if (!Number.isInteger(n) || n < 0) errors.push('publishDrafts "apply" needs publishDraftsCount: the number of drafts the dry run printed');
      else Object.assign(out, { drafts: "apply", expect: String(n) });
    } else errors.push('publishDrafts must be "dry-run", "apply" or a list of game ids');
  }

  if (!(same(next.republish, prev.republish) && same(next.republishApply, prev.republishApply) && same(next.republishMark, prev.republishMark) && same(next.republishSim, prev.republishSim))) {
    if (next.republishSim !== undefined && typeof next.republishSim !== "boolean") errors.push("republishSim must be true or false");
    if (next.republishSim === true && next.republish === "all") errors.push('republishSim goes with named games, never with republish "all"');
    if (next.republishSim === true && !Array.isArray(next.republish)) errors.push("republishSim needs republish: the list of games to bring to the current simulation version");
    if (next.republishMark !== undefined && typeof next.republishMark !== "boolean") errors.push("republishMark must be true or false");
    if (next.republishMark === true && next.republishApply === true) errors.push("republishMark goes with a check, not with republishApply");
    out.republishMark = String(next.republishMark === true);
    if (next.republishApply !== undefined && typeof next.republishApply !== "boolean") errors.push("republishApply must be true or false");
    if (next.republish === "all") {
      // Every published game can only be checked, never republished in one request.
      if (next.republishApply === true) errors.push('republish "all" is a check only: list the games to republish them');
      else Object.assign(out, { republish: "all", republishApply: "false" });
    } else {
      const list = ids(next.republish, "republish");
      if (list.length) Object.assign(out, { republish: list.join(","), republishApply: String(next.republishApply === true), republishSim: String(next.republishSim === true) });
    }
  }
  return { out, errors };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const read = (p) => {
    const v = JSON.parse(readFileSync(p, "utf8"));
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error(`${p} is not a JSON object`);
    return v;
  };
  try {
    const { out, errors } = plan(read(process.argv[2]), read(process.argv[3]));
    if (errors.length) {
      for (const e of errors) console.log(`::error title=Bad ops request::${e}`);
      process.exit(1);
    }
    for (const [k, v] of Object.entries(out)) console.log(`${k}=${v}`);
    if (out.republish) console.log(`::notice title=Republish plan::${out.republish === "all" ? "check every published game" : `${out.republishApply === "true" ? "republish" : "dry run of"} ${out.republish}`}${out.republishSim === "true" ? " at the current simulation version" : ""}${out.republishMark === "true" ? ", marking each verdict" : ""}`);
  } catch (err) {
    console.log(`::error title=Bad ops request::${String(err.message).slice(0, 200)}`);
    process.exit(1);
  }
}
