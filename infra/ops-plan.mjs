import { readFileSync } from "node:fs";

const ID = /^[a-z0-9]{8,32}$/;
const SET = /^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/;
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
  const sets = (value, what) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.some((x) => typeof x !== "string" || !SET.test(x))) {
      errors.push(`${what} must be a list of variant set names (the folders under variants/)`);
      return [];
    }
    return [...new Set(value)];
  };
  const out = { delete: "", drafts: "", only: "", expect: "", republish: "", republishApply: "false", republishMark: "false", republishSim: "false", variants: "", variantsApply: "false", variantsDown: "", variantsDownApply: "false" };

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
      if (next.republishApply === true) errors.push('republish "all" is a check only: list the games to republish them');
      else Object.assign(out, { republish: "all", republishApply: "false" });
    } else {
      const list = ids(next.republish, "republish");
      if (list.length) Object.assign(out, { republish: list.join(","), republishApply: String(next.republishApply === true), republishSim: String(next.republishSim === true) });
    }
  }

  let up = [];
  if (!(same(next.publishVariants, prev.publishVariants) && same(next.publishVariantsApply, prev.publishVariantsApply))) {
    if (next.publishVariantsApply !== undefined && typeof next.publishVariantsApply !== "boolean") errors.push("publishVariantsApply must be true or false");
    up = next.publishVariants === "all" ? ["all"] : sets(next.publishVariants, "publishVariants");
    if (up.length) Object.assign(out, { variants: up.join(","), variantsApply: String(next.publishVariantsApply === true) });
  }
  if (!(same(next.unpublishVariants, prev.unpublishVariants) && same(next.unpublishVariantsApply, prev.unpublishVariantsApply))) {
    if (next.unpublishVariantsApply !== undefined && typeof next.unpublishVariantsApply !== "boolean") errors.push("unpublishVariantsApply must be true or false");
    const down = sets(next.unpublishVariants, "unpublishVariants");
    const both = down.filter((s) => up.includes(s));
    if (down.length && up.includes("all")) errors.push('unpublishVariants does not go with publishVariants "all" in one request');
    if (both.length) errors.push(`a set is either published or taken down in one request, not both: ${both.join(", ")}`);
    if (down.length) Object.assign(out, { variantsDown: down.join(","), variantsDownApply: String(next.unpublishVariantsApply === true) });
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
    if (out.variants) console.log(`::notice title=Variants plan::${out.variantsApply === "true" ? "publish" : "dry run of publishing"} ${out.variants === "all" ? "every set" : out.variants}`);
    if (out.variantsDown) console.log(`::notice title=Variants plan::${out.variantsDownApply === "true" ? "take down" : "dry run of taking down"} ${out.variantsDown}`);
    if (out.republish) console.log(`::notice title=Republish plan::${out.republish === "all" ? "check every published game" : `${out.republishApply === "true" ? "republish" : "dry run of"} ${out.republish}`}${out.republishSim === "true" ? " at the current simulation version" : ""}${out.republishMark === "true" ? ", marking each verdict" : ""}`);
  } catch (err) {
    console.log(`::error title=Bad ops request::${String(err.message).slice(0, 200)}`);
    process.exit(1);
  }
}
