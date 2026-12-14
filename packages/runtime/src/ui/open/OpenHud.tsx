/**
 * The open-world layer of the in-play HUD, mounted by PlayHud when `state.open`
 * exists: the minimap cluster (wanted level, minimap, clock, money, menu buttons),
 * the mission panel in place of the tracker, the weapon and vehicle gauges and the
 * build bar. Everything it says comes from the sim's words; it adds only layout.
 */
import { useEffect, useInsertionEffect, useState, type ReactElement } from "react";
import type { QuestView } from "@gen/spec";
import { useHud } from "../context";
import { Icon } from "../icons";
import { TokenText } from "../TokenText";
import { formatTime } from "../labels";
import { nextStep, questLine } from "../objectives";
import { formatDistance } from "../waypoint";
import { UI_ATTR } from "../../input/dom";
import { Minimap, type RouteInfo } from "./Minimap";
import { OwIcon, OwItemIcon } from "./icons";
import { mapView } from "./geo";
import { OpenKey, openKeyWord, useWheelHold, type OpenAction } from "./keys";
import { KIND_LABEL, TIMER_LOW, activeMission, lawName, moneyText, raceText, stepText, timerText } from "./missions";
import { PHASE_LABEL, clockText, lastMoney, nightWarning, placeLabel, speedFill, wantedAdvice } from "./status";
import { injectOpenStyles } from "./styles";
import { ItemIcon } from "../play/Status";
import { WeaponIcon, useMenuActions } from "./common";
import { ammoLine, ammoWords } from "./ammo";
import { touchLayout } from "../../input/touch";
import { FleshHud } from "./flesh";
import { StepExtras } from "./flesh/ClarityHud";

const uiAttr = { [UI_ATTR]: "" };

/* ----------------------------------------------------------------- cluster */

function Wanted(): ReactElement | null {
  const { state, spec } = useHud();
  const w = state.open?.wanted;
  // Nothing to say while nobody is after the player: the stars appear with the first one.
  if (!w || w.max <= 0 || w.level <= 0) return null;
  const law = lawName(spec);
  const advice = wantedAdvice(w, law);
  return (
    <div className={`gx-ow-wanted${w.level > 0 ? " is-on" : ""}${w.searching ? " is-searching" : ""}`} role="status"
      aria-label={w.level > 0 ? `Wanted level ${w.level} of ${w.max}. ${advice}` : "Not wanted"}>
      <div className="gx-ow-stars">
        {Array.from({ length: w.max }, (_, i) => (
          <span key={i} className={`gx-ow-star${i < w.level ? " is-lit" : ""}`}><OwIcon name="starOn" filled={i < w.level} /></span>
        ))}
      </div>
      {w.level > 0 ? (
        <>
          <div className="gx-ow-escape" aria-hidden><i style={{ width: `${Math.round(Math.max(0, Math.min(1, w.escape)) * 100)}%` }} /></div>
          <div className="gx-ow-wanted-tip">{advice}</div>
        </>
      ) : null}
    </div>
  );
}

function ClockChip(): ReactElement | null {
  const { state, spec } = useHud();
  const c = state.open?.clock;
  if (!c) return null;
  const warn = nightWarning(spec, c);
  const icon = c.phase === "night" ? "moon" : c.phase === "dusk" ? "dusk" : "sun";
  return (
    <div className={`gx-chip gx-ow-clock${warn !== null ? " is-warn" : ""}`} role="timer"
      aria-label={`${clockText(c.hour)}, day ${c.day}, ${PHASE_LABEL[c.phase]}${warn !== null ? `. Night in ${Math.ceil(warn)} seconds` : ""}`}>
      <OwIcon name={icon} />
      <span className="gx-ow-time">{clockText(c.hour)}</span>
      <small>Day {c.day}</small>
      {warn !== null ? <b className="gx-ow-nightin">Night in {formatTime(warn)}</b> : null}
    </div>
  );
}

function MoneyChip(): ReactElement | null {
  const { state, spec, notices } = useHud();
  const o = state.open;
  const cur = spec.progression.currency;
  const fx = lastMoney(notices);
  const [, force] = useState(0);
  const live = fx && performance.now() - fx.at < 1800;
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => force((n) => n + 1), 1850 - (performance.now() - fx!.at));
    return () => clearTimeout(t);
  }, [live, fx]);
  if (!o || !cur) return null;
  return (
    <div className="gx-chip gx-ow-money" aria-label={`${moneyText(spec, o.money) || o.money}`}>
      <ItemIcon item={cur} />
      <span>{o.money.toLocaleString("en-US")}</span>
      {live ? <b key={fx!.at} className={`gx-ow-rise${fx!.n < 0 ? " is-down" : ""}`}>{fx!.n > 0 ? "+" : ""}{fx!.n.toLocaleString("en-US")}</b> : null}
    </div>
  );
}

const TOP_ICON: Record<string, Parameters<typeof OwIcon>[0]["name"]> = { map: "map", craft: "hammer", build: "block", view: "center" };

function MenuButtons(): ReactElement {
  const { spec, kind, state, game } = useHud();
  const act = useMenuActions();
  // On touch the input layer's layout decides the top-row buttons and what they do.
  if (kind === "touch" && game) {
    const top = touchLayout(state, spec).top;
    return (
      <div className="gx-ow-mbtns">
        {top.map((c) => (
          <button key={c.id} type="button" className="gx-btn gx-ow-mbtn" {...uiAttr} aria-label={c.label}
            onClick={() => c.intent && game.touch.intent(c.intent)}>
            <OwIcon name={c.id === "craft" && c.label === "Bag" ? "bag" : TOP_ICON[c.id] ?? "plus"} />
            <span className="gx-ow-mbtn-t">{c.label}</span>
          </button>
        ))}
        {spec.open?.arsenal && state.open?.arsenal && state.open.arsenal.weapons.length > 1 ? (
          <button type="button" className="gx-btn gx-ow-mbtn" {...uiAttr} aria-label="Weapons" onClick={() => act("wheel")}>
            <OwIcon name="wheel" /><span className="gx-ow-mbtn-t">Weapons</span>
          </button>
        ) : null}
      </div>
    );
  }
  const hasBag = !!spec.recipes?.length;
  const btn = (a: OpenAction, icon: Parameters<typeof OwIcon>[0]["name"], label: string) => (
    <button type="button" className="gx-btn gx-ow-mbtn" {...uiAttr} aria-label={label} title={label} onClick={() => act(a)}>
      <OwIcon name={icon} />
      <span className="gx-ow-mbtn-t">{label}</span>
      {kind === "touch" ? null : <OpenKey action={a} />}
    </button>
  );
  return (
    <div className="gx-ow-mbtns">
      {btn("map", "map", "Map")}
      {btn("bag", hasBag ? "hammer" : "bag", hasBag ? "Crafting" : "Items")}
      {spec.open?.arsenal && kind === "touch" ? btn("wheel", "wheel", "Weapons") : null}
      {spec.blocks?.some((b) => b.item) ? btn("build", "block", "Build") : null}
    </div>
  );
}

function Cluster(): ReactElement {
  const { state, spec, world, kind } = useHud();
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const o = state.open!;
  const inside = mapView(world, state)?.inside ?? "";
  const district = spec.regions.find((r) => r.id === o.region)?.name ?? "";
  return (
    <div className="gx-ow-cluster" data-gx-avoid="">
      <Wanted />
      <div className="gx-ow-mini" role="img" aria-label={`Minimap${district ? `, ${district}` : ""}${route ? `. Route to ${route.label}, ${formatDistance(route.dist)}` : ""}`}>
        {world ? <Minimap onRoute={setRoute} /> : null}
        {district || inside ? (() => {
          const place = placeLabel(inside, district);
          return <div className={`gx-ow-place${place.long ? " is-long" : ""}`}>{place.text}</div>;
        })() : null}
      </div>
      {route ? (
        <div className={`gx-ow-route${route.own ? " is-own" : ""}`}>
          <OwIcon name="pin" />
          <span className="gx-ow-route-l">{route.label}</span>
          <b>{formatDistance(route.dist)}</b>
        </div>
      ) : null}
      <div className="gx-ow-chips">
        <ClockChip />
        <MoneyChip />
      </div>
      <MenuButtons />
      {/* #140: on touch the way-out line sits here, under the minimap it points at. */}
      {kind === "touch" ? <WayOut /> : null}
    </div>
  );
}

/* ------------------------------------------------------------ mission panel */

function MissionCard({ q }: { q: QuestView }): ReactElement {
  const { spec, state } = useHud();
  const step = nextStep(state, q);
  const timer = timerText(q);
  const low = q.timeLeft !== undefined && q.timeLeft >= 0 && q.timeLeft < TIMER_LOW;
  const race = raceText(spec, q);
  const steps = stepText(spec, q);
  const kind = q.kind ?? "story";
  const showBar = !race && q.goal > 1;
  return (
    <div className={`gx-chip gx-quest is-main gx-ow-mission kind-${kind}`} role="region" aria-label={`${KIND_LABEL[kind]}: ${q.title}`}>
      <div className="gx-ow-mhead">
        <span className="gx-ow-kind">{KIND_LABEL[kind]}</span>
        {steps ? <span className="gx-ow-step">{steps}</span> : null}
      </div>
      <div className="gx-ow-mtitle gx-display">{q.title}</div>
      <div className="gx-quest-text gx-ow-instr">{questLine(q)}</div>
      {!step?.detour ? <StepExtras guide={state.guide} count={!race && !showBar} /> : null}
      {race ? (
        <div className="gx-quest-prog" aria-label={race}>
          <div className="gx-bar"><div className="gx-bar-fill" style={{ width: `${Math.min(100, (q.progress / Math.max(1, q.goal)) * 100)}%` }} /></div>
          <span>{race}</span>
        </div>
      ) : null}
      {showBar ? (
        <div className="gx-quest-prog" aria-label={`${Math.min(q.progress, q.goal)} of ${q.goal}`}>
          <div className="gx-bar"><div className="gx-bar-fill" style={{ width: `${Math.min(100, (q.progress / q.goal) * 100)}%` }} /></div>
          <span>{Math.min(q.progress, q.goal)}/{q.goal}</span>
        </div>
      ) : null}
      {timer ? (
        <div className={`gx-ow-timer${low ? " is-low" : ""}`} role="timer" aria-label={timer}>
          <OwIcon name="timer" />{timer}
        </div>
      ) : null}
      {q.fails?.length ? (
        <ul className="gx-ow-fails" aria-label="The mission fails if you break these">
          {q.fails.map((f) => <li key={f}><OwIcon name="warn" />{f}</li>)}
        </ul>
      ) : null}
      {step?.detour ? (
        <div className="gx-next">
          <span className="gx-next-k"><Icon name="crit" />Next</span>
          <span className="gx-next-text">{step.instruction}</span>
          {step.reason ? <span className="gx-next-why">{step.reason}</span> : null}
          <StepExtras guide={state.guide ? { ...state.guide, after: [] } : null} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Inside a building with the next target outside: say so and where the door is, whatever the
 * guide's words, so the player is never left reading a street address in a back room.
 */
function WayOut(): ReactElement | null {
  const { state, world } = useHud();
  const inside = mapView(world, state)?.inside ?? "";
  const t = state.guide?.target;
  if (!inside || (t && t.area === state.areaId)) return null;
  return <div className="gx-chip gx-ow-wayout"><OwIcon name="pin" /><span>You are inside {inside}. The way out is the gold door on the minimap.</span></div>;
}

/** One active mission, or the next thing to do when none is active. */
function MissionPanel(): ReactElement | null {
  const { state, kind, view } = useHud();
  const q = activeMission(state) ?? state.quests.find((x) => x.state === "active" && x.main) ?? null;
  // On touch the way-out line is under the minimap (Cluster).
  const wayOut = kind === "touch" ? null : <WayOut />;
  if (q) return <div className="gx-ow-panel" data-gx-avoid=""><MissionCard q={q} />{wayOut}</div>;
  const step = nextStep(state);
  const hasMarkers = state.open?.markers.some((m) => m.icon === "story" || m.icon === "finale" || m.icon === "side" || m.icon === "activity");
  return (
    <div className="gx-ow-panel" data-gx-avoid="">
      <div className="gx-chip gx-quest is-main gx-ow-mission">
        <div className="gx-quest-title"><Icon name="flag" /><span>Next</span></div>
        <div className="gx-quest-text gx-ow-instr">{step?.instruction || "Find a job: mission markers are on the map."}</div>
        {step?.reason ? <div className="gx-next-why">{step.reason}</div> : null}
        <StepExtras guide={state.guide} />
        {hasMarkers ? (
          <div className="gx-ow-tipline">Coloured markers on the map are jobs. To see them all, {openKeyWord("map", kind, view)}.</div>
        ) : null}
      </div>
      {wayOut}
    </div>
  );
}

/* ------------------------------------------------------------- right side */

function Arsenal(): ReactElement | null {
  const { state, spec } = useHud();
  const a = state.open?.arsenal;
  const act = useMenuActions();
  if (!a || !a.weapons.length) return null;
  const id = a.weapons[a.current] ?? a.weapons[0]!;
  const w = spec.weapons.find((x) => x.id === id);
  const reloading = a.reload < 1;
  // #157: a gun shows rounds, a counted throwable how many are left, anything else nothing.
  const line = ammoLine(spec, a, state.player.inventory, id);
  const empty = line?.kind === "rounds" ? line.mag === 0 && line.reserve === 0 : line?.kind === "left" ? line.n === 0 : false;
  const said = ammoWords(line);
  return (
    <button type="button" className={`gx-chip gx-ow-gun${empty ? " is-empty" : ""}`} {...uiAttr} onClick={() => act("wheel")}
      aria-label={`${w?.name ?? id}${said ? `, ${said}` : ""}. Open the weapon wheel.`}>
      <span className="gx-ow-gun-ring" style={{ ["--p" as string]: String(reloading ? a.reload : 1) }}><WeaponIcon id={id} /></span>
      <span className="gx-ow-gun-body">
        <span className="gx-ow-gun-name">{w?.name ?? id}</span>
        {line?.kind === "rounds" ? (
          <span className="gx-ow-ammo">
            {reloading ? <em>Reloading</em> : <><b>{line.mag}</b><small>/{line.magMax}</small><i>{line.reserve}</i></>}
          </span>
        ) : line?.kind === "left" ? <span className="gx-ow-ammo"><small>{line.text}</small></span> : null}
      </span>
      {a.weapons.length > 1 ? <span className="gx-ow-gun-key"><OpenKey action="wheel" /></span> : null}
    </button>
  );
}

function VehicleGauge(): ReactElement | null {
  const { state } = useHud();
  const v = state.open?.vehicle;
  if (!v) return null;
  const hp = v.maxHp > 0 ? Math.max(0, Math.min(1, v.hp / v.maxHp)) : 0;
  const sp = speedFill(v.speed, v.maxSpeed);
  return (
    <div className={`gx-chip gx-ow-car${hp < 0.25 ? " is-low" : ""}`} role="img" aria-label={`${v.name}, ${Math.round(hp * 100)} percent condition`}>
      <div className="gx-ow-car-head"><OwIcon name="car" /><span>{v.name}</span>{v.owned ? <small>Yours</small> : null}</div>
      <div className="gx-ow-speed" aria-hidden>
        <svg viewBox="0 0 100 56">
          <path d="M8 50a42 42 0 0 1 84 0" className="gx-ow-arc-back" />
          <path d="M8 50a42 42 0 0 1 84 0" className="gx-ow-arc" style={{ strokeDasharray: `${(sp * 132).toFixed(1)} 200` }} />
        </svg>
        <b>{Math.round(Math.abs(v.speed) * 3.6)}</b><small>km/h</small>
      </div>
      <div className="gx-ow-carhp"><span>Condition</span><div className="gx-bar"><div className="gx-bar-fill" style={{ width: `${hp * 100}%` }} /></div></div>
    </div>
  );
}

/* --------------------------------------------------------------- build bar */

function BuildBar(): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const b = state.open?.build;
  if (!b) return null;
  const inv = state.player.inventory;
  const items = spec.items.filter((i) => i.kind === "block" && (inv[i.id] ?? 0) > 0);
  const name = spec.blocks?.find((x) => x.id === b.block)?.name ?? spec.items.find((i) => i.id === b.item)?.name ?? b.item;
  return (
    <div className="gx-ow-build" data-gx-avoid="" {...uiAttr}>
      <div className={`gx-chip gx-ow-build-status${b.ok ? " is-ok" : " is-bad"}`} role="status">
        {b.ok ? <><OwIcon name="block" />Place the {name}: <TokenText text="{attack}" /> places, <TokenText text="{secondary}" /> mines</>
          : <><OwIcon name="warn" />Can't place here: {b.why || "something is in the way"}</>}
      </div>
      <div className="gx-ow-hotbar">
        {items.map((it) => (
          <button key={it.id} type="button" className={`gx-ow-hot${it.id === b.item ? " is-on" : ""}`} aria-label={`${it.name}, ${inv[it.id]}`}
            onClick={() => { sound("ui_select"); send({ type: "build", item: it.id }); }}>
            <OwItemIcon item={it.id} />
            <span className="gx-ow-hot-n">{inv[it.id]}</span>
          </button>
        ))}
        <button type="button" className="gx-btn gx-ow-leave" onClick={() => { sound("ui_back"); send({ type: "build", item: "" }); }}>
          Done <OpenKey action="build" />
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- root */

/**
 * `quiet` (a dialogue or a mission card is over play) keeps only the mission panel,
 * so the objective stays readable while the minimap and gauges step back.
 */
export function OpenHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, kind } = useHud();
  const act = useMenuActions();
  useInsertionEffect(() => injectOpenStyles(), []);
  // Holding Next opens the weapon wheel; the input layer handles the other menu keys.
  useWheelHold(() => act("wheel"), !quiet && state.mode === "playing" && !!state.open?.arsenal && !state.open.build);
  if (!state.open) return null;
  return (
    <div className="gx-ow" data-kind={kind}>
      <MissionPanel />
      {!quiet ? (
        <>
          <Cluster />
          <div className="gx-ow-right" data-gx-avoid="">
            <VehicleGauge />
            <Arsenal />
          </div>
          <BuildBar />
        </>
      ) : null}
      <FleshHud quiet={quiet} />
    </div>
  );
}
