import { Flag, JOBS, missionTimer, topWalkSpeed, type SideJob } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { rideWords } from "../../guide/ride";
import { capitalize } from "../../guide/words";
import { spawnEnemy } from "../../spawn";
import { openArea, pin, scaleToDistrict, unpin, onScreen } from "../core";
import { classify } from "../crime/factions";
import { giveMoney } from "../crime/economy";
import { missions, stageDef } from "../missions/data";
import { vehicleSpeed, tierOf } from "../missions/deps";
import { roadDistance } from "../missions/roads";
import { giveVehicle, playerVehicle, spawnPed } from "../vehicles";
import { city, emptyStep, jobDef, jobsOf, type JobRun, type JobStep } from "./data";
import { atPlace, near, type Place } from "./places";
import { JOB_KINDS_IMPL, type JobKindImpl } from "./kinds";

const PIN = "city";

export const kindOf = (job: SideJob): JobKindImpl | undefined => JOB_KINDS_IMPL[job.kind];

export function payFor(job: SideJob, done: number): number {
  return Math.round(tierOf(JOBS.pay, job.pay) * (1 + JOBS.streak * done));
}

export function jobPlace(g: Game, job: SideJob): { x: number; y: number; name: string } | null {
  if (!job.at) return null;
  const a = openArea(g);
  const poi = a?.open?.pois.find((p) => p.id === job.at);
  if (!poi) return null;
  const d = poi.door ?? poi;
  return { x: d.x, y: d.y, name: poi.name };
}

export function vehicleName(g: Game, id: string): string {
  return g.spec.vehicles?.find((v) => v.id === id)?.name ?? "";
}

export function inJobVehicle(g: Game, job: SideJob): Entity | null {
  const v = playerVehicle(g);
  if (!v) return null;
  return !job.vehicle || v.ref === job.vehicle ? v : null;
}

export function missionBlocks(g: Game, jobId: string): boolean {
  const m = missions(g);
  if (!m.active) return false;
  const q = g.d.quests.find((x) => x.id === m.active);
  if (!q || q.state !== "active") return false;
  const o = stageDef(g, q.id, q.stage)?.objective;
  return !((o?.type === "job" && (!o.ref || o.ref === jobId)) || o?.type === "buy");
}

export function jobOffer(g: Game): SideJob | null {
  const d = city(g);
  const a = openArea(g);
  if (d.run || d.cd > 0 || !a || g.area !== a || g.d.state.mode !== "playing" || !g.player.alive) return null;
  const p = g.player;
  for (const job of jobsOf(g)) {
    if (!kindOf(job) || missionBlocks(g, job.id)) continue;
    const at = jobPlace(g, job);
    if (at && near(p.x, p.y, at.x, at.y, JOBS.offerRange)) return job;
  }
  const v = playerVehicle(g);
  if (v) {
    const here = g.spec.regions.find((r) => r.id === g.d.state.open?.region)?.id ?? "";
    for (const job of jobsOf(g)) {
      if (!kindOf(job) || !job.vehicle || job.vehicle !== v.ref || missionBlocks(g, job.id)) continue;
      if (job.regions.length && !job.regions.includes(here)) continue;
      return job;
    }
  }
  return null;
}

export function startJob(g: Game, id: string): string {
  const d = city(g);
  const job = jobDef(g, id);
  const impl = job && kindOf(job);
  if (!job || !impl) return "There is no such job.";
  if (d.run) return "";
  if (missionBlocks(g, id)) return "Finish or abandon the mission you are on first.";
  const offer = jobOffer(g);
  if (offer?.id !== id) {
    const at = jobPlace(g, job);
    if (at) return `Go to ${at.name} to start ${job.name}.`;
    return job.vehicle ? `${capitalize(rideWords(g, job.vehicle).getIn)} ${article(vehicleName(g, job.vehicle))} to start ${job.name}.` : `You cannot start ${job.name} here.`;
  }
  const run: JobRun = { job: id, done: 0, earned: 0, step: emptyStep("board"), carried: 0, boarded: false, outT: 0, ents: [] };
  d.run = run;
  if (impl.drives(job) && !inJobVehicle(g, job)) {
    const at = jobPlace(g, job);
    if (job.vehicle && at) {
      const v = giveVehicle(g, job.vehicle, { x: at.x, y: at.y }, `job:${id}`);
      if (v) run.step.ent = v.id;
    }
    run.step.phase = "board";
  } else {
    run.boarded = impl.drives(job);
    impl.begin(g, job, run);
  }
  g.emit({ t: "job", job: id, state: "start", pay: 0, text: `${job.name} started.` });
  g.d.guideDirty = true;
  return "";
}

export function endJob(g: Game, how: "stopped" | "done" | "failed", why = ""): void {
  const d = city(g);
  const run = d.run;
  if (!run) return;
  const job = jobDef(g, run.job);
  clearEntities(g, run);
  d.run = null;
  d.cd = JOBS.cooldown;
  const name = job?.name ?? run.job;
  const tally = run.done ? ` You completed ${run.done} and earned ${run.earned}.` : "";
  const text = how === "failed" ? `${name} failed: ${why}${tally}` : `${name} finished.${why ? ` ${why}` : ""}${tally}`;
  g.emit({ t: "job", job: run.job, state: how === "failed" ? "failed" : "done", pay: 0, text: text.trim() });
  g.d.guideDirty = true;
}

export function completeStep(g: Game, job: SideJob, run: JobRun, text: string): void {
  const d = city(g);
  const pay = payFor(job, run.done);
  run.done++;
  run.earned += pay;
  d.total[job.id] = (d.total[job.id] ?? 0) + 1;
  giveMoney(g, pay);
  g.emit({ t: "job", job: job.id, state: "step", pay, text });
  g.signal("job_done", job.id, 1);
  g.d.guideDirty = true;
}

export function stepTo(g: Game, run: JobRun, phase: string, place: Place | { x: number; y: number; label: string; where: string }, timed: boolean, job: SideJob): void {
  const s = emptyStep(phase);
  s.x = place.x;
  s.y = place.y;
  s.has = true;
  s.label = place.label;
  s.where = place.where;
  if (timed) {
    const a = openArea(g);
    const len = "len" in place && place.len > 0 ? place.len : roadDistance(a, g.player, place);
    s.limit = stepTimer(g, job, len);
  }
  run.step = s;
}

export function stepTimer(g: Game, job: SideJob, len: number): number {
  const v = playerVehicle(g);
  const speed = vehicleSpeed(g.spec, job.vehicle || v?.ref || "") || vehicleSpeed(g.spec, v?.ref ?? "");
  const walk = topWalkSpeed(g.spec);
  return missionTimer(Math.max(1, len), speed || walk, JOBS.timer) + Math.round((len / 100) * JOBS.slackPer100);
}

export function spawnFare(g: Game, run: JobRun, x: number, y: number): void {
  const peds = g.spec.peds ?? [];
  run.step.entKind = "";
  run.step.ent = 0;
  if (!peds.length) return;
  const ref = run.step.entRef || peds[Math.floor(g.rand() * peds.length) % peds.length]!.id;
  const e = spawnPed(g, ref, x, y);
  if (!e) return;
  holdFare(e, x, y);
  e.ai.cityJob = run.job;
  pin(e, PIN);
  run.step.ent = e.id;
  run.step.entRef = ref;
  run.step.entKind = "ped";
}

export function holdFare(e: Entity, x: number, y: number): void {
  e.ai.amb = "";
  if (e.ai.st !== "flee" && e.ai.st !== "dodge") {
    e.ai.st = "stand";
    e.ai.wt = 1e9;
    e.ai.wx = 0;
    e.ai.wy = 0;
    e.x = x;
    e.y = y;
    e.vx = e.vy = 0;
  }
}

export function spawnTarget(g: Game, run: JobRun, ref: string, x: number, y: number, step: JobStep | null): Entity | null {
  const e = spawnEnemy(g, ref, x, y, false);
  if (!e) return null;
  scaleToDistrict(g, e);
  e.ai.owProv = true;
  classify(g, e);
  e.ai.cityJob = run.job;
  pin(e, PIN);
  if (step) {
    step.ent = e.id;
    step.entRef = ref;
    step.entKind = "enemy";
  } else run.ents.push(e.id);
  return e;
}

export function liveEntity(g: Game, id: number): Entity | undefined {
  if (!id) return undefined;
  const e = g.get(id);
  return e && !e.gone && !(e.kind === "vehicle" && e.flags & (Flag.Wrecking | Flag.Wrecked)) ? e : undefined;
}

function clearEntities(g: Game, run: JobRun): void {
  const d = city(g);
  const ids = [...run.ents];
  if (run.step.entKind) ids.push(run.step.ent);
  for (const id of ids) {
    const e = liveEntity(g, id);
    if (!e) continue;
    unpin(e);
    delete e.ai.cityJob;
    if (!e.alive || !onScreen(g, e.x, e.y)) g.remove(e);
    else d.leave.push(e.id);
  }
}

export function tickLeftovers(g: Game): void {
  const d = city(g);
  if (!d.leave.length) return;
  d.leave = d.leave.filter((id) => {
    const e = liveEntity(g, id);
    if (!e) return false;
    if (e.alive && onScreen(g, e.x, e.y)) return true;
    g.remove(e);
    return false;
  });
}

export function restoreStep(g: Game): void {
  const run = city(g).run;
  const a = openArea(g);
  if (!run || !a || g.area !== a) return;
  const s = run.step;
  if (!s.entKind || liveEntity(g, s.ent)) return;
  if (s.entKind === "ped") spawnFare(g, run, s.x, s.y);
  else if (s.entKind === "enemy") spawnTarget(g, run, s.entRef, s.x, s.y, s);
  run.ents = run.ents.filter((id) => liveEntity(g, id));
}

export function tickJob(g: Game): void {
  const d = city(g);
  const run = d.run;
  if (!run) return;
  const job = jobDef(g, run.job);
  const impl = job && kindOf(job);
  if (!job || !impl) {
    endJob(g, "stopped");
    return;
  }
  if (missionBlocks(g, job.id)) {
    endJob(g, "stopped", "You took a mission.");
    return;
  }
  const a = openArea(g);
  if (!a || g.area !== a) {
    if (impl.drives(job) && run.boarded) return outOfVehicle(g, job, run);
    return;
  }
  const dt = g.dt;
  run.step.t += dt;
  if (impl.drives(job)) {
    const v = inJobVehicle(g, job);
    if (!v) {
      if (run.boarded) return outOfVehicle(g, job, run);
      return;
    }
    run.outT = 0;
    if (!run.boarded) {
      run.boarded = true;
      impl.begin(g, job, run);
      g.d.guideDirty = true;
      return;
    }
  }
  impl.tick(g, job, run);
}

function outOfVehicle(g: Game, job: SideJob, run: JobRun): void {
  run.outT += g.dt;
  if (run.outT > JOBS.outSeconds) endJob(g, "failed", `you left the ${vehicleName(g, job.vehicle) || rideWords(g, job.vehicle).noun}.`);
}

export function jobInstruction(g: Game): string {
  const run = city(g).run;
  const job = run && jobDef(g, run.job);
  const impl = job && kindOf(job);
  if (!run || !job || !impl) return "";
  if (impl.drives(job)) {
    const vname = vehicleName(g, job.vehicle);
    const w = rideWords(g, job.vehicle);
    if (!inJobVehicle(g, job)) {
      if (run.boarded) return `Get back ${w.on} the ${vname || w.noun} within ${Math.max(0, Math.ceil(JOBS.outSeconds - run.outT))} seconds.`;
      const v = liveEntity(g, run.step.ent);
      const at = jobPlace(g, job);
      if (v && at) return `${capitalize(w.getIn)} the ${vname} outside ${at.name}.`;
      return `${capitalize(w.getIn)} ${vname ? article(vname) : `a ${w.noun}`} to start ${job.name}.`;
    }
  }
  return impl.say(g, job, run);
}

export function article(name: string): string {
  if (!name) return "a vehicle";
  return `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
}

export function jobPlacePhrase(g: Game, job: SideJob): string {
  const at = jobPlace(g, job);
  const a = openArea(g);
  return at && a ? atPlace(g, a, at.name, at.x, at.y) : "";
}

export function jobTarget(g: Game): { area: string; x: number; y: number; entity?: number; label: string } | null {
  const run = city(g).run;
  const job = run && jobDef(g, run.job);
  const a = openArea(g);
  if (!run || !job || !a) return null;
  const s = run.step;
  if (g.area !== a) return null;
  const impl = kindOf(job);
  if (impl?.drives(job) && !inJobVehicle(g, job)) {
    const v = liveEntity(g, s.ent) ?? (run.boarded ? lastVehicle(g, job) : undefined);
    if (v && v.kind === "vehicle") return { area: a.id, x: v.x, y: v.y, entity: v.id, label: `the ${vehicleName(g, v.ref) || "vehicle"}` };
    if (!run.boarded) return null;
  }
  const e = s.entKind ? liveEntity(g, s.ent) : undefined;
  if (e) return { area: a.id, x: e.x, y: e.y, entity: e.id, label: s.label };
  return s.has ? { area: a.id, x: s.x, y: s.y, label: s.label } : null;
}

function lastVehicle(g: Game, job: SideJob): Entity | undefined {
  let best: Entity | undefined;
  let bd = Infinity;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "vehicle" || !e.alive || e.gone || e.flags & (Flag.Wrecking | Flag.Wrecked) || (job.vehicle && e.ref !== job.vehicle)) continue;
    const dd = (e.x - g.player.x) ** 2 + (e.y - g.player.y) ** 2;
    if (dd < bd && dd < 30 * 30) (bd = dd), (best = e);
  }
  return best;
}

export { near };
