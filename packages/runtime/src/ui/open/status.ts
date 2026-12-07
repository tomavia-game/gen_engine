/**
 * Words and numbers for the open-world status widgets (clock, wanted level, vehicle),
 * and the notices open-world events turn into. Pure.
 */
import { CLOCK, STORY, type ClockView, type GameSpec, type SimEvent, type WantedView } from "@gen/spec";
import type { Notices } from "../notices";
import { humanize } from "../notices";
import { moneyText } from "./missions";

/** "17:40" from an hour with fractions. */
export function clockText(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, "0")}:${String(Math.min(59, Math.max(0, m))).padStart(2, "0")}`;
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

/**
 * Open-world events as notices, in the lanes the HUD already has. Mission start is
 * covered by the quest event's "New objective" card and a failure by the failed
 * screen, so neither adds a notice here; a save's "Saved" toast comes from the shell
 * once the write succeeded.
 */
export function handleOpenEvents(notices: Notices, events: readonly SimEvent[], spec: GameSpec, now: number): void {
  if (!spec.open) return;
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
      // G2: busted is a big moment; the sim's toast says what it cost, this says what happened.
      case "busted":
        notices.push("major", {
          key: "busted", replace: true, title: "Busted", sub: "The law caught you",
          body: "You are let go at the nearest station or safehouse. Next time, get out of sight until the stars fade.",
        });
        break;
      default:
        break;
    }
  }
}
