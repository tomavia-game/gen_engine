/**
 * Side jobs (docs/FLESHOUT.md, C1): repeatable paid work between missions.
 *
 * A job starts from its place (a POI of kind `job`, within JOBS.offerRange of its door)
 * or, when it names a vehicle, from sitting in that vehicle anywhere; the sim offers it
 * (`OpenView.job` with state "offer") and the `job` UI command starts or stops it. It then
 * runs as a loop of steps, each with an engine-written instruction and a target: the
 * kind's module (JOB_KIND_IMPLS, ./kinds.ts) chooses the next fare, door or target and
 * says when a step is done. Each one done pays JOBS.pay by the job's tier, plus
 * JOBS.streak for each one before it in the same run, and fires `job_done`.
 *
 * A run ends when the player stops it, fails a step (a timer runs out, a fare is hurt),
 * stays out of the job's vehicle for JOBS.outSeconds, falls or is arrested, or takes a
 * mission: missions and jobs never run together, except a mission whose current stage
 * is a `job` objective for this very job.
 */
import { Flag, JOBS, TOP, missionTimer, type SideJob } from "@gen/spec";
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

/** What the next one done in this run pays. */
export function payFor(job: SideJob, done: number): number {
  return Math.round(tierOf(JOBS.pay, job.pay) * (1 + JOBS.streak * done));
}

/** The job's place: its landmark's door in the open area. */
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

/** In a vehicle the job accepts: its own vehicle, or any when it names none. */
export function inJobVehicle(g: Game, job: SideJob): Entity | null {
  const v = playerVehicle(g);
  if (!v) return null;
  return !job.vehicle || v.ref === job.vehicle ? v : null;
}

/**
 * Does a mission stand in the way of this job? A running mission blocks every job unless
 * its current stage asks for this job (objective `job` with this ref, or any) or asks the
 * player to buy a property (the money for it may have to be earned first).
 */
export function missionBlocks(g: Game, jobId: string): boolean {
  const m = missions(g);
  if (!m.active) return false;
  const q = g.d.quests.find((x) => x.id === m.active);
  if (!q || q.state !== "active") return false;
  const o = stageDef(g, q.id, q.stage)?.objective;
  return !((o?.type === "job" && (!o.ref || o.ref === jobId)) || o?.type === "buy");
}

/** The job the player could start right here, or null. */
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

/** Start a job (the `job` command). Returns a reason it cannot start, or "". */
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
    // At the job's place: its vehicle waits at the kerb outside (the same one each time).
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

/** End the running job: stopped by the player (or a mission), done (a rampage's time), or failed. */
export function endJob(g: Game, how: "stopped" | "done" | "failed", why = ""): void {
  const d = city(g);
  const run = d.run;
  if (!run) return;
  const job = jobDef(g, run.job);
  clearEntities(g, run);
  d.run = null;
  d.cd = JOBS.cooldown;
  const name = job?.name ?? run.job;
  const tally = run.done ? ` ${run.done} done, ${run.earned} earned.` : "";
  const text = how === "failed" ? `${name} failed: ${why}${tally}` : `${name} over.${why ? ` ${why}` : ""}${tally}`;
  g.emit({ t: "job", job: run.job, state: how === "failed" ? "failed" : "done", pay: 0, text: text.trim() });
  g.d.guideDirty = true;
}

/** One fare, delivery or target done: pay, count, signal; the kind then sets the next step. */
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

/** Set the step to a place, with an optional clock measured on the road route from the player. */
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

/**
 * Seconds for a timed step: missionTimer on the road route at the speed of the vehicle
 * the job is done in (OPEN_FAIR.minSecondsPer100 is its floor), plus JOBS.slackPer100.
 */
export function stepTimer(g: Game, job: SideJob, len: number): number {
  const v = playerVehicle(g);
  const speed = vehicleSpeed(g.spec, job.vehicle || v?.ref || "") || vehicleSpeed(g.spec, v?.ref ?? "");
  const walk = tierOf(TOP.moveSpeed, g.spec.player.speed);
  return missionTimer(Math.max(1, len), speed || walk, JOBS.timer) + Math.round((len / 100) * JOBS.slackPer100);
}

/** A waiting fare (a pedestrian look from the spec, standing still), or none when the game has no pedestrians. */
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

/** A fare stands where it waits: no wandering, no ambient despawn. */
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

/** A marked target: an enemy of `ref`, hostile (not a bystander, so stopping it is no crime), scaled to its district and pinned. */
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
  // A burning vehicle or a burnt wreck is not a live job vehicle.
  return e && !e.gone && !(e.kind === "vehicle" && e.flags & (Flag.Wrecking | Flag.Wrecked)) ? e : undefined;
}

/** Remove what a run spawned: out of sight at once, in sight once the player looks away. */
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

/** Entities left behind by an ended run go once out of sight. */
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

/** After an area load: the step's fare or target comes back where it was (an area change drops live entities). */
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

/** Per playing tick while a job runs. */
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
    // Inside a building: a vehicle job's clock of being out of the vehicle still runs.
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

/** Instruction for the running job's current step (engine-written). */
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

/** "a Cab", "an Ice Truck". */
export function article(name: string): string {
  if (!name) return "a vehicle";
  return `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
}

/** "at Courier Depot in the Old Quarter" for a job's place. */
export function jobPlacePhrase(g: Game, job: SideJob): string {
  const at = jobPlace(g, job);
  const a = openArea(g);
  return at && a ? atPlace(g, a, at.name, at.x, at.y) : "";
}

/** The step's target as the HUD and the guide show it (null when it has none). */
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

/** The job's own vehicle nearest the player (after getting out of it). */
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
