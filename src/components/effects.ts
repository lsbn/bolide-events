/* playback effects: rings and a pop where each event lands, a ring on Earth's orbit, labels for notable events */
import { matches, REDUCED_MOTION } from "../hooks/useMediaQuery.ts";
import { ENERGY, FX } from "../lib/constants.ts";
import type { Ev } from "../lib/data.ts";
import { n1 } from "../lib/format.ts";
import { engine } from "../state/engine.ts";
import { useSettings } from "../state/settings.ts";
import { auPx, discDiv, screenOf } from "../state/view.ts";
import { NS, setS } from "./dom.ts";

/* the groups the effects are drawn into, registered by the views */
export const fxLayers: {
  fx: SVGGElement | null;
  fxLab: SVGGElement | null;
  oFx: SVGGElement | null;
} = {
  fx: null,
  fxLab: null,
  oFx: null,
};

const make = <K extends "circle" | "text">(tag: K, cls: string, parent: SVGGElement | null) => {
  const el = document.createElementNS(NS, tag);
  el.setAttribute("class", cls);
  parent?.appendChild(el);
  return el;
};

export function spawn(e: Ev, i: number, now: number) {
  const s = useSettings.getState(),
    reduce = matches(REDUCED_MOTION);
  if (!reduce) {
    const rmax =
      FX.ringBase + FX.ringPerDecade * Math.log10(Math.max(e.kt, ENERGY.min) / ENERGY.min);
    for (let j = 0; j < FX.rings(e.kt); j++) {
      const r = make("circle", "ring " + (e.day ? "d" : "n"), fxLayers.fx);
      r.style.display = "none";
      engine.fx.push({
        type: "ring",
        el: r,
        i,
        t0: now + j * FX.ringStaggerMs,
        dur: FX.ringMs,
        rmax,
      });
    }
    engine.fx.push({ type: "pop", i, t0: now, dur: FX.popMs });
  }
  if (e.orb && e.orb.cls !== "hyp" && !reduce && (!s.reliableOnly || e.rel)) {
    const r = make("circle", "ring oring " + e.orb.cls, fxLayers.oFx);
    r.style.display = "none";
    engine.fx.push({ type: "oring", el: r, i, t0: now, dur: FX.ringMs });
  }
  if (e.notable) {
    const t = make("text", "flab", fxLayers.fxLab);
    t.textContent = e.notable.label;
    engine.fx.push({ type: "lab", el: t, i, t0: now, dur: FX.labelMs });
  }
}

/* animates the effects; returns whether any are left */
export function effectsStep(now: number) {
  if (!engine.fx.length) return false;
  const s = useSettings.getState(),
    { ev } = s.data.set,
    { place, marks, nodes } = engine,
    div = discDiv();
  engine.fx = engine.fx.filter((it) => {
    const k = (now - it.t0) / it.dur,
      c = nodes.dots[it.i],
      e = ev[it.i],
      r = place.r[it.i],
      vis = place.vis[it.i] && marks.on[it.i] === 1;
    if (it.type === "pop") {
      if (k >= 1) {
        c?.setAttribute("r", (r / div).toFixed(3));
        return false;
      }
      const q = Math.max(0, k);
      c?.setAttribute(
        "r",
        (
          (r / div) *
          (0.15 + 0.85 * (1 - (1 - q) ** 3)) *
          (1 + 0.45 * Math.sin(Math.PI * q))
        ).toFixed(3),
      );
      return true;
    }
    const el = it.el!;
    if (k >= 1) {
      el.remove();
      return false;
    }
    if (it.type === "oring") {
      const kk = auPx() / 1000,
        rE = e.orb!.rE;
      setS(el, "display", s.tab === "orb" && marks.orbOn[it.i] === 1 ? "" : "none");
      el.setAttribute("cx", (rE[0] * 1000).toFixed(0));
      el.setAttribute("cy", (-rE[1] * 1000).toFixed(0));
      el.setAttribute("r", ((4 + (1 - (1 - k) ** 2) * 22) / kk).toFixed(1));
      el.style.opacity = ((1 - k) * 0.9).toFixed(3);
      return true;
    }
    if (it.type === "ring") {
      if (k < 0 || !vis) {
        setS(el, "display", "none");
        return true;
      }
      setS(el, "display", "");
      el.setAttribute("cx", n1(place.gx[it.i]));
      el.setAttribute("cy", n1(place.gy[it.i]));
      el.setAttribute("r", ((r + (1 - (1 - k) ** 2) * it.rmax!) / div).toFixed(3));
      el.setAttribute("stroke-width", ((1 - k) * 2.2 + 0.3).toFixed(2));
      el.style.opacity = ((1 - k) * 0.9).toFixed(3);
      return true;
    }
    /* label, in screen space */
    setS(el, "display", vis ? "" : "none");
    const q = screenOf(e);
    el.setAttribute("x", n1(q[0] + r + 5));
    el.setAttribute("y", n1(q[1] - r - 3));
    el.style.opacity = (k < 0.08 ? k / 0.08 : k > 0.8 ? (1 - k) / 0.2 : 1).toFixed(3);
    return true;
  });
  return true;
}

export function clearFx() {
  engine.approach.forEach((a) => a.g.remove());
  engine.approach.clear();
  const div = discDiv();
  engine.fx.forEach((it) => {
    it.el?.remove();
    if (it.type === "pop")
      engine.nodes.dots[it.i]?.setAttribute("r", (engine.place.r[it.i] / div).toFixed(3));
  });
  engine.fx = [];
}

engine.hooks.spawn = spawn;
engine.hooks.clearFx = clearFx;
