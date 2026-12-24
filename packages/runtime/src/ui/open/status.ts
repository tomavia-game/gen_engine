import { CLOCK, FACTION, STORY, type ClockView, type GameSpec, type SimEvent, type SimState, type WantedView } from "@gen/spec";
import type { Notices } from "../notices";
import { humanize } from "../notices";
import { moneyText } from "./missions";

export function clockText(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, "0")}:${String(Math.min(59, Math.max(0, m))).padStart(2, "0")}`;
}

export function placeLabel(inside: string, district: string): { text: string; long: boolean } {
  const text = inside ? `Inside ${inside}` : district;
  return { text, long: text.length > 16 };
}

export const PHASE_LABEL: Record<ClockView["phase"], string> = { dawn: "Dawn", day: "Day", dusk: "Dusk", night: "Night" };

export function nightWarning(spec: GameSpec, clock: ClockView): number | null {
  const c = spec.open?.clock;
  if (!c || !(c.nights > 0) || clock.phase === "night") return null;
  const hours = CLOCK.night - clock.hour;
  if (hours <= 0) return null;
  const secsPerHour = (CLOCK.dayLength[Math.max(0, Math.min(4, c.dayLength - 1))] ?? 900) / 24;
  const secs = hours * secsPerHour;
  return secs <= CLOCK.duskWarning ? secs : null;
}

export function wantedAdvice(w: WantedView, law: string): string {
  if (w.level <= 0) return "";
  const who = law || "The police";
  if (w.searching) return `${who} lost sight of you. Stay out of the circle on the map.`;
  return `${who} can see you. Get out of sight, then leave the circle on the map.`;
}

export function speedFill(speed: number, max: number): number {
  return max > 0 ? Math.max(0, Math.min(1, Math.abs(speed) / max)) : 0;
}

export interface MoneyFx {
  n: number;
  at: number;
}
const moneyFx = new WeakMap<Notices, MoneyFx>();
export const lastMoney = (n: Notices): MoneyFx | undefined => moneyFx.get(n);

type Attitude = "hostile" | "neutral" | "friendly";
export const attitudeOf = (rep: number): Attitude =>
  rep < FACTION.hostileBelow ? "hostile" : rep > FACTION.friendlyAbove ? "friendly" : "neutral";

const attitudes = new WeakMap<Notices, Map<string, Attitude>>();

function definiteName(name: string): string {
  if (/^the\s/i.test(name)) return `the${name.slice(3)}`;
  if (/'s?\b/.test(name)) return name;
  return `the ${name}`;
}

export function attitudeCard(spec: GameSpec, factionId: string, attitude: Attitude, lean = false): { title: string; tone?: "good" } | null {
  const f = spec.factions?.find((x) => x.id === factionId);
  if (!f || (f.kind !== "gang" && f.kind !== "guild")) return null;
  const who = definiteName(f.name);
  const head = `${who[0]!.toUpperCase()}${who.slice(1)} ${looksPlural(f.name) ? "are" : "is"} now ${attitude}.`;
  const means = attitude === "hostile" ? "They attack you on sight."
    : attitude === "friendly" ? "They will not attack you."
    : "They leave you alone unless you attack them.";
  const title = lean ? head : `${head} ${means}`;
  return { title, ...(attitude === "friendly" ? { tone: "good" as const } : {}) };
}

export function looksPlural(name: string): boolean {
  const last = name.trim().split(/\s+/).pop() ?? "";
  return /[^s]s$/i.test(last) && !/(ness|ss|us|is)$/i.test(last);
}

export function saidByCards(events: readonly SimEvent[], spec: GameSpec): readonly SimEvent[] {
  if (!spec.open || !events.some((e) => e.t === "toast")) return events;
  const found = new Set(events.flatMap((e) => (e.t === "discover" ? [`Discovered ${e.name}`] : [])));
  return events.filter((e) => e.t !== "toast" || !(found.has(e.text) || /^You were arrested\b/.test(e.text)));
}

export function handleOpenEvents(notices: Notices, events: readonly SimEvent[], spec: GameSpec, now: number, state?: SimState, lean = false): void {
  if (!spec.open) return;
  let seen = attitudes.get(notices);
  if (!seen) attitudes.set(notices, (seen = new Map()));
  const armory = !!state?.open?.markers?.some((m) => m.icon === "armory");
  const warned = events.some((e) => e.t === "hint" && e.about === "night_danger");
  for (const e of events) {
    switch (e.t) {
      case "mission":
        if (e.state === "passed") {
          const money = moneyText(spec, e.reward);
          notices.push("major", {
            key: `mission:${e.quest}`, replace: true, title: e.title || humanize(e.quest), sub: "Mission passed", tone: "good",
            body: [money ? `+${money}` : "", lean ? "" : e.text].filter(Boolean).join(". ") || undefined,
          });
        } else if (e.state === "retry") {
          notices.push("minor", { title: "You are back at the start of this step." });
        } else if (e.state === "abandoned") {
          notices.push("minor", { title: `You abandoned ${e.title || "the mission"}.${lean ? "" : " You can start it again from its marker."}` });
        }
        break;
      case "rep": {
        const before = seen.get(e.faction) ?? spec.factions?.find((f) => f.id === e.faction)?.attitude ?? "neutral";
        seen.set(e.faction, e.attitude);
        if (before === e.attitude) break;
        const card = attitudeCard(spec, e.faction, e.attitude, lean);
        if (card) notices.push("minor", { key: `rep:${e.faction}`, replace: true, ...card, ms: 4600 });
        break;
      }
      case "discover":
        notices.push("minor", { key: `discover:${e.poi}`, title: `You found ${e.name}.`, tone: "good" });
        break;
      case "race":
        notices.push("minor", { key: `race:${e.quest}`, replace: true, title: `Checkpoint ${e.i} of ${e.of}`, tone: "good", ms: 1600 });
        break;
      case "money":
        if (e.n !== 0) {
          const prev = moneyFx.get(notices);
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
          notices.push("minor", { key: `weapon:${e.weapon}`, title: lean ? name : `${name} is in your weapon wheel now.`, tone: "good" });
        } else if (e.state === "empty") {
          const name = spec.weapons.find((w) => w.id === e.weapon)?.name ?? humanize(e.weapon);
          notices.push("minor", { key: `empty:${e.weapon}`, title: `You have no ammo for ${definiteName(name)}.${!lean && armory ? " An armory sells more." : ""}` });
        }
        break;
      case "clock":
        if (lean || !((spec.open.clock.nights ?? 0) > 0)) break;
        if (e.phase === "dusk") notices.push("minor", { key: "dusk", title: `It will be dark soon. Stay near a light${spec.open.clock.sleep === false ? "" : " or sleep until morning"}.` });
        else if (e.phase === "night" && !warned) notices.push("minor", { key: "night", title: "It is night now, so stay near a light." });
        else if (e.phase === "dawn") notices.push("minor", { key: "dawn", title: `It is the morning of day ${e.day}.`, tone: "good" });
        break;
      case "world_event":
        if (e.state !== "start") {
          const done = e.state === "done";
          notices.push("minor", {
            key: "world_event", replace: true, title: e.text || (done ? "You finished the street event." : "The street event is over."),
            ...(done ? { tone: "good" as const } : {}), ms: 4200,
          });
        }
        break;
      case "act": {
        const of = spec.open.story?.acts.length ?? 0;
        notices.push("major", {
          key: `act:${e.n}`, replace: true, kind: "act", title: e.title || `Act ${e.n}`,
          sub: of ? `Act ${e.n} of ${of}` : `Act ${e.n}`, body: e.text || undefined, ms: STORY.actBanner * 1000,
        });
        break;
      }
      case "busted": {
        const cost = moneyText(spec, e.cost);
        notices.push("major", {
          key: "busted", replace: true, title: "You were arrested",
          body: lean
            ? (cost ? `It cost you ${cost}.` : undefined)
            : `${cost ? `It cost you ${cost}. ` : ""}You keep your weapons and start again at the nearest station or safehouse.`,
        });
        break;
      }
      default:
        break;
    }
  }
  for (const [id, rep] of Object.entries(state?.open?.rep ?? {})) seen.set(id, attitudeOf(rep));
}
