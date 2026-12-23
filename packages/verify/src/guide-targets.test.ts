import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameSpec, ObjectiveTarget } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { playFromStart } from "./dynamic/from-start";

const SECONDS = 240;
const EVERY = 30;

const RECORDED: Record<string, string> = {
  side_emberwake: "8:4812c32e9869b845",
  top_lanternfox: "22:108c752b72d51564",
  open_saltmarrow: "31:1b4f18d496786ce1",
  open_sundered_vale: "83:eeac6020806cf040",
};

function point(t: ObjectiveTarget | null | undefined): string {
  if (!t) return "-";
  return t.entity !== undefined ? `${t.area}:e${t.entity}:${t.label}` : `${t.area}:${Math.round(t.x * 10)}:${Math.round(t.y * 10)}:${t.label}`;
}

export function targetTrace(spec: GameSpec): string {
  const rows: string[] = [];
  let last = "";
  playFromStart(spec, { seconds: SECONDS }, (state) => {
    if (state.tick % EVERY) return;
    const row = [point(state.guide?.target), ...state.quests.filter((q) => q.state === "active").map((q) => `${q.id}@${q.stage}=${point(q.target)}`)].join("|");
    if (row === last) return;
    last = row;
    rows.push(`${state.tick} ${row}`);
  });
  return `${rows.length}:${createHash("sha256").update(rows.join("\n")).digest("hex").slice(0, 16)}`;
}

describe("the guide's targets for the reference games are the recorded ones", () => {
  it.each(Object.keys(FIXTURES))("%s", (name) => {
    const got = targetTrace(FIXTURES[name]!);
    if (process.env.GEN_RECORD_TARGETS) appendFileSync(process.env.GEN_RECORD_TARGETS, `  ${name}: "${got}",\n`);
    else expect(got).toBe(RECORDED[name]);
  }, 180_000);
});
