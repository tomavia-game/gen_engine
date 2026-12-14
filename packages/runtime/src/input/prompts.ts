/**
 * G2: the prompt stack of an open world (docs/FLESHOUT.md, wave 2). Several systems offer
 * something to do where the player stands: the core's interact target (a person, a door,
 * a vehicle), the explore prompt (search a stash; climb, jump across, ride the zip line,
 * drop, vault), the wild prompt (feed, harvest, plant, cast, reel in, collect), the nearby
 * prompt (talk, rob, ask along, companion orders) and the city prompts (start a side job,
 * buy a place, stop the job). This module puts them in one ordered list and gives each
 * control to at most one of them:
 *
 *   interact  the first claim in the order the sim itself serves an Interact press:
 *             a stash to search, the core's interact target, the wild prompt, the first
 *             nearby act. A claim that loses it moves down to an option.
 *   jump      the explore prompt's climb, jump across, zip line, drop or vault.
 *   option    the next thing on the list (T on a keyboard, X on a pad). The city's offers
 *             (buy the place here, start or stop a job) come first: the guide's how line for
 *             them names {option} (packages/sim/src/open/city/how.ts), so a person's or a
 *             companion's own acts, which stand beside the player all the time, never take
 *             that key from the step the guide is sending the player to do (#153).
 *   option2   the one after (U, Y).
 *   (none)    anything further is a button only (mouse and touch).
 *
 * Pure: the input layer reads it to know what T, U, X, Y, Space and B mean this tick
 * (`readFrame`), and the HUD draws the same list with the same controls.
 */
import { Button, Flag, type ExploreView, type GameSpec, type SimState, type UiCommand } from "@gen/spec";

export type PromptControl = "interact" | "jump" | "option" | "option2" | null;

export interface PromptEntry {
  /** Stable key for rendering. */
  id: string;
  source: "core" | "explore" | "wild" | "life" | "city";
  /** Engine words of what it does ("Talk to Rook", "Climb the ladder", "Buy Quay Loft for 900"). */
  label: string;
  /** A second, smaller line (what a job pays, what a place gives, what more money is needed). */
  detail?: string;
  /** The control that does it now; null for a button only (or nothing to press). */
  control: PromptControl;
  /** The UI command it sends, when it is one (options, clicks and taps). */
  cmd?: UiCommand;
  /** The sim button it presses, when it is one (interact, jump). */
  bit?: number;
  /** Shown but not pressable (a place the player cannot afford yet, "walk through the door"). */
  info?: boolean;
  /** A bite on the line: the prompt is urgent. */
  urgent?: boolean;
}

export interface PromptStack {
  /** Who or what the nearby prompt is about ("Rook", "office worker"), for a heading. */
  title: string;
  entries: PromptEntry[];
  /** The explore prompt owns Jump: Space and B jump instead of dashing. */
  jump: boolean;
  /** How many options the pad's X and Y take now (0 to 2); 0 while driving, so they keep firing. */
  padOptions: number;
}

/** Explore prompts done with the Jump control. */
export const JUMP_PROMPTS: ReadonlySet<string> = new Set(["climb", "jump", "zip", "drop", "vault"]);

/** The explore prompt's words and the button that does it, or null for nothing to say. */
export function promptText(v: ExploreView): { text: string; button: "jump" | "interact" | null } | null {
  const what = v.what ?? "";
  switch (v.prompt) {
    case "climb": return { text: v.level > 0 ? `Climb down ${what}` : `Climb ${what}`, button: "jump" };
    case "jump": return { text: "Jump across", button: "jump" };
    case "zip": return { text: "Ride the zip line", button: "jump" };
    case "drop": return { text: "Drop down", button: "jump" };
    case "vault": return { text: "Vault over", button: "jump" };
    case "search": return { text: !what ? "Search" : what === "the hidden stash" ? `Search ${what}` : `Read ${what}`, button: "interact" };
    case "enter": return { text: "Go in: walk through the door", button: null };
    default: return null;
  }
}

/** The wild prompt's label without its leading "{interact}" token (the stack draws the control). */
export function stripControl(label: string): string {
  return label.replace(/^\s*\{interact\}\s*/i, "").trim();
}

export interface StackOptions {
  /** Words for the core's interact target ("Talk to Rook"), from the HUD's labels; a plain fallback otherwise. */
  coreLabel?: (state: SimState, spec: GameSpec) => string | null;
}

/** The entity the core's interact pass would use: anything flagged Interactable but the player. */
export function coreTarget(state: SimState): number | null {
  const e = state.entities.find((x) => (x.flags & Flag.Interactable) !== 0 && x.kind !== "player");
  return e ? e.id : null;
}

/** Build the stack for this state. Empty unless the game is an open world in play. */
export function promptStack(state: SimState, spec: GameSpec, opts: StackOptions = {}): PromptStack {
  const empty: PromptStack = { title: "", entries: [], jump: false, padOptions: 0 };
  const o = state.open;
  if (!o || state.mode !== "playing") return empty;
  const driving = !!o.vehicle;
  const claims: PromptEntry[] = [];
  const options: PromptEntry[] = [];
  const out: PromptEntry[] = [];
  let title = "";

  // 1. A stash or note to search (explore runs before the core, unless something else is nearer).
  const ex = o.explore;
  const ep = ex && !driving ? promptText(ex) : null;
  const core = coreTarget(state);
  if (ep?.button === "interact" && core === null) claims.push({ id: "explore:search", source: "explore", label: ep.text, control: null, bit: Button.Interact });

  // 2. The core's interact target.
  if (core !== null && !driving) {
    const label = opts.coreLabel?.(state, spec) ?? "Use";
    if (label) claims.push({ id: `core:${core}`, source: "core", label, control: null, bit: Button.Interact });
  }

  // 3. The wild prompt (feed, harvest, plant, cast, reel in, collect).
  const wp = o.needs?.prompt;
  if (wp && !driving) {
    claims.push({
      id: `wild:${wp.act}`, source: "wild", label: stripControl(wp.label), control: null, cmd: { type: "act", act: wp.act },
      urgent: o.needs?.fishing?.state === "bite",
    });
  }

  // 4. The nearby prompt: its first act is Interact's when the core does not already serve
  // that person (a named character with dialogue or a shop); the rest are options.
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

  // Interact goes to the first claim; the others that are commands become the first options,
  // in order. One that is only a button press (a stash behind the core's target) drops out.
  if (claims[0]) out.push({ ...claims[0], control: "interact" });
  const displaced = claims.slice(1).filter((c) => !!c.cmd).map((c) => ({ ...c, bit: undefined }));
  options.unshift(...displaced);

  // The jump prompt.
  let jump = false;
  if (ep?.button === "jump") {
    jump = true;
    out.push({ id: `explore:${ex!.prompt}`, source: "explore", label: ep.text, control: "jump", bit: Button.Jump });
  }

  // 5. City: buy the place here, start the job offered here, stop the job running. These go
  // ahead of the displaced claims and the nearby acts (#153): the guide says "press {option}"
  // for them, and a companion is always in reach, so after it they would lose T and U.
  const city: PromptEntry[] = [];
  const here = o.properties?.find((p) => p.here);
  const money = o.money ?? 0;
  const cur = spec.items.find((i) => i.id === spec.progression.currency)?.name.toLowerCase() ?? "money";
  if (here && !here.owned) {
    const gives = [here.safehouse ? "a safehouse: rest, heal and save here" : "", here.income ? `earns ${here.income} ${cur} a day` : ""].filter(Boolean).join("; ");
    if (money >= here.price) {
      city.push({ id: `city:buy:${here.id}`, source: "city", label: `Buy ${here.name} for ${here.price} ${cur}`, ...(gives ? { detail: `It becomes ${gives}.` } : {}), control: null, cmd: { type: "buy_property", property: here.id } });
    } else {
      out.push({ id: `city:short:${here.id}`, source: "city", label: `${here.name} is for sale: ${here.price} ${cur}`, detail: `You need ${here.price - money} more ${cur}. Missions and side jobs pay.`, control: null, info: true });
    }
  }
  const job = o.job;
  if (job?.state === "offer") {
    city.push({
      id: `city:start:${job.job}`, source: "city", label: `Start ${job.name}`,
      detail: [job.instruction, job.pay ? `Pays ${job.pay} ${cur} for the first, more for each after.` : ""].filter(Boolean).join(" "),
      control: null, cmd: { type: "job", job: job.job },
    });
  } else if (job) {
    city.push({ id: `city:stop:${job.job}`, source: "city", label: `Stop ${job.name}`, control: null, cmd: { type: "job", job: job.job } });
  }

  // Options in order, the city's first; the first two get T and U (X and Y on a pad).
  options.unshift(...city);
  options.forEach((e, i) => out.push({ ...e, control: i === 0 ? "option" : i === 1 ? "option2" : null }));

  // Walking through a door needs no button, but the prompt says so.
  if (ep && ep.button === null) out.push({ id: "explore:enter", source: "explore", label: ep.text, control: null, info: true });

  const slots = out.filter((e) => e.control === "option" || e.control === "option2").length;
  return { title, entries: out, jump, padOptions: driving ? 0 : slots };
}

/** The command the option control `n` (1 for T or X, 2 for U or Y) sends now, or null. */
export function optionCommand(stack: PromptStack, n: 1 | 2): UiCommand | null {
  const want = n === 1 ? "option" : "option2";
  return stack.entries.find((e) => e.control === want)?.cmd ?? null;
}
