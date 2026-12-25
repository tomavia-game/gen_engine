import { useEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { useHud } from "../context";
import { Icon } from "../icons";
import { formatTime } from "../labels";
import type { TrackerText } from "../director";
import { useDirector, useScreen } from "../screenText";
import { formatDistance } from "../waypoint";
import { UI_ATTR } from "../../input/dom";
import { touchLayout } from "../../input/touch";
import { HP_PER_HEART, ItemIcon, heartFills } from "../play/Status";
import { Minimap, type RouteInfo } from "../open/Minimap";
import { OwIcon } from "../open/icons";
import { mapView } from "../open/geo";
import { OpenKey } from "../open/keys";
import { KIND_LABEL, TIMER_LOW, activeMission, lawName, moneyText, raceText, stepText, timerText } from "../open/missions";
import { PHASE_LABEL, clockText, lastMoney, nightWarning, placeLabel, speedFill, wantedAdvice } from "../open/status";
import { WeaponIcon, useMenuActions } from "../open/common";
import { ammoLine, ammoWords } from "../open/ammo";
import { StepExtras } from "../open/flesh/ClarityHud";
import type { ElementId } from "./types";
import { feelCue } from "../../feel";
import { Gauge } from "../play/gauge";
import { Dress } from "./made/Dress";
import { MadeObjective, type ObjectiveParts } from "./made/MadeObjective";

const uiAttr = { [UI_ATTR]: "" };
const IDLE_MS = 4200;
const CELLS = 10;
const UNIT_LIMIT = 12;
const TICK_LIMIT = 30;

export function useIdle(key: string | number, on: boolean, ms = IDLE_MS): boolean {
  const seen = useRef({ key, at: performance.now() });
  if (seen.current.key !== key) seen.current = { key, at: performance.now() };
  return on && performance.now() - seen.current.at > ms;
}

export function El({ id, form, idle, tone, pulse, style, children }: { id: ElementId; form?: string; idle?: boolean; tone?: string; pulse?: boolean; style?: CSSProperties; children: ReactNode }): ReactElement {
  return (
    <div className={`gk-el gk-${id}${idle ? " is-idle" : ""}${tone ? ` is-${tone}` : ""}${pulse ? " is-pulse" : ""}`} data-el={id} data-form={form} data-gx-avoid="" style={style}>
      {children}
    </div>
  );
}

function pct(n: number, of: number): number {
  return of > 0 ? Math.max(0, Math.min(100, (n / of) * 100)) : 0;
}

export function KitHealth({ form, change }: { form: string; change: boolean }): ReactElement | null {
  const { state, notices, kit } = useHud();
  const { hp, maxHp } = state.player;
  const frac = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const low = frac <= 0.25 && hp > 0;
  const hurt = notices.hurtAt > 0 && performance.now() - notices.hurtAt < 500;
  const idle = useIdle(Math.ceil(hp), change && frac > 0.5);
  const label = `Health ${Math.ceil(hp)} of ${Math.round(maxHp)}`;
  const tone = low ? "low" : hurt ? "hurt" : undefined;
  if (form === "veil") {
    return (
      <div className={`gk-veil${low ? " is-low" : ""}${hurt ? " is-hurt" : ""}`} data-el="health" data-form="veil" role="img" aria-label={label}
        style={{ ["--gk-harm" as string]: (1 - frac).toFixed(3) }} />
    );
  }
  if (form === "gauge" && kit?.design) {
    return (
      <El id="health" form={kit.design.gauge} idle={idle} tone={tone}>
        <Dress at="plate" />
        <span className="gk-k">{kit.design.words?.health || "Health"}</span>
        <span className="gk-gauge" role="img" aria-label={label}><Gauge form={kit.design.gauge} fill={frac} text={String(Math.ceil(hp))} of={`/${Math.round(maxHp)}`} /></span>
      </El>
    );
  }
  const units = Math.max(1, Math.round(maxHp / HP_PER_HEART));
  if ((form === "hearts" || form === "pips") && units <= UNIT_LIMIT) {
    return (
      <El id="health" form={form} idle={idle} tone={tone}>
        <div className="gk-units" role="img" aria-label={label}>
          {heartFills(hp, maxHp).map((f, i) => <i key={i} className="gk-unit" style={{ ["--gk-f" as string]: String(f) }} />)}
        </div>
      </El>
    );
  }
  if (form === "cells") {
    const lit = frac * CELLS;
    return (
      <El id="health" form="cells" idle={idle} tone={tone}>
        <span className="gk-k">Health</span>
        <div className="gk-cells" role="img" aria-label={label}>
          {Array.from({ length: CELLS }, (_, i) => <i key={i} className={`gk-cell${i < Math.ceil(lit - 1e-6) ? " is-on" : ""}`} />)}
        </div>
        <span className="gk-num gk-hp-num">{String(Math.ceil(hp)).padStart(3, "0")}</span>
      </El>
    );
  }
  const barForm = form === "hearts" || form === "pips" ? "bar" : form;
  return (
    <El id="health" form={barForm} idle={idle} tone={tone}>
      <div className="gk-track" role="img" aria-label={label}>
        <i className="gk-trail" style={{ width: `${frac * 100}%` }} />
        <i className="gk-fill" style={{ width: `${frac * 100}%` }} />
      </div>
      <span className="gk-num gk-hp-num">{Math.ceil(hp)}</span>
    </El>
  );
}

function distanceTo(state: ReturnType<typeof useHud>["state"]): string {
  const t = state.guide?.target;
  const me = state.entities.find((e) => e.id === state.player.entity);
  if (!t || !me || t.area !== state.areaId) return "";
  const live = t.entity !== undefined ? state.entities.find((e) => e.id === t.entity) : undefined;
  const d = Math.hypot((live?.x ?? t.x) - me.x, (live?.y ?? t.y) - me.y);
  return d > 2 ? formatDistance(d) : "";
}

function Meter({ n, of, text }: { n: number; of: number; text: string }): ReactElement {
  return (
    <div className="gk-obj-prog" aria-label={text}>
      <div className="gk-track"><i className="gk-fill" style={{ width: `${pct(n, of)}%` }} /></div>
      <span className="gk-num">{text}</span>
    </div>
  );
}

function Words({ t, line, dist }: { t: TrackerText | null; line: string; dist: string | null }): ReactElement {
  return (
    <>
      {line ? <div className="gk-obj-line" key={line}><span>{line}</span>{dist ? <b className="gk-num gk-obj-dist">{dist}</b> : null}</div> : null}
      {t?.next ? <div className="gk-obj-why gk-obj-next"><span className="gk-k">Next</span> {t.next}</div> : null}
      {t?.why ? <div className="gk-obj-why">{t.why}</div> : null}
    </>
  );
}

function OpenObjective({ form, change }: { form: string; change: boolean }): ReactElement {
  const { spec, state, kit } = useHud();
  const scr = useScreen();
  const t = scr.tracker;
  const q = t?.quest ? state.quests.find((x) => x.id === t.quest) ?? null : null;
  const dist = distanceTo(state);
  const line = t?.line || (scr.density === "full" ? "Find a job. The map shows where missions start." : "Find a job");
  const idle = useIdle(`${q?.id ?? ""}|${line}|${q?.progress ?? 0}`, change && scr.stall === 0 && !(q?.timeLeft !== undefined && q.timeLeft >= 0), 7000);
  const motif = kit?.design?.motif;
  if (motif) {
    const count = q && !raceText(spec, q) && q.goal > 1 ? { n: Math.min(q.progress, q.goal), of: q.goal, text: `${Math.min(q.progress, q.goal)}/${q.goal}` } : null;
    const parts: ObjectiveParts = {
      kind: q ? KIND_LABEL[q.kind ?? "story"] : "Next", title: q ? t?.title ?? "" : "", step: q ? stepText(spec, q) : "", line, next: t?.next ?? "", why: t?.why ?? "", dist,
      timer: q ? timerText(q) ?? "" : "", timerLow: !!q && q.timeLeft !== undefined && q.timeLeft >= 0 && q.timeLeft < TIMER_LOW,
      count, fails: t?.fails ?? [], sides: [], more: <StepExtras then={!t?.detour} count={!!q && !raceText(spec, q) && q.goal <= 1} />,
    };
    return <El id="objective" form={motif} idle={idle} tone={q ? `kind-${q.kind ?? "story"}` : undefined} pulse={scr.pulse}><MadeObjective motif={motif} parts={parts} /></El>;
  }
  if (!t || !q) {
    return (
      <El id="objective" form={form} idle={idle} pulse={scr.pulse}>
        <div className="gk-obj-head"><span className="gk-k gk-obj-kind">Next</span></div>
        <Words t={t} line={line} dist={dist} />
        <div className="gk-obj-more"><StepExtras /></div>
      </El>
    );
  }
  const kind = q.kind ?? "story";
  const timer = timerText(q);
  const low = q.timeLeft !== undefined && q.timeLeft >= 0 && q.timeLeft < TIMER_LOW;
  const race = raceText(spec, q);
  const steps = stepText(spec, q);
  return (
    <El id="objective" form={form} idle={idle} tone={`kind-${kind}`} pulse={scr.pulse}>
      <div className="gk-obj-head" role="region" aria-label={`${KIND_LABEL[kind]}: ${q.title}`}>
        {t.title ? <span className="gk-k gk-obj-kind">{KIND_LABEL[kind]}</span> : null}
        {t.title && steps ? <span className="gk-k gk-obj-step">{steps}</span> : null}
        {t.title ? <span className="gk-obj-title gx-display">{t.title}</span> : null}
        {timer ? <span className={`gk-num gk-obj-timer${low ? " is-low" : ""}`} role="timer" aria-label={timer}>{timer}</span> : null}
      </div>
      <Words t={t} line={line} dist={dist} />
      {race ? <Meter n={q.progress} of={Math.max(1, q.goal)} text={race} /> : q.goal > 1 ? <Meter n={Math.min(q.progress, q.goal)} of={q.goal} text={`${Math.min(q.progress, q.goal)}/${q.goal}`} /> : null}
      {t.fails.length ? <ul className="gk-obj-fails" aria-label="Mission rules">{t.fails.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      <div className="gk-obj-more"><StepExtras then={!t.detour} count={!race && q.goal <= 1} /></div>
    </El>
  );
}

function FlatObjective({ form, change }: { form: string; change: boolean }): ReactElement | null {
  const { state, kit } = useHud();
  const scr = useScreen();
  const t = scr.tracker;
  const dist = distanceTo(state);
  const idle = useIdle(`${t?.quest ?? ""}|${t?.line ?? ""}|${t?.progress?.n ?? 0}|${scr.side.length}`, change && scr.stall === 0, 7000);
  if (!t && !scr.side.length) return null;
  const motif = kit?.design?.motif;
  if (motif) {
    const parts: ObjectiveParts = {
      kind: t?.title ? "Goal" : "Next", title: t?.title ?? "", step: "", line: t?.line ?? "", next: t?.next ?? "", why: t?.why ?? "", dist, timer: "", timerLow: false,
      count: t?.progress ? { n: t.progress.n, of: t.progress.of, text: `${t.progress.n}/${t.progress.of}` } : null, fails: t?.fails ?? [],
      sides: scr.side.map((x) => ({ key: x.quest, line: x.line, count: x.progress ? `${x.progress.n}/${x.progress.of}` : "" })), more: null,
    };
    return <El id="objective" form={motif} idle={idle} pulse={scr.pulse}><MadeObjective motif={motif} parts={parts} /></El>;
  }
  return (
    <El id="objective" form={form} idle={idle} pulse={scr.pulse}>
      <div className="gk-obj-head" role="region" aria-label="Objectives">
        {t?.title ? <span className="gk-k gk-obj-kind">Goal</span> : t && !t.quest ? <span className="gk-k gk-obj-kind">Next</span> : null}
        {t?.title ? <span className="gk-obj-title gx-display">{t.title}</span> : null}
      </div>
      <Words t={t} line={t?.line ?? ""} dist={dist} />
      {t?.progress ? <Meter n={t.progress.n} of={t.progress.of} text={`${t.progress.n}/${t.progress.of}`} /> : null}
      {scr.side.length ? (
        <ul className="gk-obj-sides">
          {scr.side.map((x) => <li key={x.quest}><span>{x.line}</span>{x.progress ? <b className="gk-num">{x.progress.n}/{x.progress.of}</b> : null}</li>)}
        </ul>
      ) : null}
    </El>
  );
}

export function KitObjective(p: { form: string; change: boolean }): ReactElement | null {
  const { state } = useHud();
  return state.open ? <OpenObjective {...p} /> : <FlatObjective {...p} />;
}

export function KitMap({ form }: { form: string }): ReactElement | null {
  const { state, spec, world } = useHud();
  const pulse = useDirector().pulsing;
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const o = state.open;
  if (!o) return null;
  const inside = mapView(world, state)?.inside ?? "";
  const district = spec.regions.find((r) => r.id === o.region)?.name ?? "";
  const place = district || inside ? placeLabel(inside, district) : null;
  return (
    <El id="map" form={form} pulse={pulse}>
      <div className="gk-mini" role="img" aria-label={`Minimap${district ? `, ${district}` : ""}${route ? `. Route to ${route.label}, ${formatDistance(route.dist)}` : ""}`}>
        {world ? <Minimap onRoute={setRoute} shape={form === "round" ? "round" : "square"} /> : null}
      </div>
      {place ? <div className="gk-place">{place.text}</div> : null}
      {route ? <div className={`gk-route${route.own ? " is-own" : ""}`}><span>{route.label}</span><b className="gk-num">{formatDistance(route.dist)}</b></div> : null}
    </El>
  );
}

const DEG = 180 / Math.PI;
const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const SPAN = 150;

export function KitCompass({ form }: { form: string }): ReactElement | null {
  const { state, spec, store, camera } = useHud();
  const pulse = useDirector().pulsing;
  const track = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLElement>(null);
  const read = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = track.current;
      if (!el) return;
      const heading = (((camera?.().yaw ?? 0) * DEG) % 360 + 360) % 360;
      const pos = heading < 180 ? heading + 360 : heading;
      el.style.transform = `translateX(${(-(pos / 720) * 100).toFixed(3)}%)`;
      const text = String(Math.round(heading) % 360).padStart(3, "0");
      if (read.current && text !== last) {
        last = text;
        read.current.textContent = text;
      }
      const m = mark.current;
      if (!m) return;
      const s = store.getState();
      const t = s.guide?.target;
      const me = s.entities.find((e) => e.id === s.player.entity);
      if (!t || !me || t.area !== s.areaId) {
        m.style.opacity = "0";
        return;
      }
      const bearing = Math.atan2(t.x - me.x, -(t.y - me.y)) * DEG;
      const off = ((bearing - heading + 540) % 360) - 180;
      const clamped = Math.max(-SPAN / 2, Math.min(SPAN / 2, off));
      m.style.opacity = "1";
      m.style.left = `${(50 + (clamped / SPAN) * 100).toFixed(2)}%`;
      m.dataset.edge = Math.abs(off) > SPAN / 2 ? (off < 0 ? "left" : "right") : "";
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [camera, store]);
  const o = state.open;
  if (!o) return null;
  const district = spec.regions.find((r) => r.id === o.region)?.name ?? "";
  const ticks: ReactElement[] = [];
  for (let k = 0; k < 2; k++) {
    for (let d = 0; d < 360; d += 15) {
      const major = d % 45 === 0;
      ticks.push(
        <i key={`${k}:${d}`} className={`gk-tick${major ? " is-major" : ""}${d === 0 ? " is-north" : ""}`} style={{ left: `${((k * 360 + d) / 720) * 100}%` }}>
          {major ? <b>{POINTS[d / 45]}</b> : form === "ruler" && d % 30 === 0 ? <small>{d}</small> : null}
        </i>,
      );
    }
  }
  return (
    <El id="compass" form={form} pulse={pulse}>
      <div className="gk-compass" role="img" aria-label={`Compass${district ? `, ${district}` : ""}`}>
        <div className="gk-compass-window">
          <div className="gk-compass-track" ref={track} style={{ width: `${(720 / SPAN) * 100}%`, marginLeft: "50%" }}>{ticks}</div>
        </div>
        <i className="gk-compass-mark" ref={mark} aria-hidden />
        <i className="gk-compass-needle" aria-hidden />
      </div>
      <div className="gk-compass-foot">
        <span className="gk-num gk-compass-read" ref={read}>000</span>
        {district ? <span className="gk-place">{district}</span> : null}
      </div>
    </El>
  );
}

export function KitWanted({ form }: { form: string }): ReactElement | null {
  const { state, spec } = useHud();
  const w = state.open?.wanted;
  if (!w || w.max <= 0 || w.level <= 0) return null;
  const advice = wantedAdvice(w, lawName(spec));
  return (
    <El id="wanted" form={form} tone={w.searching ? "searching" : "chased"}>
      {form === "edge" ? <i className="gk-edge" aria-hidden /> : null}
      <div className="gk-wanted-row" role="status" aria-label={`Wanted level ${w.level} of ${w.max}. ${advice}`}>
        <span className="gk-k">Wanted</span>
        <span className="gk-marks">{Array.from({ length: w.max }, (_, i) => <i key={i} className={`gk-mark${i < w.level ? " is-on" : ""}`} />)}</span>
      </div>
      <div className="gk-track gk-escape" aria-hidden><i className="gk-fill" style={{ width: `${pct(w.escape, 1)}%` }} /></div>
      <div className="gk-wanted-tip">{advice}</div>
    </El>
  );
}

export function KitClock(): ReactElement | null {
  const { state, spec } = useHud();
  const c = state.open?.clock;
  if (!c) return null;
  const warn = nightWarning(spec, c);
  return (
    <El id="clock" tone={warn !== null ? "warn" : c.phase}>
      <span className="gk-clock-row" role="timer" aria-label={`${clockText(c.hour)}, day ${c.day}, ${PHASE_LABEL[c.phase]}${warn !== null ? `. Night in ${Math.ceil(warn)} seconds` : ""}`}>
        <OwIcon name={c.phase === "night" ? "moon" : c.phase === "dusk" ? "dusk" : "sun"} />
        <span className="gk-num">{clockText(c.hour)}</span>
        <span className="gk-k">Day {c.day}</span>
      </span>
      {warn !== null ? <b className="gk-clock-warn">Night in {formatTime(warn)}</b> : null}
    </El>
  );
}

export function KitMoney({ form, change }: { form: string; change: boolean }): ReactElement | null {
  const { state, spec, notices } = useHud();
  const o = state.open;
  const cur = spec.progression.currency;
  const fx = lastMoney(notices);
  const live = !!fx && performance.now() - fx.at < 1800;
  const idle = useIdle(o?.money ?? 0, change);
  if (!o || !cur) return null;
  return (
    <El id="money" form={form} idle={idle && !live}>
      <span className="gk-money-row" aria-label={`${moneyText(spec, o.money) || o.money}`}>
        <span className="gk-ico"><ItemIcon item={cur} /></span>
        <span className="gk-num gk-money-n" key={form === "pop" && live ? fx!.at : "still"}>{o.money.toLocaleString("en-US")}</span>
      </span>
      {live ? <b key={fx!.at} className={`gk-num gk-rise${fx!.n < 0 ? " is-down" : ""}`}>{fx!.n > 0 ? "+" : ""}{fx!.n.toLocaleString("en-US")}</b> : null}
    </El>
  );
}

export function KitWeapon({ form, change }: { form: string; change: boolean }): ReactElement | null {
  const { state, spec } = useHud();
  const act = useMenuActions();
  const a = state.open?.arsenal;
  const id = a ? a.weapons[a.current] ?? a.weapons[0] : undefined;
  const line = a && id ? ammoLine(spec, a, state.player.inventory, id) : null;
  const key = `${id}|${line?.kind === "rounds" ? `${line.mag}/${line.reserve}` : line?.kind === "left" ? line.n : ""}|${a && a.reload < 1 ? "r" : ""}|${state.feel && state.feel.draw < 1 ? "s" : ""}`;
  const idle = useIdle(key, change);
  if (!a || !id) return null;
  const w = spec.weapons.find((x) => x.id === id);
  const reloading = a.reload < 1;
  const cue = feelCue(spec, state);
  const swapping = !!cue && !cue.ready;
  const busy = swapping ? cue.swap : reloading ? a.reload : 1;
  const empty = line?.kind === "rounds" ? line.mag === 0 && line.reserve === 0 : line?.kind === "left" ? line.n === 0 : false;
  const said = ammoWords(line);
  const lowMag = line?.kind === "rounds" && line.magMax > 0 && line.mag / line.magMax <= 0.25;
  return (
    <El id="weapon" form={form} idle={idle && !lowMag} tone={swapping ? "swap" : empty ? "empty" : reloading ? "reload" : lowMag ? "low" : undefined}>
      <button type="button" className="gk-weapon-btn" {...uiAttr} onClick={() => act("wheel")} aria-label={`${w?.name ?? id}${said ? `, ${said}` : ""}. Open the weapon wheel.`}
        style={{ ["--gk-busy" as string]: String(busy), ["--gk-busy-step" as string]: String(Math.floor(busy * 4) / 4) }}>
        <span className="gk-ico gk-weapon-ico"><WeaponIcon id={id} /></span>
        <span className="gk-weapon-name">{w?.name ?? id}</span>
        {line?.kind === "rounds" ? (
          <span className="gk-ammo">
            {reloading ? <em className="gk-k">Reloading</em> : null}
            <b className="gk-num gk-mag">{line.mag}</b>
            <span className="gk-num gk-reserve"><i>/</i>{line.reserve}</span>
            {line.magMax <= TICK_LIMIT ? (
              <span className="gk-rounds" aria-hidden>{Array.from({ length: line.magMax }, (_, i) => <i key={i} className={i < line.mag ? "is-on" : ""} />)}</span>
            ) : null}
          </span>
        ) : line?.kind === "left" ? <span className="gk-ammo"><span className="gk-num gk-reserve">{line.text}</span></span> : null}
        {a.weapons.length > 1 ? <span className="gk-weapon-key"><OpenKey action="wheel" /></span> : null}
      </button>
    </El>
  );
}

export function KitVehicle({ form }: { form: string }): ReactElement | null {
  const { state } = useHud();
  const v = state.open?.vehicle;
  if (!v) return null;
  const hp = v.maxHp > 0 ? Math.max(0, Math.min(1, v.hp / v.maxHp)) : 0;
  const sp = speedFill(v.speed, v.maxSpeed);
  return (
    <El id="vehicle" form={form} tone={hp < 0.25 ? "low" : undefined} style={{ ["--gk-sp" as string]: sp.toFixed(3), ["--gk-cond" as string]: hp.toFixed(3) }}>
      <div className="gk-speed" role="img" aria-label={`${v.name}, ${Math.round(hp * 100)} percent condition`}>
        <i className="gk-speed-arc" aria-hidden />
        <b className="gk-num gk-speed-n">{String(Math.round(Math.abs(v.speed) * 3.6))}</b>
        <span className="gk-k">km/h</span>
      </div>
      <div className="gk-vehicle-info">
        <span className="gk-vehicle-name">{v.name}</span>
        <div className="gk-track gk-cond" aria-hidden><i className="gk-fill" style={{ width: `${hp * 100}%` }} /></div>
      </div>
    </El>
  );
}

export function KitButtons({ onPause }: { onPause(): void }): ReactElement {
  const { openHelp } = useHud();
  return (
    <El id="buttons">
      <button type="button" className="gk-ibtn gx-pausebtn" {...uiAttr} aria-label="Pause" onClick={onPause}><Icon name="pause" /></button>
      <button type="button" className="gk-ibtn gx-helpbtn" {...uiAttr} aria-label="Help" title="Help" onClick={openHelp}><Icon name="help" /></button>
    </El>
  );
}

const TOP_ICON: Record<string, Parameters<typeof OwIcon>[0]["name"]> = { map: "map", craft: "hammer", build: "block", view: "center" };

export function KitMenu({ onPause }: { onPause(): void }): ReactElement {
  const { spec, state, game, openHelp } = useHud();
  const act = useMenuActions();
  const top = state.open && game ? touchLayout(state, spec).top : [];
  const wheel = !!spec.open?.arsenal && (state.open?.arsenal?.weapons.length ?? 0) > 1;
  return (
    <El id="menu">
      {top.map((c) => (
        <button key={c.id} type="button" className="gk-ibtn gx-ow-mbtn" {...uiAttr} aria-label={c.label} onClick={() => c.intent && game?.touch.intent(c.intent)}>
          <OwIcon name={c.id === "craft" && c.label === "Bag" ? "bag" : TOP_ICON[c.id] ?? "plus"} />
        </button>
      ))}
      {wheel ? <button type="button" className="gk-ibtn gx-ow-mbtn" {...uiAttr} aria-label="Weapons" onClick={() => act("wheel")}><OwIcon name="wheel" /></button> : null}
      <button type="button" className="gk-ibtn gx-helpbtn" {...uiAttr} aria-label="Help" onClick={openHelp}><Icon name="help" /></button>
      <button type="button" className="gk-ibtn gx-pausebtn" {...uiAttr} aria-label="Pause" onClick={onPause}><Icon name="pause" /></button>
    </El>
  );
}
