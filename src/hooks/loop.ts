/* animation loop: one requestAnimationFrame chain that runs only while a step asks for another frame */
import { useEffect, useRef } from "react";

import { engine } from "../state/engine.ts";

/* returns whether it needs another frame */
export type Step = (t: number, dt: number) => boolean;
/* steps run in this order every frame */
export const STEP = { spin: 0, playback: 1, effects: 2, render: 3 } as const;

export function createLoop(raf: (cb: (t: number) => void) => unknown) {
  const steps: { order: number; fn: Step }[] = [];
  let on = false,
    lastT = 0;
  function tick(t: number) {
    const dt = lastT ? Math.min(80, t - lastT) : 16;
    lastT = t;
    let more = false;
    for (const s of steps.slice()) if (s.fn(t, dt)) more = true;
    if (more) raf(tick);
    else on = false;
  }
  return {
    wake() {
      if (!on) {
        on = true;
        lastT = 0;
        raf(tick);
      }
    },
    add(fn: Step, order: number) {
      const s = { order, fn };
      steps.push(s);
      steps.sort((a, b) => a.order - b.order);
      return () => {
        const i = steps.indexOf(s);
        if (i >= 0) steps.splice(i, 1);
      };
    },
  };
}

const loop = createLoop((cb) => requestAnimationFrame(cb));
export const wake = () => loop.wake();
export const addStep = (fn: Step, order: number) => loop.add(fn, order);
engine.hooks.wake = wake;

/* registers a step while the component is mounted; the latest step function is always the one called */
export function useAnimationStep(step: Step, order: number) {
  const ref = useRef(step);
  useEffect(() => {
    ref.current = step;
  });
  useEffect(() => {
    const off = loop.add((t, dt) => ref.current(t, dt), order);
    loop.wake();
    return off;
  }, [order]);
}
