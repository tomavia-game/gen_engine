"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

/** Element fullscreen where the browser supports it (iPhone Safari does not), plus a landscape lock on phones. */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const d = document as FsDoc;
    setSupported(Boolean(document.fullscreenEnabled || (document.documentElement as FsEl).webkitRequestFullscreen));
    const onChange = () => setActive(Boolean(d.fullscreenElement || d.webkitFullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, []);

  const toggle = useCallback(async () => {
    const d = document as FsDoc;
    const el = ref.current as FsEl | null;
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) {
        await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.());
        return;
      }
      if (!el) return;
      await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen?.());
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      if (matchMedia("(pointer: coarse)").matches) await orientation.lock?.("landscape").catch(() => {});
    } catch {
      // Refused (no user gesture, iframe policy): stay windowed.
    }
  }, [ref]);

  return { supported, active, toggle };
}

/** True after `ms` without pointer, touch or key activity, so the overlay can step back. */
export function useIdle(ms: number): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), ms);
    };
    const events = ["pointermove", "pointerdown", "keydown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    wake();
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return idle;
}

const HINT_KEY = "gen.rotateHint.dismissed";

/** Suggest landscape on touch phones held upright; remembers a dismissal. */
export function usePortraitHint() {
  const [portrait, setPortrait] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(HINT_KEY) === "1");
    } catch {
      setDismissed(false);
    }
    const mq = matchMedia("(orientation: portrait) and (pointer: coarse) and (max-width: 820px)");
    const on = () => setPortrait(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      sessionStorage.setItem(HINT_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);
  return { show: portrait && !dismissed, dismiss };
}

/** While playing: no page scroll, bounce, pull-to-refresh or double-tap zoom. */
export function usePlayLock() {
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("play-lock");
    const stopGesture = (e: Event) => e.preventDefault();
    // iOS Safari ignores user-scalable=no for pinch; gesture events are its zoom path.
    document.addEventListener("gesturestart", stopGesture);
    return () => {
      html.classList.remove("play-lock");
      document.removeEventListener("gesturestart", stopGesture);
    };
  }, []);
}
