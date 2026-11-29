import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { attachGestures, type GestureHandlers } from "../../src/hooks/gestures.ts";
import { createLoop } from "../../src/hooks/loop.ts";
import { tip } from "../../src/hooks/tooltip.ts";
import { PLAY } from "../../src/lib/constants.ts";
import { pbStart } from "../../src/state/actions.ts";
import { engine, resetEngineFor } from "../../src/state/engine.ts";
import { connectFilter } from "../../src/state/filter.ts";
import { initialSettings, useSettings } from "../../src/state/settings.ts";
import { playbackStep, spinStep } from "../../src/state/steps.ts";

/* ----- animation loop */
function fakeRaf() {
  const queue: ((t: number) => void)[] = [];
  let t = 1000;
  return {
    raf: (cb: (t: number) => void) => queue.push(cb),
    frame(ms = 16) {
      t += ms;
      const cbs = queue.splice(0);
      cbs.forEach((cb) => cb(t));
      return cbs.length;
    },
    pending: () => queue.length,
  };
}

test("the loop runs while a step wants frames, and wakes once", () => {
  const f = fakeRaf(),
    loop = createLoop(f.raf);
  const seen: [string, number][] = [];
  let left = 3;
  loop.add((_t, dt) => (seen.push(["b", dt]), false), 2);
  loop.add((_t, dt) => (seen.push(["a", dt]), --left > 0), 1);
  loop.wake();
  loop.wake();
  expect(f.pending()).toBe(1);
  f.frame(20);
  f.frame(30);
  f.frame(500);
  expect(f.frame()).toBe(0);
  /* order by step order; the first frame assumes 16 ms; long gaps are capped at 80 ms */
  expect(seen).toEqual([
    ["a", 16],
    ["b", 16],
    ["a", 30],
    ["b", 30],
    ["a", 80],
    ["b", 80],
  ]);
});

test("a removed step no longer runs", () => {
  const f = fakeRaf(),
    loop = createLoop(f.raf);
  const step = vi.fn(() => true);
  const off = loop.add(step, 0);
  loop.add(() => true, 1);
  loop.wake();
  f.frame();
  off();
  f.frame();
  expect(step).toHaveBeenCalledTimes(1);
});

/* ----- steps */
let disconnect = () => {};
beforeEach(() => {
  useSettings.setState(initialSettings(), true);
  resetEngineFor(useSettings.getState().data.set);
  Object.assign(engine.pb, { slowAt: -1e9 });
  engine.rot = [-40, -20, 0];
  /* these tests drive the steps themselves */
  engine.hooks.wake = () => {};
  disconnect = connectFilter();
});
afterEach(() => {
  disconnect();
  engine.hooks.spawn = () => {};
});

test("the globe spins only when shown, not hovered and not pinned", () => {
  expect(spinStep(0, 16, false)).toBe(false);
  useSettings.setState({ view: "globe" });
  expect(spinStep(0, 50, false)).toBe(true);
  expect(engine.rot[0]).toBeCloseTo(-40 + 50 * 0.008);
  expect(spinStep(0, 16, true)).toBe(false);
  engine.hovering = true;
  expect(spinStep(0, 16, false)).toBe(false);
  engine.hovering = false;
  useSettings.setState({ spin: false });
  expect(spinStep(0, 16, false)).toBe(false);
});

test("playback moves half a year a second, spawns each arrival once and slows at notable ones", () => {
  const spawned: string[] = [];
  engine.hooks.spawn = (e) => spawned.push(e.ds);
  useSettings.setState({ speed: 2 });
  pbStart();
  const start = engine.pb.p;
  expect(playbackStep(0, 16)).toBe(true);
  expect(engine.pb.p - start).toBeCloseTo((0.016 * PLAY.yearsPerSec * 2) / 1, 10);
  /* run to 2013 and check every event up to the playhead was spawned exactly once, in order */
  let now = 0;
  while (engine.pb.p < 2013.2) playbackStep((now += 16), 16);
  const ev = useSettings.getState().data.set.ev;
  const expected = ev
    .filter((e) => e.yr > start && e.yr <= engine.pb.p)
    .sort((a, b) => a.yr - b.yr)
    .map((e) => e.ds);
  expect(spawned).toEqual(expected);
  expect(spawned).toContain("2013-02-15 03:20:26");
  /* Chelyabinsk slowed the playhead: the last step moved less than a full-speed step */
  const before = engine.pb.p;
  playbackStep(now + 16, 16);
  expect(engine.pb.p - before).toBeLessThan(0.016 * PLAY.yearsPerSec * 2);
});

test("playback stops at the end of the window", () => {
  pbStart();
  engine.pb.p = engine.pb.B - 0.001;
  expect(playbackStep(0, 80)).toBe(false);
  expect(useSettings.getState()).toMatchObject({ pbOn: true, pbPlaying: false });
});

/* ----- gestures, on a minimal element */
class FakeEl extends EventTarget {
  classes = new Set<string>();
  classList = {
    add: (c: string) => this.classes.add(c),
    remove: (c: string) => this.classes.delete(c),
  };
  setPointerCapture() {}
}
const ptr = (type: string, props: Record<string, unknown>) =>
  Object.assign(new Event(type, { cancelable: true }), {
    pointerType: "mouse",
    button: 0,
    pointerId: 1,
    ...props,
  });

function setup(canPan = true) {
  const el = new FakeEl();
  const calls: string[] = [];
  const h: GestureHandlers = {
    canPan: () => canPan,
    pan: (dx, dy) => calls.push(`pan ${dx},${dy}`),
    zoom: (f, x, y) => calls.push(`zoom ${f.toFixed(3)} ${x},${y}`),
    zoomRange: () => [1, 24, 1],
    onItem: () => false,
    hover: () => calls.push("hover"),
    click: () => calls.push("click"),
  };
  const env = {
    isPinned: () => false,
    hideTip: () => calls.push("hide"),
    wake: () => calls.push("wake"),
  };
  const g = attachGestures(el as unknown as HTMLElement, h, env);
  return { el, calls, g };
}

test("a press that moves less than the slop is a click", () => {
  const { el, calls } = setup();
  el.dispatchEvent(ptr("pointerdown", { clientX: 10, clientY: 10 }));
  el.dispatchEvent(ptr("pointermove", { clientX: 12, clientY: 11 }));
  el.dispatchEvent(ptr("pointerup", { clientX: 12, clientY: 11 }));
  el.dispatchEvent(ptr("click", { clientX: 12, clientY: 11 }));
  expect(calls).toEqual(["hover", "wake", "click"]);
});

test("a drag pans and swallows the click that follows", () => {
  const { el, calls, g } = setup();
  el.dispatchEvent(ptr("pointerdown", { clientX: 10, clientY: 10 }));
  expect(g.state.drag).not.toBeNull();
  el.dispatchEvent(ptr("pointermove", { clientX: 20, clientY: 10 }));
  el.dispatchEvent(ptr("pointermove", { clientX: 25, clientY: 12 }));
  expect(el.classes.has("dragging")).toBe(true);
  el.dispatchEvent(ptr("pointerup", {}));
  el.dispatchEvent(ptr("click", {}));
  expect(calls).toEqual(["hide", "pan 10,0", "pan 5,2", "wake"]);
  expect(el.classes.has("dragging")).toBe(false);
  expect(g.state.drag).toBeNull();
});

test("nothing to pan: the drag becomes hovering", () => {
  const { el, calls } = setup(false);
  el.dispatchEvent(ptr("pointerdown", { clientX: 10, clientY: 10 }));
  el.dispatchEvent(ptr("pointermove", { clientX: 30, clientY: 10 }));
  expect(calls).toEqual(["hover"]);
});

test("two pointers pinch-zoom about their midpoint", () => {
  const { el, calls } = setup();
  el.dispatchEvent(
    ptr("pointerdown", { pointerType: "touch", pointerId: 1, clientX: 0, clientY: 0 }),
  );
  el.dispatchEvent(
    ptr("pointerdown", { pointerType: "touch", pointerId: 2, clientX: 100, clientY: 0 }),
  );
  el.dispatchEvent(
    ptr("pointermove", { pointerType: "touch", pointerId: 2, clientX: 200, clientY: 0 }),
  );
  expect(calls).toEqual(["hide", "zoom 2.000 100,0", "pan 50,0"]);
});

test("the wheel zooms, but not past the limits", () => {
  const { el, calls } = setup();
  const up = ptr("wheel", { deltaY: -100, deltaMode: 0, clientX: 5, clientY: 6 });
  el.dispatchEvent(up);
  expect(up.defaultPrevented).toBe(true);
  const down = ptr("wheel", { deltaY: 100, deltaMode: 0 });
  el.dispatchEvent(down);
  expect(down.defaultPrevented).toBe(false);
  expect(calls).toEqual([`zoom ${Math.exp(0.22).toFixed(3)} 5,6`, "hide"]);
});

test("detach removes every listener", () => {
  const { el, calls, g } = setup();
  g.detach();
  el.dispatchEvent(ptr("pointermove", {}));
  el.dispatchEvent(ptr("click", {}));
  expect(calls).toEqual([]);
});

/* ----- tooltip store */
test("tooltip: same key only moves it; a new key clears the last item; filtered-out items hide it", () => {
  const cleared: string[] = [];
  let shown = true;
  tip.show("map", "a", "A", 0, 0, { clear: () => cleared.push("a"), stillShown: () => shown });
  tip.show("map", "a", "A again", 5, 5);
  expect(tip.get()).toMatchObject({ key: "a", content: "A", visible: true });
  tip.show("map", "b", "B", 0, 0, { stillShown: () => shown });
  expect(cleared).toEqual(["a"]);
  tip.pin();
  expect(tip.get().pinned).toBe(true);
  shown = false;
  tip.stillShown();
  expect(tip.get()).toMatchObject({ visible: false, pinned: false, key: null });
  tip.show("orbit", "c", "C", 0, 0);
  expect(tip.get()).toMatchObject({ owner: "orbit", key: "c" });
  tip.hide();
});
