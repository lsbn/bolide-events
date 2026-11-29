/* per-frame state: written by the imperative hooks and the animation loop, never rendered from directly */
import type { Dataset, Ev } from "../lib/data.ts";

export type FxItem = {
  type: "ring" | "pop" | "oring" | "lab";
  el?: SVGElement;
  i: number;
  t0: number;
  dur: number;
  rmax?: number;
};
export type Approach = { g: SVGGElement; dot: SVGCircleElement; tail: SVGPolylineElement };

const noop = () => {};

export const engine = {
  /* flat map zoom and pan, in viewBox units; globe rotation and zoom; orbit view zoom and pan */
  flat: { k: 1, tx: 0, ty: 0 },
  rot: [-40, -20, 0] as [number, number, number],
  globeZoom: 1,
  oz: { k: 1, tx: 0, ty: 0 },
  /* a mouse is over the map; a pointer is down on it */
  hovering: false,
  mapHeld: (): boolean => false,

  /* playhead in data years: A to B, the trail start lo, the next event to arrive (index into byYr) */
  pb: { A: 0, B: 0, p: 0, lo: 0, ci: 0, slowAt: -1e9 },

  fx: [] as FxItem[],
  approach: new Map<number, Approach>(),

  /* per event: disc radius, globe position, whether it faces the viewer */
  place: {
    r: new Float64Array(0),
    gx: new Float64Array(0),
    gy: new Float64Array(0),
    vis: new Uint8Array(0),
  },
  /* what the last filter pass wrote to each node, so most passes change nothing (2 and -2: not yet written) */
  marks: {
    on: new Uint8Array(0),
    op: new Float32Array(0),
    orbOn: new Uint8Array(0),
    orbOp: new Float32Array(0),
  },
  /* nodes by event index, registered by the views that draw them */
  nodes: {
    dots: [] as (SVGElement | undefined)[],
    orbPaths: [] as (SVGElement | undefined)[],
    impDots: [] as (SVGElement | undefined)[],
    skyDots: [] as (SVGElement | undefined)[],
  },

  draw: {
    base: "",
    sphereZoom: 0,
    placedView: "",
    placedDiv: 0,
    coarse: false,
    dirty: false,
    lastMove: -1e9,
  },
  oDirty: true,

  /* set by the hooks that own these (animation loop, tooltip, effects layers) */
  hooks: {
    wake: noop,
    hideTip: noop,
    tipStillShown: noop,
    clearFx: noop,
    orbFrame: noop,
    spawn: noop as (e: Ev, i: number, now: number) => void,
  },
};
export type Engine = typeof engine;

/* forget everything that belonged to the previous dataset */
export function resetEngineFor(ds: Dataset) {
  const n = ds.ev.length;
  engine.place = {
    r: new Float64Array(n),
    gx: Float64Array.from(ds.ev, (e) => e.px),
    gy: Float64Array.from(ds.ev, (e) => e.py),
    vis: new Uint8Array(n).fill(1),
  };
  resetMarks(n);
  engine.draw.placedView = "";
  engine.draw.placedDiv = 0;
  engine.oDirty = true;
}
/* the next filter pass writes every node again, e.g. after a view mounts new ones */
export function resetMarks(n = engine.marks.on.length) {
  engine.marks = {
    on: new Uint8Array(n).fill(2),
    op: new Float32Array(n).fill(-1),
    orbOn: new Uint8Array(n).fill(2),
    orbOp: new Float32Array(n).fill(-2),
  };
}
