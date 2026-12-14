/**
 * Mutation cases for the story checks (story.ts), run by mutations.test.ts beside the
 * other open-world cases: each breaks the city fixture in one way and names the code
 * and path the repair stage edits.
 */
import type { Action, GameSpec, Issue, Objective } from "@gen/spec";
import type { Want } from "../testkit";

export interface StoryCase {
  name: string;
  fixture: "open_saltmarrow";
  mutate(s: GameSpec): void;
  want: (Want & { message?: RegExp })[];
  after?(spec: GameSpec, issues: Issue[]): void;
}

const S = "open_saltmarrow" as const;
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;
const act = (title: string) => ({ title, intro: "" });
const call = (ref: string, text: string) => ({ do: "call", ref, n: 0, at: "", text }) as unknown as Action;

/** Two acts: m1 to m3 in act 1, m3b to the finale in act 2. */
function acts(s: GameSpec): void {
  s.open!.story = { acts: [act("Small Jobs"), act("The Tower")], endings: [], rival: "" };
  ["m1_wheels", "m2_hot_cargo", "m2b_loft", "m3_runner"].forEach((id) => (quest(s, id).mission!.act = 1));
  ["m3b_bagman", "m3c_file", "m4_witness", "m5_relays", "m5b_ledger", "m6_finale"].forEach((id) => (quest(s, id).mission!.act = 2));
}

const tail = (s: GameSpec, o: Partial<Objective>) => {
  quest(s, "m4_witness").stages[0]!.objective = { type: "tail", ref: "ines_larkspur", to: "palm_gazebo", ...o } as Objective;
};

export const storyCases: StoryCase[] = [
  {
    name: "story: acts in order are clean", fixture: S,
    mutate: acts,
    want: [],
    after: (_s, issues) => { if (issues.some((i) => i.code.startsWith("open.story"))) throw new Error(issues.map((i) => i.code).join(", ")); },
  },
  {
    name: "story: a mission in an act the game does not have", fixture: S,
    mutate: (s) => { acts(s); quest(s, "m5_relays").mission!.act = 3; },
    want: [{ code: "open.story_act", path: "quests[7].mission.act", message: /only 2 acts/ }],
  },
  {
    name: "story: an act with no story mission", fixture: S,
    mutate: (s) => { acts(s); s.open!.story!.acts.push(act("Epilogue")); },
    want: [{ code: "open.story_act", path: "open.story.acts[2]", message: /no story mission/ }],
  },
  {
    name: "story: a mission requires one of a later act", fixture: S,
    mutate: (s) => { acts(s); quest(s, "m3_runner").mission!.act = 2; quest(s, "m4_witness").mission!.act = 1; },
    want: [{ code: "open.story_act_order", path: "quests[6].mission.requires[0]", message: /later act 2/ }],
  },
  {
    name: "story: the finale is not in the last act", fixture: S,
    mutate: (s) => { acts(s); s.open!.story!.acts.push(act("After")); quest(s, "m5_relays").mission!.act = 3; quest(s, "m6_finale").mission!.act = 2; },
    want: [{ code: "open.story_act", path: "quests[9].mission.act", severity: "warn", message: /finale/ }],
  },
  {
    name: "story: two endings with one id and conditions on the last", fixture: S,
    mutate: (s) => {
      s.open!.story = {
        acts: [], rival: "",
        endings: [
          { id: "free", title: "Free", text: "You are free.", if: [] },
          { id: "free", title: "Gone", text: "You left town.", if: [{ type: "flag", ref: "left" } as never] },
        ],
      };
    },
    want: [
      { code: "open.story_ending", path: "open.story.endings[1].id" },
      { code: "open.story_ending", path: "open.story.endings[1].if", severity: "warn" },
    ],
  },
  {
    name: "story: set_ending names no ending", fixture: S,
    mutate: (s) => { quest(s, "m1_wheels").rewards.push({ do: "set_ending", ref: "nowhere", n: 0, at: "", text: "" } as unknown as Action); },
    want: [{ code: "open.story_ending", path: /^quests\[0\]\.rewards\[\d+\]\.ref$/, message: /not an ending/ }],
  },
  {
    name: "story: a call from nobody, and a rival who is not a character", fixture: S,
    mutate: (s) => {
      quest(s, "m1_wheels").rewards.push(call("ghost", "Hello."));
      s.open!.story = { acts: [], endings: [], rival: "the_ghost" };
    },
    want: [
      { code: "open.story_ref", path: /^quests\[0\]\.rewards\[\d+\]\.ref$/, message: /not a character/ },
      { code: "open.story_ref", path: "open.story.rival" },
    ],
  },
  {
    name: "story: a tail of nobody to nowhere, with a timer", fixture: S,
    mutate: (s) => { tail(s, { ref: "nobody", to: "nowhere" }); quest(s, "m4_witness").stages[0]!.timer = 3; },
    want: [
      { code: "open.story_tail", path: "quests[6].stages[0].objective.ref" },
      { code: "open.story_tail", path: "quests[6].stages[0].objective.to", message: /not a landmark/ },
      { code: "open.story_tail", path: "quests[6].stages[0].timer", severity: "warn" },
    ],
  },
  {
    name: "story: a tail into a place no road reaches", fixture: S,
    mutate: (s) => tail(s, { to: "queen_office" }),
    want: [{ code: "open.story_tail", path: "quests[6].stages[0].objective.to", message: /no road/ }],
  },
  {
    name: "story: a stage fails when seen but the player cannot sneak", fixture: S,
    mutate: (s) => {
      s.player.abilities = s.player.abilities.filter((a) => a !== "sneak");
      for (const q of s.quests) q.rewards = q.rewards.filter((a) => !(a.do === "grant_ability" && a.ref === "sneak"));
      quest(s, "m4_witness").stages[0]!.fail = [{ kind: "spotted", ref: "nightjar" } as never];
    },
    want: [{ code: "open.story_no_sneak", path: "quests[6].stages[0].fail[0]", severity: "warn" }],
  },
  {
    // Issue #40 (Woolwind): the choice that picks the ending opens only once the finale is won.
    name: "story: an ending's choice offered only after the finale", fixture: S,
    mutate: (s) => {
      const d = s.dialogues.find((x) => x.id === "marrow_talk")!;
      d.starts[0]!.if = [{ test: "quest", ref: "m6_finale", op: "done", n: 0 }];
    },
    want: [
      { code: "open.ending_unreachable", path: "open.story.endings[0].if", message: /ledger_gulls/ },
      { code: "open.ending_unreachable", path: "open.story.endings[1].if", message: /ledger_press/ },
    ],
  },
  {
    // Issue #40 (Fog and Rye): the choice sits only in a mission's offer conversation.
    name: "story: an ending's choice only in an offer conversation", fixture: S,
    mutate: (s) => {
      const d = s.dialogues.find((x) => x.id === "marrow_talk")!;
      d.starts[0]!.if = [{ test: "quest", ref: "m5_relays", op: "done", n: 0 }, { test: "quest", ref: "m5b_ledger", op: "inactive", n: 0 }];
    },
    want: [{ code: "open.ending_unreachable", path: "open.story.endings[0].if" }],
  },
  {
    name: "story: an ending's choice a choice stage waits on is met", fixture: S,
    mutate: (s) => {
      const d = s.dialogues.find((x) => x.id === "marrow_talk")!;
      d.starts[0]!.if = [{ test: "quest", ref: "m6_finale", op: "inactive", n: 0 }, { test: "flag", ref: "ledger_gulls", op: "not", n: 0 }];
      for (const c of d.nodes.find((n) => n.id === "deal")!.choices) c.do.push({ do: "set_flag", ref: "ledger_decided", n: 0, at: "", text: "" });
      quest(s, "m5b_ledger").stages[0]!.objective = { type: "choice", ref: "ledger_decided", to: "", n: 1 };
    },
    want: [],
    after: (_s, issues) => { if (issues.some((i) => i.code === "open.ending_unreachable")) throw new Error("ending reported unreachable"); },
  },
];
