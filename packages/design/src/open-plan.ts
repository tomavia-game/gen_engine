import type { OpenFamily, ObjectiveType } from "@gen/spec";

export const FINALE_FORMS = {
  escape: {
    label: "Escape",
    desc: "Get out with everybody after you: set something off or pick something up at the far end of the world, lose the pursuit and reach a safe place.",
    ends: ["escape", "reach", "drive"],
  },
  defence: {
    label: "Last stand",
    desc: "Hold one place until something finishes. What the player did before the finale decides what the place is defended with.",
    ends: ["defend", "survive"],
  },
  race: {
    label: "Against time",
    desc: "Get across the world before something happens: a route of named places, a timer, and no fight in the way of it.",
    ends: ["race", "drive", "reach", "deliver"],
  },
  theft: {
    label: "Theft",
    desc: "Take one thing from the place everybody watches and bring it to where it belongs.",
    ends: ["steal", "collect", "deliver", "reach"],
  },
  choice: {
    label: "Decision",
    desc: "Stand in front of the two people who want opposite things and decide between them. What the player did decides what each of them offers.",
    ends: ["choice", "talk"],
  },
  fight: {
    label: "Fight",
    desc: "Fight the one opponent the whole story is about.",
    ends: ["defeat", "clear"],
  },
} as const satisfies Record<string, { label: string; desc: string; ends: readonly ObjectiveType[] }>;
export type FinaleForm = keyof typeof FINALE_FORMS;
export const FINALE_FORM_IDS = Object.keys(FINALE_FORMS) as FinaleForm[];
export const isFinaleForm = (x: string): x is FinaleForm => Object.hasOwn(FINALE_FORMS, x);

const provedForm = (family: OpenFamily, form: FinaleForm): FinaleForm => ((form === "race" || form === "theft") && family !== "city" ? "escape" : form);

export interface OpenPlan {
  districts: number;
  acts: number[];
  lead: ObjectiveType[];
  finale: FinaleForm;
  boss: boolean;
}

export const OPEN_PLAN = {
  districts: { min: 3, max: 7 },
  acts: { min: 1, max: 4 },
  perAct: { min: 1, max: 5 },
  missions: { min: 4, max: 12 },
  lead: 3,
  byLength: {
    quick: { districts: [3, 4], missions: [4, 6] },
    standard: { districts: [3, 6], missions: [5, 9] },
    long: { districts: [5, 7], missions: [8, 12] },
  },
} as const;

export interface OpenPlanContext {
  seed: number;
  family: OpenFamily;
  length: string;
  fights: boolean;
}

export interface OpenPlanWish {
  districts?: number;
  acts?: readonly number[];
  lead?: readonly string[];
  finale?: string;
  boss?: boolean;
}

const LEADS: Record<"city" | "survival" | "core", readonly (readonly ObjectiveType[])[]> = {
  city: [["tail", "steal", "escape"], ["escort", "drive", "talk"], ["discover", "talk", "activate"], ["race", "deliver", "chase"], ["destroy", "clear", "escape"], ["collect", "choice", "tail"]],
  survival: [["gather", "craft", "build"], ["tame", "escort", "gather"], ["discover", "craft", "activate"], ["build", "defend", "gather"], ["collect", "deliver", "craft"]],
  core: [["escort", "drive", "talk"], ["discover", "collect", "activate"], ["race", "deliver", "drive"], ["clear", "destroy", "escort"], ["talk", "choice", "tail"]],
};
const FIGHTING: ReadonlySet<string> = new Set(["defeat", "clear", "destroy", "chase", "defend", "survive"]);

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));
const boundsOf = (length: string) => OPEN_PLAN.byLength[length as keyof typeof OPEN_PLAN.byLength] ?? OPEN_PLAN.byLength.standard;

function dealer(seed: number): (n: number) => number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  return (n) => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0;
    return h % n;
  };
}

function actsOf(total: number, count: number, deal: (n: number) => number): number[] {
  const acts = Array.from({ length: count }, () => Math.floor(total / count));
  for (let left = total % count; left > 0; left--) acts[(deal(count) + left) % count]!++;
  return acts.map((n) => clamp(n, OPEN_PLAN.perAct.min, OPEN_PLAN.perAct.max));
}

export function dealOpenPlan(ctx: OpenPlanContext): OpenPlan {
  const deal = dealer(ctx.seed);
  const { districts, missions } = boundsOf(ctx.length);
  const between = ([lo, hi]: readonly [number, number]) => lo + deal(hi - lo + 1);
  const total = between(missions);
  const forms = FINALE_FORM_IDS.filter((f) => ctx.fights || (f !== "fight" && f !== "defence"));
  const finale = provedForm(ctx.family, forms[deal(forms.length)]!);
  const leads = LEADS[ctx.family === "both" ? "survival" : ctx.family].map((l) => l.filter((t) => ctx.fights || !FIGHTING.has(t)));
  return {
    districts: between(districts), acts: actsOf(total, clamp(1 + deal(4), Math.ceil(total / OPEN_PLAN.perAct.max), Math.min(OPEN_PLAN.acts.max, Math.floor(total / 2))), deal),
    lead: [...leads[deal(leads.length)]!], finale, boss: finale === "fight",
  };
}

function trimActs(acts: readonly number[]): number[] {
  const { missions, perAct, acts: count } = OPEN_PLAN;
  const out = acts.filter((n) => Number.isFinite(n) && n > 0).slice(0, count.max).map((n) => clamp(n, perAct.min, perAct.max));
  const sum = () => out.reduce((a, b) => a + b, 0);
  while (sum() > missions.max) out[out.indexOf(Math.max(...out))]!--;
  while (out.length && sum() < missions.min) out[out.indexOf(Math.min(...out))]!++;
  return out;
}

export function settleOpenPlan(wish: OpenPlanWish | null | undefined, ctx: OpenPlanContext): OpenPlan {
  const dealt = dealOpenPlan(ctx);
  if (!wish) return dealt;
  const acts = trimActs(wish.acts ?? []);
  const asked = wish.finale && isFinaleForm(wish.finale) ? wish.finale : wish.boss ? "fight" : dealt.finale;
  const wanted = !ctx.fights && (asked === "fight" || asked === "defence") ? (dealt.finale === "fight" ? "race" : dealt.finale) : asked;
  const finale = provedForm(ctx.family, wanted);
  const lead = [...new Set(wish.lead ?? [])].filter((t) => ctx.fights || !FIGHTING.has(t)).slice(0, OPEN_PLAN.lead) as ObjectiveType[];
  return {
    districts: wish.districts ? clamp(wish.districts, OPEN_PLAN.districts.min, OPEN_PLAN.districts.max) : dealt.districts,
    acts: acts.length ? acts : dealt.acts, lead: lead.length ? lead : dealt.lead, finale, boss: ctx.fights && (finale === "fight" || !!wish.boss),
  };
}

const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const inWords = (n: number): string => NUMBER[n] ?? String(n);
export const storyMissionsOf = (p: Pick<OpenPlan, "acts">): number => p.acts.reduce((a, b) => a + b, 0);

export function worldShapeText(p: OpenPlan): string {
  const total = storyMissionsOf(p);
  const f = FINALE_FORMS[p.finale];
  return [
    "The shape of this world (binding; it was chosen for this game, and another game has another):",
    `- Districts: ${inWords(p.districts)} regions of layout top_open, and one special region when the finale needs an inside.`,
    `- Story: ${inWords(total)} story missions and then the finale, in ${inWords(p.acts.length)} ${p.acts.length === 1 ? "act" : "acts"} of ${p.acts.map(inWords).join(", ")}.`,
    p.lead.length ? `- What this story is mostly made of: ${p.lead.join(", ")}. At least half of the story missions have one of these as their main step, never two of the same in a row.` : "",
    `- The finale is ${/^[aeiou]/i.test(f.label) ? "an" : "a"} ${f.label.toLowerCase()}. ${f.desc} Its last stages use ${f.ends.join(", ")}.`,
    p.boss
      ? "- One boss, because this story is about that opponent."
      : "- No boss. Leave every boss list empty, use no boss beat and no boss gate, and end the finale without a fight against one opponent.",
  ].filter(Boolean).join("\n");
}
