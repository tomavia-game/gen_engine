import { Button, Flag, type ExploreView, type GameSpec, type SimState, type UiCommand } from "@gen/spec";

export type PromptControl = "interact" | "jump" | "option" | "option2" | null;

export interface PromptEntry {
  id: string;
  source: "core" | "explore" | "wild" | "life" | "city";
  label: string;
  detail?: string;
  control: PromptControl;
  cmd?: UiCommand;
  bit?: number;
  info?: boolean;
  urgent?: boolean;
}

export interface PromptStack {
  title: string;
  entries: PromptEntry[];
  jump: boolean;
  padOptions: number;
}

export const JUMP_PROMPTS: ReadonlySet<string> = new Set(["climb", "jump", "zip", "drop", "vault"]);

export function promptText(v: ExploreView): { text: string; button: "jump" | "interact" | null } | null {
  const what = v.what ?? "";
  switch (v.prompt) {
    case "climb": return { text: v.level > 0 ? `Climb down ${what}` : `Climb ${what}`, button: "jump" };
    case "jump": return { text: "Jump across", button: "jump" };
    case "zip": return { text: "Ride the zip line", button: "jump" };
    case "drop": return { text: "Drop down", button: "jump" };
    case "vault": return { text: "Vault over", button: "jump" };
    case "search": return { text: !what ? "Search" : what === "the hidden stash" ? `Search ${what}` : `Read ${what}`, button: "interact" };
    case "enter": return { text: "Walk through the door to go in", button: null };
    default: return null;
  }
}

export function stripControl(label: string): string {
  return label.replace(/^\s*\{interact\}\s*/i, "").trim();
}

export interface StackOptions {
  coreLabel?: (state: SimState, spec: GameSpec) => string | null;
}

export function coreTarget(state: SimState): number | null {
  const e = state.entities.find((x) => (x.flags & Flag.Interactable) !== 0 && x.kind !== "player");
  return e ? e.id : null;
}

export function promptStack(state: SimState, spec: GameSpec, opts: StackOptions = {}): PromptStack {
  const empty: PromptStack = { title: "", entries: [], jump: false, padOptions: 0 };
  const o = state.open;
  if (!o || state.mode !== "playing") return empty;
  const driving = !!o.vehicle;
  const claims: PromptEntry[] = [];
  const options: PromptEntry[] = [];
  const out: PromptEntry[] = [];
  let title = "";

  const ex = o.explore;
  const ep = ex && !driving ? promptText(ex) : null;
  const core = coreTarget(state);
  if (ep?.button === "interact" && core === null) claims.push({ id: "explore:search", source: "explore", label: ep.text, control: null, bit: Button.Interact });

  if (core !== null && !driving) {
    const label = opts.coreLabel?.(state, spec) ?? "Use";
    if (label) claims.push({ id: `core:${core}`, source: "core", label, control: null, bit: Button.Interact });
  }

  const wp = o.needs?.prompt;
  if (wp && !driving) {
    claims.push({
      id: `wild:${wp.act}`, source: "wild", label: stripControl(wp.label), control: null, cmd: { type: "act", act: wp.act },
      urgent: o.needs?.fishing?.state === "bite",
    });
  }

  const nb = o.nearby;
  if (nb?.acts.length && !driving) {
    title = nb.name;
    const ent = state.entities.find((e) => e.id === nb.entity);
    const coreHasIt = !!ent && ent.kind === "npc" && (ent.flags & Flag.Interactable) !== 0 && nb.acts[0]!.id === "talk";
    nb.acts.forEach((a, i) => {
      if (i === 0 && coreHasIt) return;
      const e: PromptEntry = { id: `life:${a.id}`, source: "life", label: a.label, control: null, cmd: { type: "act", act: a.id } };
      if (i === 0) claims.push(e);
      else options.push(e);
    });
  }

  if (claims[0]) out.push({ ...claims[0], control: "interact" });
  const displaced = claims.slice(1).filter((c) => !!c.cmd).map((c) => ({ ...c, bit: undefined }));
  options.unshift(...displaced);

  let jump = false;
  if (ep?.button === "jump") {
    jump = true;
    out.push({ id: `explore:${ex!.prompt}`, source: "explore", label: ep.text, control: "jump", bit: Button.Jump });
  }

  const city: PromptEntry[] = [];
  const here = o.properties?.find((p) => p.here);
  const money = o.money ?? 0;
  const cur = spec.items.find((i) => i.id === spec.progression.currency)?.name.toLowerCase() ?? "money";
  if (here && !here.owned) {
    const gives = [here.safehouse ? "You can rest, heal and save here." : "", here.income ? `It earns ${here.income} ${cur} a day.` : ""].filter(Boolean).join(" ");
    if (money >= here.price) {
      city.push({ id: `city:buy:${here.id}`, source: "city", label: `Buy ${here.name} for ${here.price} ${cur}`, ...(gives ? { detail: gives } : {}), control: null, cmd: { type: "buy_property", property: here.id } });
    } else {
      out.push({ id: `city:short:${here.id}`, source: "city", label: `${here.name} is for sale: ${here.price} ${cur}`, detail: `You need ${here.price - money} more ${cur}. You can earn it from missions and side jobs.`, control: null, info: true });
    }
  }
  const job = o.job;
  if (job?.state === "offer") {
    city.push({
      id: `city:start:${job.job}`, source: "city", label: `Start ${job.name}`,
      detail: [job.instruction, job.pay ? `The first one pays ${job.pay} ${cur}, and each one after that pays more.` : ""].filter(Boolean).join(" "),
      control: null, cmd: { type: "job", job: job.job },
    });
  } else if (job) {
    city.push({ id: `city:stop:${job.job}`, source: "city", label: `Stop ${job.name}`, control: null, cmd: { type: "job", job: job.job } });
  }

  options.unshift(...city);
  options.forEach((e, i) => out.push({ ...e, control: i === 0 ? "option" : i === 1 ? "option2" : null }));

  if (ep && ep.button === null) out.push({ id: "explore:enter", source: "explore", label: ep.text, control: null, info: true });

  const slots = out.filter((e) => e.control === "option" || e.control === "option2").length;
  return { title, entries: out, jump, padOptions: driving ? 0 : slots };
}

export function optionCommand(stack: PromptStack, n: 1 | 2): UiCommand | null {
  const want = n === 1 ? "option" : "option2";
  return stack.entries.find((e) => e.control === want)?.cmd ?? null;
}
