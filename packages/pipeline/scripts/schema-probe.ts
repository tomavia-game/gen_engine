/**
 * Which authoring schemas Claude's strict decoding accepts. For each
 * candidate the request streams and is aborted at the first event, so an
 * accepted schema costs only a few input tokens; a rejected one returns 400
 * at once. Writes <out>/_probe.json.
 *
 *   tsx scripts/schema-probe.ts <out dir> [model]
 */
import Anthropic from "@anthropic-ai/sdk";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import {
  assetMatchSchema, briefSchema, encountersSchema, narrativeSchema, skeletonSchema, tablesSchema, visualSchema,
} from "../src/authoring/schemas";
import { briefOpenSchema, craftingSchema, missionsSchema, sandboxSchema } from "../src/authoring/open";
import { OPEN_SKELETON_PARTS, BRIEF_EXTRA_KEYS } from "../src/authoring/schemas";
import { intakeSchema } from "../src/authoring/intake";
import { loosen, pick, schemaSize, type JsonSchema } from "../src/schema/builder";

const [outDir = "smoke-results", model = "claude-sonnet-5-5"] = process.argv.slice(2);
const client = new Anthropic({ maxRetries: 0 });

async function probe(name: string, schema: JsonSchema): Promise<{ name: string; size: number; chars: number; ok: boolean; error?: string }> {
  const size = schemaSize(schema);
  const chars = JSON.stringify(schema).length;
  try {
    // A 400 (schema rejected) throws here; an accepted schema starts streaming and is cut off at the first event.
    const stream = await client.messages.create({
      model, max_tokens: 64, stream: true,
      messages: [{ role: "user", content: "Reply with any JSON matching the schema." }],
      output_config: { effort: "low", format: { type: "json_schema", schema: schema as unknown as Record<string, unknown> } },
    });
    for await (const _ev of stream) break;
    return { name, size, chars, ok: true };
  } catch (err) {
    const msg = String((err as Error).message);
    if (/abort/i.test(msg)) return { name, size, chars, ok: true };
    return { name, size, chars, ok: false, error: msg.slice(0, 200) };
  }
}

process.on("unhandledRejection", (e) => console.log(`::warning title=probe::unhandled ${String((e as Error)?.message ?? e).slice(0, 200)}`));

const sk = skeletonSchema("side").json;
const keys = Object.keys(sk.properties!);
const groups: Record<string, string[]> = {
  cast: ["player", "weapons", "enemies", "bosses", "npcs", "items", "upgrades", "progression"],
  regions: ["regions", "start"],
  logic: ["objects", "quests", "rules", "win", "lose"],
  cast_fighters: ["player", "weapons", "enemies", "bosses"],
  cast_people: ["npcs", "items", "upgrades", "progression"],
  cast_people_fighters: ["player", "weapons", "enemies", "bosses", "npcs"],
  cast_things: ["items", "upgrades", "progression"],
  logic_quests: ["quests", "win", "lose"],
  logic_quests_objects: ["objects", "quests", "win", "lose"],
  logic_rules_objects: ["objects", "rules"],
  logic_quests_rules: ["quests", "rules", "win", "lose"],
  regions_objects: ["regions", "start", "objects"],
};
const candidates: [string, JsonSchema][] = [
  ...keys.map((k) => [`skeleton.${k}`, pick(sk, [k])] as [string, JsonSchema]),
  ...Object.entries(groups).flatMap(([g, ks]) => [[`skeleton[${g}]`, pick(sk, ks)], [`skeleton[${g}] loose2`, loosen(pick(sk, ks), 2)]] as [string, JsonSchema][]),
  ["skeleton full", sk],
  ["intake", intakeSchema().json],
  ["brief", briefSchema("side").json],
  ["narrative", narrativeSchema().json],
  ["encounters", encountersSchema().json],
  ["tables", tablesSchema().json],
  ["asset_match", assetMatchSchema().json],
  ["visual", visualSchema().json],
  // Open worlds (docs/OPENWORLD.md): the new sections and the open variants of existing parts.
  ["open.brief_open", briefOpenSchema().json],
  ["open.sandbox", sandboxSchema().json],
  ["open.crafting", craftingSchema().json],
  ["open.missions", missionsSchema().json],
  ["open.skeleton[logic]", pick(skeletonSchema("top", true).json, [...OPEN_SKELETON_PARTS.logic])],
  ["open.skeleton[regions]", pick(skeletonSchema("top", true).json, [...OPEN_SKELETON_PARTS.regions])],
  ["open.skeleton[fighters]", pick(skeletonSchema("top", true).json, [...OPEN_SKELETON_PARTS.fighters])],
  ["open.skeleton[people]", pick(skeletonSchema("top", true).json, [...OPEN_SKELETON_PARTS.people])],
  ["open.brief core", pick(briefSchema("top", true).json, Object.keys(briefSchema("top", true).json.properties!).filter((k) => !(BRIEF_EXTRA_KEYS as readonly string[]).includes(k)))],
  ["open.encounters", encountersSchema(true).json],
];

const results = [];
for (const [name, schema] of candidates) {
  const r = await probe(name, schema).catch((e) => ({ name, size: 0, chars: 0, ok: false, error: `probe crashed: ${String(e)}` }));
  results.push(r);
  console.log(`${r.ok ? "ok  " : "FAIL"} ${name} size=${r.size} chars=${r.chars}${r.error ? ` ${r.error.slice(0, 90)}` : ""}`);
}
await writeFile(path.join(outDir, "_probe.json"), JSON.stringify({ model, at: new Date().toISOString(), results }, null, 1) + "\n");
console.log(`::notice title=probe::${results.filter((r) => r.ok).length}/${results.length} schemas accepted by ${model}; rejected: ${results.filter((r) => !r.ok).map((r) => r.name).join(", ")}`);
