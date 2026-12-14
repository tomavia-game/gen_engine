/**
 * One module per job kind (JOB_KINDS), registered as JOB_KIND_IMPLS. Each chooses the
 * next step (`begin` after the start and after each one done), watches it every tick and
 * writes its instruction. The run engine (./jobs.ts) handles starting, the vehicle,
 * paying and ending.
 *
 *   taxi       fares wait at the kerb out of sight; drive each to a place JOBS.routeMin to
 *              routeMax tiles away by road before the clock runs out.
 *   courier    parcels from the depot (JOBS.courierLoad a round) to marked doors, each
 *              against the clock; back to the depot when the van is empty.
 *   vigilante  a marked criminal of the job's target enemy appears out of sight; each one
 *              stopped pays more than the last (the streak).
 *   bounty     one named target far away (JOBS.bountyMin to bountyMax); the next is posted
 *              when it is down.
 *   rampage    as many members of the job's faction as possible in JOBS.rampageSeconds;
 *              more are sent as they fall, from out of sight.
 *
 * `hunt` and `supply` (survival flavoured) are not built: they stay disabled.
 */
import { JOBS, MISSION, type SideJob } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { rideWords } from "../../guide/ride";
import { openArea } from "../core";
import type { JobRun } from "./data";
import { emptyStep } from "./data";
import { factionOfRef, seen } from "./events";
import {
  completeStep, endJob, holdFare, jobPlace, jobPlacePhrase, liveEntity, spawnFare, spawnTarget, stepTo, vehicleName,
} from "./jobs";
import { districtPhrase, hostileSpot, kerbOutOfSight, near, routeDestination } from "./places";

export interface JobKindImpl {
  /** The job is done at the wheel: of its own vehicle, or of any when it names none. */
  drives(job: SideJob): boolean;
  /** Choose the next step (after the start, after boarding, after each one done). */
  begin(g: Game, job: SideJob, run: JobRun): void;
  /** Per playing tick in the open area: progress, completion, failure. */
  tick(g: Game, job: SideJob, run: JobRun): void;
  /** The current step's instruction, one or two plain sentences. */
  say(g: Game, job: SideJob, run: JobRun): string;
  /** The prompt line: what the job is, for the offer. */
  offer(g: Game, job: SideJob): string;
}

const ARRIVE = MISSION.arriveRadius * 2;

const enemyName = (g: Game, id: string) => g.spec.enemies.find((e) => e.id === id)?.name ?? id.replace(/_/g, " ");
const factionName = (g: Game, id: string) => g.spec.factions?.find((f) => f.id === id)?.name ?? id.replace(/_/g, " ");
const the = (name: string) => (/^the /i.test(name) ? name : `the ${name}`);
const secs = (n: number) => `${Math.max(0, Math.ceil(n))} seconds`;

/** Is the player (or the vehicle they drive) within the arrival radius of the step's point? */
function arrived(g: Game, run: JobRun, r = ARRIVE): boolean {
  const p = g.player;
  return run.step.has && near(p.x, p.y, run.step.x, run.step.y, r);
}

/** Wait for a place: `find` steps try again next tick. */
function waiting(run: JobRun, phase: string): void {
  if (run.step.phase !== phase || run.step.has) run.step = emptyStep(phase);
}

/* ------------------------------------------------------------------ taxi */

const taxi: JobKindImpl = {
  drives: () => true,
  begin(g, _job, run) {
    findFare(g, run);
  },
  tick(g, job, run) {
    const s = run.step;
    if (s.phase === "find") return findFare(g, run);
    if (s.phase === "pickup") {
      const fare = liveEntity(g, s.ent);
      if (s.entKind === "ped" && (!fare || !fare.alive)) {
        if (fare && !fare.alive) return endJob(g, "failed", "the fare was hurt.");
        return findFare(g, run);
      }
      if (fare) holdFare(fare, s.x, s.y);
      if (!arrived(g, run)) return;
      if (fare) g.remove(fare);
      const dest = routeDestination(g, { x: s.x, y: s.y }, JOBS.routeMin, JOBS.routeMax, 0.7, [{ x: s.x, y: s.y }]);
      if (!dest) return findFare(g, run);
      stepTo(g, run, "ride", dest, true, job);
      const go = rideWords(g, job.vehicle).go;
      g.emit({ t: "job", job: job.id, state: "step", pay: 0, text: `Fare on board: ${dest.label === "the marked door" ? `${go} to the marked stop` : `${go} to ${dest.label}`}.` });
      return;
    }
    if (s.phase === "ride") {
      if (s.limit >= 0 && s.t > s.limit) return endJob(g, "failed", "the fare ran out of patience.");
      if (!arrived(g, run)) return;
      completeStep(g, job, run, "Fare delivered.");
      findFare(g, run);
    }
  },
  say(g, job, run) {
    const s = run.step;
    const w = rideWords(g, job.vehicle);
    const vn = vehicleName(g, job.vehicle) || (w.noun === "vehicle" ? "car" : w.noun);
    if (s.phase === "pickup") return `Pick up the fare waiting ${s.where}.`;
    if (s.phase === "ride") {
      const to = s.label === "the marked door" ? `the marked stop ${s.where}` : `${s.label} ${s.where.replace(/^at [^ ].*? (in|on|at) /, "$1 ")}`;
      return `${w.Go} the fare to ${s.label === "the marked door" ? to : s.where.replace(/^at /, "")} before ${secs(s.limit - s.t)} run out.`.replace(/ {2,}/g, " ");
    }
    return `${w.Go} around ${w.on} the ${vn}: the next fare will be marked.`;
  },
  offer: (g, job) => {
    const w = rideWords(g, job.vehicle);
    return `Pick up fares ${w.on} ${job.vehicle ? `the ${vehicleName(g, job.vehicle)}` : "any car"} and ${w.go} them where they ask.`;
  },
};

function findFare(g: Game, run: JobRun): void {
  waiting(run, "find");
  const a = openArea(g);
  if (!a || g.area !== a) return;
  for (let i = 0; i < JOBS.findTries; i++) {
    const at = kerbOutOfSight(g);
    if (!at) continue;
    run.step = emptyStep("pickup");
    run.step.x = at.x;
    run.step.y = at.y;
    run.step.has = true;
    run.step.label = "the fare";
    run.step.where = districtPhrase(g, a, at.x, at.y);
    spawnFare(g, run, at.x, at.y);
    g.d.guideDirty = true;
    return;
  }
}

/* --------------------------------------------------------------- courier */

const courier: JobKindImpl = {
  drives: (job) => !!job.vehicle,
  begin(g, job, run) {
    const depot = jobPlace(g, job);
    // Starting at the depot loads the first round; started from the van elsewhere, the depot comes first.
    if (!depot || near(g.player.x, g.player.y, depot.x, depot.y, JOBS.offerRange + ARRIVE)) {
      run.carried = JOBS.courierLoad;
      nextDoor(g, job, run);
    } else toDepot(g, job, run);
  },
  tick(g, job, run) {
    const s = run.step;
    if (s.phase === "find") return nextDoor(g, job, run);
    if (s.phase === "load") {
      if (!arrived(g, run)) return;
      run.carried = JOBS.courierLoad;
      g.emit({ t: "job", job: job.id, state: "step", pay: 0, text: `${JOBS.courierLoad} ${parcels(g, job, JOBS.courierLoad)} loaded.` });
      return nextDoor(g, job, run);
    }
    if (s.phase === "deliver") {
      if (s.limit >= 0 && s.t > s.limit) return endJob(g, "failed", `the ${parcels(g, job, 1)} came too late.`);
      if (!arrived(g, run)) return;
      run.carried = Math.max(0, run.carried - 1);
      completeStep(g, job, run, `${capital(parcels(g, job, 1))} delivered.`);
      if (run.carried > 0 || !jobPlace(g, job)) {
        if (!jobPlace(g, job)) run.carried = Math.max(run.carried, 1);
        return nextDoor(g, job, run);
      }
      return toDepot(g, job, run);
    }
  },
  say(g, job, run) {
    const s = run.step;
    if (s.phase === "load") return `Go back to ${s.label} for more ${parcels(g, job, 2)}.`;
    if (s.phase === "deliver") {
      const left = run.carried > 1 ? ` (${run.carried} on board)` : "";
      return `Deliver the ${parcels(g, job, 1)} to the marked door ${s.where} within ${secs(s.limit - s.t)}${left}.`;
    }
    return `Wait for the next address.`;
  },
  offer: (g, job) => `Carry ${parcels(g, job, 2)} from the depot to marked doors against the clock.`,
};

function parcels(g: Game, job: SideJob, n: number): string {
  const name = g.spec.items.find((i) => i.id === job.item)?.name?.toLowerCase() ?? "parcel";
  if (n === 1) return name;
  return /s$/.test(name) ? name : `${name}s`;
}

const capital = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

function nextDoor(g: Game, job: SideJob, run: JobRun): void {
  waiting(run, "find");
  const dest = routeDestination(g, g.player, JOBS.routeMin * 0.6, JOBS.routeMax * 0.8, 0, []);
  if (!dest) return;
  stepTo(g, run, "deliver", { ...dest, label: "the marked door" }, true, job);
  g.d.guideDirty = true;
}

function toDepot(g: Game, job: SideJob, run: JobRun): void {
  const depot = jobPlace(g, job);
  if (!depot) return nextDoor(g, job, run);
  stepTo(g, run, "load", { x: depot.x, y: depot.y, label: depot.name, where: jobPlacePhrase(g, job) }, false, job);
  g.d.guideDirty = true;
}

/* ------------------------------------------------- vigilante and bounty */

/** The enemy a vigilante or bounty job marks: its target, else a member of a faction that is not the law. */
function markedEnemy(g: Game, job: SideJob): string {
  if (job.target && g.spec.enemies.some((e) => e.id === job.target)) return job.target;
  const law = g.spec.open?.wanted.faction ?? "";
  for (const f of g.spec.factions ?? []) {
    if (f.id === law || f.kind === "law" || f.kind === "crew") continue;
    if (f.members[0]) return f.members[0];
  }
  return g.spec.enemies.find((e) => !e.faction || e.faction !== law)?.id ?? "";
}

function huntKind(far: boolean): JobKindImpl {
  const place = (g: Game, run: JobRun, job: SideJob): void => {
    waiting(run, "find");
    const ref = markedEnemy(g, job);
    if (!ref) return;
    const min = far ? JOBS.bountyMin : JOBS.targetMin;
    const max = far ? JOBS.bountyMax : JOBS.targetMin + 18;
    const a = openArea(g);
    if (!a || g.area !== a) return;
    for (let i = 0; i < JOBS.findTries; i++) {
      const at = hostileSpot(g, min, max);
      if (!at) continue;
      run.step = emptyStep("hunt");
      run.step.x = at.x;
      run.step.y = at.y;
      run.step.has = true;
      run.step.label = the(enemyName(g, ref));
      run.step.where = districtPhrase(g, a, at.x, at.y);
      spawnTarget(g, run, ref, at.x, at.y, run.step);
      g.d.guideDirty = true;
      return;
    }
  };
  return {
    drives: () => false,
    begin: (g, job, run) => place(g, run, job),
    tick(g, job, run) {
      const s = run.step;
      if (s.phase === "find") return place(g, run, job);
      const e = liveEntity(g, s.ent);
      const down = !!s.ent && seen(g).felled.some((f) => f.id === s.ent);
      if (!down) {
        if (!e || !e.alive) return place(g, run, job);
        // Keep the marker where the target is (it moves).
        s.x = Math.round(e.x * 100) / 100;
        s.y = Math.round(e.y * 100) / 100;
        return;
      }
      completeStep(g, job, run, far ? `Bounty collected: ${s.label} is down.` : `${capital(s.label)} stopped.`);
      s.ent = 0;
      s.entKind = "";
      place(g, run, job);
    },
    say(g, job, run) {
      const s = run.step;
      if (s.phase !== "hunt") return far ? "Wait for the next bounty to be posted." : "Wait for the next criminal to be marked.";
      const law = job.faction ? ` for ${the(factionName(g, job.faction))}` : "";
      return far ? `Find and bring down ${s.label} ${s.where}: the bounty is posted${law}.` : `Stop ${s.label} ${s.where}${law}.`;
    },
    offer: (g, job) => {
      const who = the(enemyName(g, markedEnemy(g, job)));
      return far ? `Take bounties: find ${who} far across the city and bring them down.` : `Hunt marked criminals: each ${enemyName(g, markedEnemy(g, job))} stopped pays more than the last.`.replace(who, who);
    },
  };
}

/* --------------------------------------------------------------- rampage */

/** Members of a faction the player brought down since the last tick. */
const felled = (g: Game, faction: string): number => seen(g).felled.filter((f) => factionOfRef(g, f.ref) === faction).length;

const rampage: JobKindImpl = {
  drives: () => false,
  begin(g, job, run) {
    run.step = emptyStep("rampage");
    run.step.limit = JOBS.rampageSeconds;
    run.step.label = the(factionName(g, job.faction));
  },
  tick(g, job, run) {
    const s = run.step;
    const n = felled(g, job.faction);
    for (let i = 0; i < n; i++) completeStep(g, job, run, `${capital(s.label)}: ${run.done + 1} down.`);
    if (s.t > s.limit) return endJob(g, "done", `Time is up: ${run.done} down.`);
    run.ents = run.ents.filter((id) => liveEntity(g, id)?.alive);
    const members = g.spec.factions?.find((f) => f.id === job.faction)?.members ?? [];
    if (members.length && run.ents.length < JOBS.rampageAlive && g.d.state.tick % 30 === 0) {
      const at = hostileSpot(g, JOBS.targetMin * 0.75, JOBS.targetMin + 10);
      if (at) spawnTarget(g, run, members[Math.floor(g.rand() * members.length) % members.length]!, at.x, at.y, null);
    }
    // The nearest member is the target to point at.
    let best: Entity | undefined;
    let bd = Infinity;
    for (const id of run.ents) {
      const e = liveEntity(g, id);
      if (!e || !e.alive) continue;
      const d = (e.x - g.player.x) ** 2 + (e.y - g.player.y) ** 2;
      if (d < bd) (bd = d), (best = e);
    }
    s.has = !!best;
    if (best) (s.x = Math.round(best.x * 100) / 100), (s.y = Math.round(best.y * 100) / 100);
  },
  say(g, _job, run) {
    const s = run.step;
    return `Take down as many of ${s.label} as you can: ${run.done} down, ${secs(s.limit - s.t)} left.`;
  },
  offer: (g, job) => `Take down as many of ${the(factionName(g, job.faction))} as you can in ${JOBS.rampageSeconds} seconds.`,
};

export const JOB_KINDS_IMPL: Record<string, JobKindImpl> = {
  taxi,
  courier,
  vigilante: huntKind(false),
  bounty: huntKind(true),
  rampage,
};
