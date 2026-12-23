import { fpsClassOf, traceEvents, type GameSummary, type GameTraces, type SessionTrace, type TelemetryEvent } from "@gen/spec";

export type Names = Record<string, string>;
export type Namer = (id: string | undefined) => string;

export function namesFromSpec(spec: unknown): Names {
  const out: Names = {};
  if (!spec || typeof spec !== "object") return out;
  for (const value of Object.values(spec)) {
    if (!Array.isArray(value)) continue;
    for (const row of value) {
      if (!row || typeof row !== "object") continue;
      const r = row as { id?: unknown; name?: unknown; title?: unknown };
      const label = typeof r.name === "string" && r.name ? r.name : typeof r.title === "string" && r.title ? r.title : null;
      if (typeof r.id === "string" && label && out[r.id] === undefined) out[r.id] = label;
    }
  }
  return out;
}

export function namer(names: Names): Namer {
  return (id) => (id === undefined ? "somewhere" : names[id] ?? id.replace(/_/g, " "));
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function span(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return rest ? `${m} min ${rest} s` : `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

const STUCK_TEXT: Record<string, string> = {
  idle: "standing still",
  pushing: "pushing against something",
  circling: "going round in circles",
  far: "far from where the guide pointed",
  wander: "wandering",
};

const FAULT_TEXT: Record<string, string> = {
  webgl_lost: "the 3D picture was lost",
  webgl_restored: "the 3D picture came back",
  script_error: "a script error",
  promise_rejected: "a failed background task",
  renderer_fallback: "the game switched to the flat picture because 3D was too slow",
  renderer_failed: "the 3D picture could not start",
  audio_failed: "sound could not start",
  storage_failed: "the browser refused to store data",
};

const END_TEXT: Record<SessionTrace["end"], string> = {
  won: "Won",
  lost: "Lost",
  quit: "Left",
  open: "No ending seen",
  fault: "Ended in a fault",
};

export const MARK_KINDS = ["stall", "down", "left"] as const;
export type MarkKind = (typeof MARK_KINDS)[number];
export const MARK_LABEL: Record<MarkKind, string> = { stall: "Stalled", down: "Knocked down", left: "Left the game" };

function at(e: { q?: string; i?: number }, name: Namer): string {
  return e.q === undefined ? "" : ` during ${name(e.q)}${e.i === undefined ? "" : `, step ${e.i + 1}`}`;
}

function tile(e: { x?: number; y?: number }): string {
  return e.x === undefined || e.y === undefined ? "" : ` at ${e.x}, ${e.y}`;
}

export function eventLine(e: TelemetryEvent, name: Namer): string {
  switch (e.e) {
    case "begin":
      return "Play began";
    case "stage":
      return `Started ${name(e.q)}, step ${e.i + 1} (${e.k.replace(/_/g, " ")})`;
    case "stage_done":
      return `Finished ${name(e.q)}, step ${e.i + 1} in ${span(e.dt)}${e.falls ? `, knocked down ${e.falls} time${e.falls === 1 ? "" : "s"}` : ""}`;
    case "quest_done":
      return `Completed ${name(e.q)} in ${span(e.dt)}`;
    case "mission":
      return `Mission ${name(e.q)}: ${e.s}${e.i === undefined ? "" : ` at step ${e.i + 1}`}`;
    case "fall":
      return `Knocked down by ${name(e.by)} in ${name(e.a)}${tile(e)}${e.boss ? `, fighting ${name(e.boss)}` : ""}${at(e, name)}`;
    case "stuck": {
      const guide = e.gx === undefined || e.gy === undefined ? "" : `; the guide pointed at ${e.gx}, ${e.gy}${e.ga && e.ga !== e.a ? ` in ${name(e.ga)}` : ""}`;
      const pressed = e.p?.length ? `; pressing ${e.p.join(", ")}` : "";
      return `No progress for ${span(e.dt)} in ${name(e.a)}${tile(e)}: ${STUCK_TEXT[e.how] ?? e.how}${guide}${pressed}${at(e, name)}`;
    }
    case "again":
      return `Back at the ${e.what} ${name(e.id)}, time number ${e.n}`;
    case "boss":
      return `Fought ${name(e.ref)}, attempt ${e.n}: ${e.r === "left" ? "walked away" : e.r} after ${span(e.dt)}${e.r === "won" ? "" : `, the boss had ${e.hp}% health left`}${e.phase === undefined ? "" : `, phase ${e.phase + 1}`}`;
    case "help":
      return `Opened help${at(e, name)}`;
    case "quit":
      return `${e.how === "closed" ? "Closed the page" : "Switched away from the page"} after ${span(e.played)} of play${e.a ? ` in ${name(e.a)}` : ""}${tile(e)}${e.boss ? `, fighting ${name(e.boss)}` : ""}${at(e, name)}`;
    case "resume":
      return "Came back to the page";
    case "restart":
      return "Started over";
    case "end":
      return `${e.r === "won" ? "Won" : "Lost"} after ${span(e.played)} of play, knocked down ${e.falls} time${e.falls === 1 ? "" : "s"}`;
    case "fault":
      return `Fault: ${FAULT_TEXT[e.why] ?? e.why}${at(e, name)}`;
    case "ui":
      return `Had the ${e.w} open${e.dt === undefined ? "" : ` for ${span(e.dt)}`}${at(e, name)}`;
    case "cam":
      return `Switched to the ${e.to === "first" ? "first-person" : e.to} camera`;
  }
}

export interface SessionRow {
  id: string;
  day: string;
  who: string;
  setup: string;
  played: string;
  ending: string;
  last: string;
  quality: string;
  events: { t: string; text: string; kind: TelemetryEvent["e"] }[];
}

export function sessionRow(trace: SessionTrace, name: Namer): SessionRow {
  const events = traceEvents(trace);
  const lastStage = [...events].reverse().find((e): e is Extract<TelemetryEvent, { e: "stage" }> => e.e === "stage");
  const fps = fpsClassOf(trace.fps);
  const setup = [trace.dev, trace.inp.join(" + "), trace.r.join(" + "), trace.cam?.join(" + "), trace.scr ? `screen ${trace.scr}` : null, fps ? `picture ${fps}` : null, trace.load ? `load ${trace.load.replace("_", " ")}` : null]
    .filter(Boolean)
    .join(" · ");
  const gaps = [trace.missing ? `${trace.missing} report${trace.missing === 1 ? "" : "s"} never arrived` : null, trace.lost ? `${trace.lost} dropped by the page` : null, trace.cut ? `${trace.cut} events cut` : null].filter(Boolean).join(", ");
  return {
    id: trace.id,
    day: trace.day,
    who: trace.probe ? "probe" : trace.auto ? "automated" : "person",
    setup,
    played: `${span(trace.played)} played${trace.idle >= 30 ? `, ${span(trace.idle)} idle` : ""}${trace.hidden >= 30 ? `, ${span(trace.hidden)} away` : ""}${trace.menu >= 30 ? `, ${span(trace.menu)} in menus` : ""}`,
    ending: trace.began ? END_TEXT[trace.end] : "Never began play",
    last: lastStage ? `${name(lastStage.q)}, step ${lastStage.i + 1}` : "",
    quality: gaps,
    events: events.map((e) => ({ t: clock(e.t), text: eventLine(e, name), kind: e.e })),
  };
}

export interface AreaMark {
  kind: MarkKind;
  x: number;
  y: number;
  text: string;
}

export interface AreaMap {
  area: string;
  w: number;
  h: number;
  paths: string[];
  marks: AreaMark[];
  guides: { x: number; y: number }[];
}

export function areaMaps(traces: GameTraces, summary: GameSummary | null, name: Namer): AreaMap[] {
  const maps = new Map<string, AreaMap>();
  const size = new Map<string, { w: number; h: number }>();
  for (const h of summary?.heat ?? []) size.set(h.area, { w: h.w * h.size, h: h.h * h.size });
  const map = (area: string) => {
    let m = maps.get(area);
    if (!m) maps.set(area, (m = { area, w: 0, h: 0, paths: [], marks: [], guides: [] }));
    return m;
  };
  for (const trace of traces.sessions) {
    if (trace.probe) continue;
    for (const p of trace.path) {
      const points: string[] = [];
      for (let i = 0; i + 2 < p.p.length; i += 3) points.push(`${p.p[i + 1]},${p.p[i + 2]}`);
      if (points.length > 1) map(p.a).paths.push(points.join(" "));
    }
    for (const e of traceEvents(trace)) {
      if (e.e === "stuck") {
        map(e.a).marks.push({ kind: "stall", x: e.x, y: e.y, text: eventLine(e, name) });
        if (e.gx !== undefined && e.gy !== undefined && (e.ga === undefined || e.ga === e.a)) map(e.a).guides.push({ x: e.gx, y: e.gy });
      } else if (e.e === "fall") map(e.a).marks.push({ kind: "down", x: e.x, y: e.y, text: eventLine(e, name) });
      else if (e.e === "quit" && e.a && e.x !== undefined && e.y !== undefined) map(e.a).marks.push({ kind: "left", x: e.x, y: e.y, text: eventLine(e, name) });
    }
  }
  for (const m of maps.values()) {
    const known = size.get(m.area);
    let w = known?.w ?? 0;
    let h = known?.h ?? 0;
    for (const mark of [...m.marks, ...m.guides]) {
      w = Math.max(w, mark.x + 2);
      h = Math.max(h, mark.y + 2);
    }
    for (const path of m.paths) {
      for (const pair of path.split(" ")) {
        const [x, y] = pair.split(",").map(Number);
        w = Math.max(w, (x ?? 0) + 2);
        h = Math.max(h, (y ?? 0) + 2);
      }
    }
    m.w = Math.max(8, w);
    m.h = Math.max(8, h);
  }
  return [...maps.values()].filter((m) => m.marks.length > 0 || m.paths.length > 0).sort((a, b) => b.marks.length - a.marks.length || a.area.localeCompare(b.area));
}

export interface FunnelRow {
  key: string;
  label: string;
  objective: string;
  main: boolean;
  reached: number;
  finished: number;
  share: number;
  median: string;
  falls: number;
  stuck: number;
  help: number;
  quits: number;
}

export function funnelRows(summary: GameSummary, name: Namer): FunnelRow[] {
  const top = Math.max(1, ...summary.stages.map((s) => s.reached));
  return summary.stages.map((s) => ({
    key: `${s.quest}:${s.stage}`,
    label: `${name(s.quest)}, step ${s.stage + 1}`,
    objective: s.objective.replace(/_/g, " "),
    main: s.main,
    reached: s.reached,
    finished: s.finished,
    share: s.reached / top,
    median: s.medianS === null ? "" : span(s.medianS),
    falls: s.falls,
    stuck: s.stuck,
    help: s.help,
    quits: s.quits,
  }));
}

export function inputsUsed(traces: GameTraces): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of traces.sessions) {
    if (t.auto) continue;
    for (const kind of new Set(t.inp)) out[kind] = (out[kind] ?? 0) + 1;
  }
  return out;
}

export function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function shares(record: Record<string, number> | undefined): { key: string; share: number }[] {
  return Object.entries(record ?? {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([key, share]) => ({ key, share }));
}
