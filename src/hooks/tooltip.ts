/* the tooltip: one at a time, hosted by whichever view owns it. Its content is rendered from this store;
   its position is written straight to the element on every pointer move. */
import type { ReactNode } from "react";
import { useEffect } from "react";
import { create } from "zustand";

import { engine } from "../state/engine.ts";

export type TipOwner = "map" | "orbit" | "sky" | "freq";
type TipState = {
  owner: TipOwner;
  key: string | null;
  content: ReactNode;
  visible: boolean;
  pinned: boolean;
};
export const useTip = create<TipState>()(() => ({
  owner: "map",
  key: null,
  content: null,
  visible: false,
  pinned: false,
}));

let el: HTMLElement | null = null,
  size = { w: 0, h: 0 },
  pending: { x: number; y: number } | null = null,
  clear: (() => void) | null = null,
  still: (() => boolean) | null = null;

/* next to the pointer, flipped to the other side when it would leave its host */
function place(cx: number, cy: number) {
  const host = el?.parentElement;
  if (!el || !host) {
    pending = { x: cx, y: cy };
    return;
  }
  const box = host.getBoundingClientRect();
  let x = cx - box.left + 14,
    y = cy - box.top + 14;
  if (x + size.w > box.width) x = cx - box.left - size.w - 14;
  if (x < 0) x = 4;
  if (y + size.h > box.height) y = cy - box.top - size.h - 14;
  if (y < 0) y = 4;
  el.style.left = x + "px";
  el.style.top = y + "px";
}

export type ShowOptions = {
  /* undoes the item's highlight when the tooltip moves on or hides */
  clear?: () => void;
  /* whether the item is still shown; the tooltip hides when a filter pass removes it */
  stillShown?: () => boolean;
};

export const tip = {
  get: useTip.getState,
  /* shows content at a pointer position; key identifies the item, so moving over the same one only repositions */
  show(
    owner: TipOwner,
    key: string,
    content: ReactNode,
    cx: number,
    cy: number,
    opts: ShowOptions = {},
  ) {
    tip.moveTo(owner);
    const s = useTip.getState();
    if (key === s.key && s.visible) {
      place(cx, cy);
      return;
    }
    clear?.();
    clear = opts.clear ?? null;
    still = opts.stillShown ?? null;
    pending = { x: cx, y: cy };
    useTip.setState({ key, content, visible: true });
  },
  hide() {
    const was = useTip.getState().pinned;
    useTip.setState({ visible: false, pinned: false, key: null });
    clear?.();
    clear = null;
    still = null;
    if (was) engine.hooks.wake();
  },
  pin() {
    useTip.setState({ pinned: true });
  },
  /* the tooltip travels with the view that is showing */
  moveTo(owner: TipOwner) {
    if (useTip.getState().owner === owner) return;
    tip.hide();
    useTip.setState({ owner });
  },
  stillShown() {
    if (still && !still()) tip.hide();
  },
  /* after new content renders: measure it, then place it where the pointer was (called by Tooltip) */
  layout(node: HTMLElement | null) {
    el = node;
    if (!node) return;
    size = { w: node.offsetWidth, h: node.offsetHeight };
    if (pending) {
      const p = pending;
      pending = null;
      place(p.x, p.y);
    }
  },
  place,
};
engine.hooks.hideTip = tip.hide;
engine.hooks.tipStillShown = tip.stillShown;

export function useEscapeHidesTip() {
  useEffect(() => {
    const onKey = (k: KeyboardEvent) => {
      if (k.key === "Escape") tip.hide();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
