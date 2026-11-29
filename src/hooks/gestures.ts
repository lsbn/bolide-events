/* pointer input, shared by the map and the orbit view: one pointer drags (pan, or turn the globe), two pointers
   pinch-zoom, a press that barely moves stays a click; the wheel zooms but lets the page scroll when zooming
   would change nothing */
import { type RefObject, useEffect, useRef } from "react";

import { CLICK_SLOP, ZOOM } from "../lib/constants.ts";
import { engine } from "../state/engine.ts";
import { tip } from "./tooltip.ts";

export type GestureHandlers = {
  canPan: () => boolean;
  pan: (dx: number, dy: number) => void;
  zoom: (fac: number, cx?: number, cy?: number) => void;
  /* [min, max, current] zoom */
  zoomRange: () => [number, number, number];
  /* whether a double-click landed on an item (which then doesn't zoom) */
  onItem: (e: MouseEvent) => boolean;
  hover: (e: PointerEvent) => void;
  click: (e: MouseEvent) => void;
};
type Drag = { x: number; y: number; moved: boolean; pinch?: boolean; d?: number };
export type GestureState = { drag: Drag | null; justDragged: boolean };

type Target = HTMLElement | SVGElement;
type Env = { isPinned: () => boolean; hideTip: () => void; wake: () => void };

export function attachGestures(target: Target, h: GestureHandlers, env: Env) {
  const ptrs = new Map<number, { x: number; y: number }>(),
    g: GestureState = { drag: null, justDragged: false };
  const pair = () => {
    const [a, b] = [...ptrs.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  function regroup() {
    const n = ptrs.size,
      was = g.drag && g.drag.moved;
    if (n === 0) {
      g.drag = null;
      return;
    }
    if (n === 1) {
      const a = [...ptrs.values()][0];
      g.drag = { x: a.x, y: a.y, moved: !!was };
    } else {
      const q = pair();
      g.drag = { pinch: true, d: q.d, x: q.x, y: q.y, moved: true };
    }
  }
  const capture = (id: number) => {
    try {
      target.setPointerCapture(id);
    } catch (_err) {
      /* the pointer is already gone */
    }
  };
  const down = (p: PointerEvent) => {
    if (p.pointerType === "mouse" && p.button !== 0) return;
    ptrs.set(p.pointerId, { x: p.clientX, y: p.clientY });
    regroup();
    if (ptrs.size > 1) {
      ptrs.forEach((_v, id) => capture(id));
      if (!env.isPinned()) env.hideTip();
      target.classList.add("dragging");
    }
  };
  const move = (p: PointerEvent) => {
    const d = g.drag;
    if (ptrs.has(p.pointerId) && d) {
      ptrs.set(p.pointerId, { x: p.clientX, y: p.clientY });
      if (d.pinch) {
        if (ptrs.size < 2) return;
        const q = pair();
        h.zoom(q.d / d.d!, q.x, q.y);
        h.pan(q.x - d.x, q.y - d.y);
        d.d = q.d;
        d.x = q.x;
        d.y = q.y;
        return;
      }
      const dx = p.clientX - d.x,
        dy = p.clientY - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) > CLICK_SLOP) {
        if (!h.canPan()) g.drag = null;
        else {
          d.moved = true;
          if (!env.isPinned()) env.hideTip();
          target.classList.add("dragging");
          capture(p.pointerId);
        }
      }
      if (g.drag && g.drag.moved) {
        h.pan(dx, dy);
        d.x = p.clientX;
        d.y = p.clientY;
        return;
      }
    }
    if (!env.isPinned()) h.hover(p);
  };
  const end = (p: PointerEvent) => {
    if (!ptrs.has(p.pointerId)) return;
    const moved = g.drag && g.drag.moved;
    ptrs.delete(p.pointerId);
    if (moved) {
      g.justDragged = true;
      setTimeout(() => (g.justDragged = false), 0);
    }
    regroup();
    if (!ptrs.size) {
      target.classList.remove("dragging");
      env.wake();
    }
  };
  const leave = (p: PointerEvent) => {
    if (!env.isPinned() && p.pointerType === "mouse") env.hideTip();
  };
  const click = (p: MouseEvent) => {
    if (!g.justDragged) h.click(p);
  };
  const wheel = (w: WheelEvent) => {
    const dy = w.deltaMode === 1 ? w.deltaY * 16 : w.deltaMode === 2 ? w.deltaY * 400 : w.deltaY;
    const fac = Math.exp(-dy * (w.ctrlKey ? ZOOM.wheelPinch : ZOOM.wheel)),
      [lo, hi, k] = h.zoomRange();
    if (!dy || (fac < 1 && k <= lo + 1e-6) || (fac > 1 && k >= hi - 1e-6)) return;
    w.preventDefault();
    h.zoom(fac, w.clientX, w.clientY);
    if (!env.isPinned()) env.hideTip();
  };
  const dblclick = (d: MouseEvent) => {
    d.preventDefault();
    if (h.onItem(d)) return;
    h.zoom(ZOOM.dblclick, d.clientX, d.clientY);
  };

  const on = <K extends keyof HTMLElementEventMap>(
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ) => {
    target.addEventListener(type, fn as EventListener, opts);
    return () => target.removeEventListener(type, fn as EventListener, opts);
  };
  const offs = [
    on("pointerdown", down),
    on("pointermove", move),
    on("pointerup", end),
    on("pointercancel", end),
    on("pointerleave", leave),
    on("click", click),
    on("wheel", wheel, { passive: false }),
    on("dblclick", dblclick),
  ];
  return { state: g, detach: () => offs.forEach((off) => off()) };
}

/* attaches gestures to the element while mounted; the latest handlers are always the ones called */
export function useGestures(ref: RefObject<Target | null>, handlers: GestureHandlers) {
  const latest = useRef(handlers);
  const state = useRef<GestureState>({ drag: null, justDragged: false });
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const h: GestureHandlers = {
      canPan: () => latest.current.canPan(),
      pan: (dx, dy) => latest.current.pan(dx, dy),
      zoom: (f, x, y) => latest.current.zoom(f, x, y),
      zoomRange: () => latest.current.zoomRange(),
      onItem: (e) => latest.current.onItem(e),
      hover: (e) => latest.current.hover(e),
      click: (e) => latest.current.click(e),
    };
    const { state: s, detach } = attachGestures(el, h, {
      isPinned: () => tip.get().pinned,
      hideTip: tip.hide,
      wake: () => engine.hooks.wake(),
    });
    state.current = s;
    return detach;
  }, [ref]);
  return state;
}
