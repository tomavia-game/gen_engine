/**
 * Words and numbers for the open-world status widgets (clock, wanted level, vehicle),
 * and the notices open-world events turn into. Pure.
 */
import { CLOCK, FACTION, STORY, type ClockView, type GameSpec, type SimEvent, type SimState, type WantedView } from "@gen/spec";
import type { Notices } from "../notices";
import { humanize } from "../notices";
import { moneyText } from "./missions";

/** "17:40" from an hour with fractions. */
export function clockText(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, "0")}:${String(Math.min(59, Math.max(0, m))).padStart(2, "0")}`;
}

/**
 * The label under the minimap: "Inside <building>" or the district, and whether it takes the
 * two-line style. About 16 capitals fit the pill's one line; a longer label wraps (#140: it
 * was cut to "INSIDE VELVET RO..."), so it gets the rounded-box style made for two lines.
 */
export function placeLabel(inside: string, district: string): { text: string; long: boolean } {
  const text = inside ? `Inside ${inside}` : district;
  return { text, long: text.length > 16 };
}

export const PHASE_LABEL: Record<ClockView["phase"], string> = { dawn: "Dawn", day: "Day", dusk: "Dusk", night: "Night" };

/**
 * Real seconds until night falls when nights are dangerous and it is close (within
 * the dusk warning), else null. Drives the clock's pulse and its "Night in 0:24".
 */
export function nightWarning(spec: GameSpec, clock: ClockView): number | null {
  const c = spec.open?.clock;
  if (!c || !(c.nights > 0) || clock.phase === "night") return null;
  const hours = CLOCK.night - clock.hour;
  if (hours <= 0) return null;
  const secsPerHour = (CLOCK.dayLength[Math.max(0, Math.min(4, c.dayLength - 1))] ?? 900) / 24;
  const secs = hours * secsPerHour;
  return secs <= CLOCK.duskWarning ? secs : null;
}

/** What the wanted meter tells the player to do. */
export function wantedAdvice(w: WantedView, law: string): string {
  if (w.level <= 0) return "";
  const who = law || "The police";
  if (w.searching) return `${who} lost sight of you. Stay out of the circle on the map.`;
  return `${who} can see you. Break line of sight, then leave the circle.`;
}

/** Speed as a 0..1 fill and a whole number for the gauge. */
export function speedFill(speed: number, max: number): number {
  return max > 0 ? Math.max(0, Math.min(1, Math.abs(speed) / max)) : 0;
}

/** The latest money change, for the rising "+150" next to the money counter. */
export interface MoneyFx {
  n: number;
  at: number;
}
const moneyFx = new WeakMap<Notices, MoneyFx>();
export const lastMoney = (n: Notices): MoneyFx | undefined => moneyFx.get(n);

type Attitude = "hostile" | "neutral" | "friendly";
/** A faction's attitude from its reputation, as the sim reads it (FACTION in tuning.ts). */
export const attitudeOf = (rep: number): Attitude =>
  rep < FACTION.hostileBelow ? "hostile" : rep > FACTION.friendlyAbove ? "friendly" : "neutral";

/** The last attitude the HUD saw per faction, so a card shows only when it changes. */
const attitudes = new WeakMap<Notices, Map<string, Attitude>>();

/** "the Dock Crew", "Fen's Boys": a faction's name inside a sentence. */
function definiteName(name: string): string {
  if (/^the\s/i.test(name)) return `the${name.slice(3)}`;
  if (/'s?\b/.test(name)) return name;
  return `the ${name}`;
}

/**
 * The card for a faction whose attitude to the player changed. Only gangs and guilds
 * fight or keep the peace by reputation (the law follows the wanted level, a crew never
 * fights, raiders always do), so only they get one.
 */
export function attitudeCard(spec: GameSpec, factionId: string, attitude: Attitude): { title: string; tone?: "good" } | null {
  const f = spec.factions?.find((x) => x.id === factionId);
  if (!f || (f.kind !== "gang" && f.kind !== "guild")) return null;
  const who = definiteName(f.name);
  const head = `${who[0]!.toUpperCase()}${who.slice(1)} ${looksPlural(f.name) ? "are" : "is"} now ${attitude}.`;
  const means = attitude === "hostile" ? "They attack you on sight."
    : attitude === "friendly" ? "They will not attack you."
    : "They leave you alone unless you attack them.";
  return { title: `${head} ${means}`, ...(attitude === "friendly" ? { tone: "good" as const } : {}) };
}

/** A name that reads as plural ("Brass Gulls") takes "are". */
function looksPlural(name: string): boolean {
  const last = name.trim().split(/\s+/).pop() ?? "";
  return /[^s]s$/i.test(last) && !/(ness|ss|us|is)$/i.test(last);
}

/**
 * Open-world events as notices, in the lanes the HUD already has. Mission start is
 * covered by the quest event's "New objective" card and a failure by the failed
 * screen, so neither adds a notice here; a save's "Saved" toast comes from the shell
 * once the write succeeded.
 */
export function handleOpenEvents(notices: Notices, events: readonly SimEvent[], spec: GameSpec, now: number, state?: SimState): void {
  if (!spec.open) return;
  let seen = attitudes.get(notices);
  if (!seen) attitudes.set(notices, (seen = new Map()));
  for (const e of events) {
    switch (e.t) {
      case "mission":
        if (e.state === "passed") {
          const money = moneyText(spec, e.reward);
          notices.push("major", {
            key: `mission:${e.quest}`, replace: true, title: e.title || humanize(e.quest), sub: "Mission passed", tone: "good",
            body: [money ? `+${money}` : "", e.text].filter(Boolean).join(". ") || undefined,
          });
        } else if (e.state === "retry") {
          notices.push("minor", { title: "Trying again from the start of this step" });
        } else if (e.state === "abandoned") {
          notices.push("minor", { title: `${e.title || "Mission"} abandoned. Take it again at its marker.` });
        }
        break;
      // A faction turned hostile, neutral or friendly: say who and what it means.
      case "rep": {
        const before = seen.get(e.faction) ?? spec.factions?.find((f) => f.id === e.faction)?.attitude ?? "neutral";
        seen.set(e.faction, e.attitude);
        if (before === e.attitude) break;
        const card = attitudeCard(spec, e.faction, e.attitude);
        if (card) notices.push("minor", { key: `rep:${e.faction}`, replace: true, ...card, ms: 4600 });
        break;
      }
      case "discover":
        notices.push("minor", { key: `discover:${e.poi}`, title: `Discovered ${e.name}`, tone: "good" });
        break;
      case "race":
        notices.push("minor", { key: `race:${e.quest}`, replace: true, title: `Checkpoint ${e.i} of ${e.of}`, tone: "good", ms: 1600 });
        break;
      case "money":
        if (e.n !== 0) {
          const prev = moneyFx.get(notices);
          // Several payments in quick succession add up into one rising number.
          moneyFx.set(notices, { n: prev && now - prev.at < 1200 ? prev.n + e.n : e.n, at: now });
        }
        break;
      case "craft": {
        const name = spec.items.find((i) => i.id === e.item)?.name ?? humanize(e.item);
        notices.push("minor", { key: `pickup:${e.item}`, title: name, format: "pickup", n: Math.max(1, e.n), item: e.item });
        break;
      }
      case "weapon":
        if (e.state === "pickup") {
          const name = spec.weapons.find((w) => w.id === e.weapon)?.name ?? humanize(e.weapon);
          notices.push("minor", { key: `weapon:${e.weapon}`, title: `${name} added to your weapon wheel`, tone: "good" });
        } else if (e.state === "empty") {
          const name = spec.weapons.find((w) => w.id === e.weapon)?.name ?? humanize(e.weapon);
          notices.push("minor", { key: `empty:${e.weapon}`, title: `Out of ammo for the ${name}. Buy more at an armory.` });
        }
        break;
      case "clock":
        if (e.phase === "dusk" && (spec.open.clock.nights ?? 0) > 0) notices.push("minor", { key: "dusk", title: "Night is coming. Get to light or shelter, or sleep in a bed." });
        else if (e.phase === "night" && (spec.open.clock.nights ?? 0) > 0) notices.push("minor", { key: "night", title: "Night has fallen. Stay near light." });
        else if (e.phase === "dawn" && (spec.open.clock.nights ?? 0) > 0) notices.push("minor", { key: "dawn", title: `Day ${e.day} begins`, tone: "good" });
        break;
      // G2: the result of a street event (the card above showed it while it ran).
      case "world_event":
        if (e.state !== "start") {
          const done = e.state === "done";
          notices.push("minor", {
            key: "world_event", replace: true, title: e.text || (done ? "Street event done" : "Street event missed"),
            sub: done ? "Street event done" : "Street event missed", ...(done ? { tone: "good" as const } : {}), ms: 4200,
          });
        }
        break;
      // #29: the act banner is a card, so it waits for the goal card and never shares the screen with it.
      case "act": {
        const of = spec.open.story?.acts.length ?? 0;
        notices.push("major", {
          key: `act:${e.n}`, replace: true, kind: "act", title: e.title || `Act ${e.n}`,
          sub: of ? `Act ${e.n} of ${of}` : `Act ${e.n}`, body: e.text || undefined, ms: STORY.actBanner * 1000,
        });
        break;
      }
      // G2: busted is a big moment. #134: the card says what happened and what it cost; the
      // sim's one toast after it says where the player was let go.
      case "busted": {
        const cost = moneyText(spec, e.cost);
        notices.push("major", {
          key: "busted", replace: true, title: "You were arrested", sub: "Busted",
          body: `${cost ? `It cost you ${cost}. ` : ""}You keep your weapons and are let go at the nearest station or safehouse. Next time, get out of sight until the stars fade.`,
        });
        break;
      }
      default:
        break;
    }
  }
  // Keep step with the state (a loaded save starts where it left off, not at the spec's attitudes).
  for (const [id, rep] of Object.entries(state?.open?.rep ?? {})) seen.set(id, attitudeOf(rep));
}
