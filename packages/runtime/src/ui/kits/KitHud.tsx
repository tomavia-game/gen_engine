import { useEffect, useInsertionEffect, useLayoutEffect, useRef, type ReactElement } from "react";
import { useHud } from "../context";
import { Counters, XpBar } from "../play/Status";
import { AbilitySlots, BossBar, InteractPrompt, WaveAndTimer } from "../play/Widgets";
import { Banners, Bark, HintView, Toasts } from "../play/NoticeViews";
import { Waypoint } from "../play/Waypoint";
import { WaveMarkers } from "../play/WaveMarkers";
import { PowerMeter } from "../play/Power";
import { ShapeStrip } from "../shape/ShapeStrip";
import { BuildBar } from "../open/OpenHud";
import { injectOpenStyles } from "../open/styles";
import { useMenuActions } from "../open/common";
import { useWheelHold } from "../open/keys";
import { FleshHud } from "../open/flesh";
import { El, KitButtons, KitClock, KitCompass, KitHealth, KitMap, KitMenu, KitMoney, KitObjective, KitVehicle, KitWanted, KitWeapon } from "./elements";
import { Captions } from "./flow";
import { REGIONS, type ElementId, type Region } from "./types";

const QUIET: ReadonlySet<ElementId> = new Set(["health", "xp", "counters", "objective", "money", "power", "shape"]);

function Anchored({ region, children }: { region: "aim" | "hero"; children: ReactElement[] }): ReactElement {
  const { store, project, camera, state } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const flat = !state.open;
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = ref.current;
      if (!el) return;
      const mode = camera?.().mode;
      const centred = region === "aim" && !flat && !!mode && mode !== "overhead";
      const s = store.getState();
      const me = s.entities.find((e) => e.id === s.player.entity);
      const p = !centred && me && project ? project(me.x, me.y - (region === "hero" ? (me.h ?? 1) : 0)) : null;
      el.dataset.at = p ? "hero" : "centre";
      el.style.left = p ? `${p.x.toFixed(1)}px` : "50%";
      el.style.top = p ? `${p.y.toFixed(1)}px` : "50%";
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [store, project, camera, region, flat]);
  return <div className={`gk-r gk-${region}`} data-r={region} ref={ref}>{children}</div>;
}

export function KitHud({ quiet, onPause, captions }: { quiet?: boolean; onPause(): void; captions: string[] }): ReactElement | null {
  const { state, kind, spec, kit } = useHud();
  const act = useMenuActions();
  const open = !!state.open;
  useInsertionEffect(() => {
    if (open) injectOpenStyles();
  }, [open]);
  const transition = state.mode === "transition";
  const calm = !!quiet || transition;
  useWheelHold(() => act("wheel"), !calm && state.mode === "playing" && !!state.open?.arsenal && !state.open.build);
  if (!kit) return null;
  const { layout, forms, show } = kit;
  const change = (id: ElementId) => show[id] === "change";

  const view = (id: ElementId): ReactElement | null => {
    if (calm && !QUIET.has(id)) return null;
    switch (id) {
      case "health": return <KitHealth key={id} form={forms.health} change={change(id)} />;
      case "xp": return spec.progression.xp ? <El key={id} id={id}><XpBar /></El> : null;
      case "counters": return <El key={id} id={id}><Counters /></El>;
      case "objective": return <KitObjective key={id} form={forms.objective} change={change(id)} />;
      case "map": return <KitMap key={id} form={forms.map} />;
      case "compass": return <KitCompass key={id} form={forms.compass} />;
      case "wanted": return <KitWanted key={id} form={forms.wanted} />;
      case "clock": return <KitClock key={id} />;
      case "money": return <KitMoney key={id} form={forms.money} change={change(id)} />;
      case "weapon": return <KitWeapon key={id} form={forms.weapon} change={change(id)} />;
      case "vehicle": return <KitVehicle key={id} form={forms.vehicle} />;
      case "abilities": return kind !== "touch" ? <El key={id} id={id}><AbilitySlots /></El> : null;
      case "power": return state.power ? <El key={id} id={id} form={forms.power} tone={state.power.on ? "on" : undefined}><PowerMeter form={forms.power} label={kit.design?.words?.power} /></El> : null;
      case "shape": return state.shape ? <El key={id} id={id}><ShapeStrip /></El> : null;
      case "boss": return state.boss ? <El key={id} id={id}><BossBar /></El> : null;
      case "wave": return <El key={id} id={id}><WaveAndTimer /></El>;
      case "hint": return <El key={id} id={id}><HintView /></El>;
      case "toasts": return <El key={id} id={id}><Toasts /></El>;
      case "banner": return <El key={id} id={id}><Banners /></El>;
      case "prompt": return open || kind === "touch" ? null : <El key={id} id={id}><InteractPrompt /></El>;
      case "bark": return <El key={id} id={id}><Bark /></El>;
      case "buttons": return <KitButtons key={id} onPause={onPause} />;
      case "menu": return <KitMenu key={id} onPause={onPause} />;
    }
  };

  const region = (r: Region): ReactElement | null => {
    const kids = (layout[r] ?? []).map(view).filter((x): x is ReactElement => !!x);
    if (!kids.length) return null;
    if (r === "aim" || r === "hero") return <Anchored key={r} region={r}>{kids}</Anchored>;
    return <div key={r} className={`gk-r gk-${r}`} data-r={r}>{kids}</div>;
  };

  const hudRef = useRef<HTMLDivElement>(null);
  const fleshRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const flesh = fleshRef.current;
    const tc = hudRef.current?.querySelector<HTMLElement>(".gk-tc");
    const tl = hudRef.current?.querySelector<HTMLElement>(".gk-tl");
    const tr = hudRef.current?.querySelector<HTMLElement>(".gk-tr");
    if (!flesh || !tc || typeof ResizeObserver === "undefined") return;
    const end = (el: HTMLElement | null | undefined) => (el ? Math.round(el.offsetTop + el.offsetHeight) : 0);
    const set = () => {
      flesh.style.setProperty("--gk-tc-end", `${end(tc)}px`);
      flesh.style.setProperty("--gk-top-end", `${Math.max(end(tc), end(tl))}px`);
    };
    const ro = new ResizeObserver(set);
    ro.observe(tc);
    if (tl) ro.observe(tl);
    if (tr) ro.observe(tr);
    set();
    return () => ro.disconnect();
  }, [layout, open, calm]);

  return (
    <>
      {!calm ? <Waypoint /> : null}
      {!calm ? <WaveMarkers /> : null}
      <div ref={hudRef} className="gk-hud" data-density={kit.hud.density} data-open={open ? "" : undefined} data-quiet={calm ? "" : undefined} data-bar={layout.bottom?.length ? "bottom" : layout.top?.length ? "top" : undefined}>
        {REGIONS.map(region)}
        {!calm ? <Captions lines={captions} /> : null}
      </div>
      {open ? (
        <div ref={fleshRef} className="gx-ow gk-flesh" data-kind={kind}>
          {!calm ? <BuildBar /> : null}
          <FleshHud quiet={calm} toasts={false} />
        </div>
      ) : null}
    </>
  );
}
