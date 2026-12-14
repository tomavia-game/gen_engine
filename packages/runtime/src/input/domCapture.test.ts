/**
 * Capture through the browser glue (dom.ts), on a minimal fake DOM: a mouse press on the
 * game surface is a binding; a press on HUD UI (`[data-gx-ui]`) is never captured and
 * reaches the UI as a normal click; Escape cancels with null and pauses nothing.
 */
import { describe, expect, it } from "vitest";
import { createDomInput, UI_ATTR } from "./dom";

class FakeEl extends EventTarget {
  attrs = new Map<string, string>();
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  style = { setProperty() {}, getPropertyValue: () => "" } as unknown as CSSStyleDeclaration;
  tagName = "DIV";
  constructor(public ownerDocument: unknown = null) {
    super();
  }
  add(c: FakeEl): FakeEl {
    c.parent = this;
    this.children.push(c);
    return c;
  }
  hasAttribute(n: string) { return this.attrs.has(n); }
  setAttribute(n: string, v: string) { this.attrs.set(n, v); }
  removeAttribute(n: string) { this.attrs.delete(n); }
  contains(o: unknown): boolean {
    for (let e = o as FakeEl | null; e; e = e.parent) if (e === this) return true;
    return false;
  }
  closest(sel: string): FakeEl | null {
    const attr = /^\[([\w-]+)\]$/.exec(sel)?.[1] ?? (sel.includes(`[${UI_ATTR}]`) ? UI_ATTR : null);
    for (let e: FakeEl | null = this; e; e = e.parent) if (attr && e.attrs.has(attr)) return e;
    return null;
  }
  focus() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
}

function setup() {
  const win = Object.assign(new EventTarget(), {
    performance: { now: () => 10_000 },
    navigator: { getGamepads: () => [] },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    setTimeout: () => 0,
  });
  const doc = Object.assign(new EventTarget(), { defaultView: win, activeElement: null as unknown, body: {}, documentElement: {} });
  const target = new FakeEl(doc);
  const hud = target.add(new FakeEl(doc));
  hud.setAttribute(UI_ATTR, "");
  const button = hud.add(new FakeEl(doc));
  const input = createDomInput({ target: target as unknown as HTMLElement, view: "side", twinStick: false, initialKind: "keyboard" });
  /** Fire on the window with `target` set, as a press on `on` would reach window listeners. */
  const fire = (type: string, on: unknown, props: Record<string, unknown>) => {
    const e = new Event(type, { cancelable: true });
    Object.defineProperty(e, "target", { value: on });
    Object.assign(e, props);
    win.dispatchEvent(e);
    return e;
  };
  return { win, target, button, input, fire };
}

describe("capture in the browser glue", () => {
  it("a press on HUD UI reaches the UI; a press on the game surface is the binding", () => {
    const { win, target, button, input, fire } = setup();
    const got: (string | null)[] = [];
    let clicks = 0;
    win.addEventListener("click", () => clicks++);
    input.capture("keyboard", (i) => got.push(i));
    fire("pointerdown", button, { pointerType: "mouse", button: 0 });
    fire("click", button, { button: 0 });
    expect(got).toEqual([]);
    expect(clicks).toBe(1);
    fire("pointerdown", target, { pointerType: "mouse", button: 2 });
    fire("click", target, { button: 2 });
    expect(got).toEqual(["Mouse2"]);
    // The click the captured press makes is swallowed.
    expect(clicks).toBe(1);
    input.destroy();
  });

  it("Escape cancels with null, and neither the HUD nor the game sees it", () => {
    const { win, input, fire } = setup();
    let hudKeys = 0;
    win.addEventListener("keydown", () => hudKeys++, { capture: true });
    const got: (string | null)[] = [];
    input.capture("keyboard", (i) => got.push(i));
    fire("keydown", null, { code: "Escape", repeat: false, ctrlKey: false, metaKey: false, altKey: false });
    expect(got).toEqual([null]);
    expect(hudKeys).toBe(0);
    expect(input.consumePause()).toBe(false);
    input.destroy();
  });
});
