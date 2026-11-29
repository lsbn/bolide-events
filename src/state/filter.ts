/* one filter pass: runs whenever the settings change and on every playback frame. It writes the dot and orbit
   classes and opacity straight to the nodes, then publishes one snapshot. */
import { PLAY, SLIDER_MAX } from "../lib/constants.ts";
import type { Ev } from "../lib/data.ts";
import type { Domain } from "../lib/domains.ts";
import { fmtKt, fmtYM, type Rich, richText } from "../lib/format.ts";
import { clamp } from "../lib/math.ts";
import { engine, resetEngineFor, resetMarks } from "./engine.ts";
import {
  bounds,
  inRange,
  openHi,
  openLo,
  type Preset,
  type RangeState,
  strictHi,
} from "./range.ts";
import { type Settings, useSettings } from "./settings.ts";
import { type RangeSnap, type Snapshot, useSnapshot } from "./snapshot.ts";

/* during playback the time handles follow the playhead: from the trail start to the playhead */
export function playbackWindow(s: Settings): { pos: RangeState; override: [number, number] } {
  const pb = engine.pb,
    d = s.data.tDom;
  pb.lo = s.mode === "fade" ? Math.max(pb.A, pb.p - PLAY.trail) : pb.A;
  const a = Math.max(0, d.toVal(pb.lo)),
    b = Math.min(SLIDER_MAX, Math.max(a, d.toVal(pb.p)));
  return { pos: { ...s.t, a, b }, override: [pb.lo, pb.p] };
}

/* keep the previous array when nothing changed, so components that select it don't re-render */
const same = <T>(a: T[], b: T[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const keep = <T>(prev: T[], next: T[]) => (same(prev, next) ? prev : next);

function rangeSnap(
  prev: RangeSnap,
  r: RangeState,
  d: Domain,
  presets: Preset[],
  b: [number, number],
  counts: number[],
  readout: Rich,
  live: boolean,
): RangeSnap {
  return {
    a: r.a,
    b: r.b,
    lo: b[0],
    hi: b[1],
    counts: keep(prev.counts, counts),
    readout: JSON.stringify(prev.readout) === JSON.stringify(readout) ? prev.readout : readout,
    /* screen readers hear the handles' values only once playback stops */
    valueText: live
      ? prev.valueText
      : [
          openLo(r) ? d.openText[0] : d.valueText(b[0], false),
          openHi(r) ? d.openText[1] : d.valueText(b[1], true),
        ],
    presetPressed: live
      ? prev.presetPressed
      : keep(
          prev.presetPressed,
          presets.map((p) => p.lo === r.a && p.hi === r.b),
        ),
  };
}

const toggle = (el: SVGElement | undefined, cls: string, on: boolean) =>
  el?.classList.toggle(cls, on);
const opacity = (el: SVGElement | undefined, v: string) => {
  if (el) el.style.opacity = v;
};

export function filterPass() {
  const s = useSettings.getState(),
    prev = useSnapshot.getState(),
    { set, eDom, tDom } = s.data,
    { ev } = set,
    { marks, nodes, pb } = engine,
    playing = s.pbPlaying;
  const win = s.pbOn ? playbackWindow(s) : null,
    tPos = win ? win.pos : s.t,
    override = win ? win.override : null;
  const eB = bounds(s.e, eDom),
    tB = bounds(tPos, tDom, override),
    eStrict = strictHi(s.e),
    tStrict = strictHi(tPos, override);
  const inE = (e: Ev) => inRange(e.kt, eB, eStrict),
    inT = (e: Ev) => inRange(e.yr, tB, tStrict),
    inW = (e: Ev) => !s.wikiOnly || !!e.notable;

  let n = 0,
    big: Ev | null = null;
  const shown: Ev[] = [];
  const cE = new Array(eDom.bins).fill(0),
    cT = new Array(tDom.bins).fill(0);
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i],
      w = inW(e),
      a = inE(e) && w,
      b = inT(e) && w,
      on = a && b ? 1 : 0;
    if (marks.on[i] !== on) {
      marks.on[i] = on;
      toggle(nodes.dots[i], "off", !on);
    }
    /* playback opacity by age, rounded so most frames change nothing */
    let op = -1;
    if (s.pbOn && on) {
      const age = pb.p - e.yr;
      op =
        Math.round(
          (s.mode === "fade"
            ? Math.max(0, 1 - age / PLAY.trail)
            : age < PLAY.trail
              ? 1 - (PLAY.keepDim * age) / PLAY.trail
              : 1 - PLAY.keepDim) * 20,
        ) / 20;
    }
    if (marks.op[i] !== op) {
      marks.op[i] = op;
      opacity(nodes.dots[i], op < 0 ? "" : String(op));
    }
    /* each histogram counts events passing the other filters */
    if (b) cE[clamp(eDom.binOf(e), 0, eDom.bins - 1)]++;
    if (a) cT[clamp(tDom.binOf(e), 0, tDom.bins - 1)]++;
    if (on) {
      n++;
      shown.push(e);
      if (!big || e.kt > big.kt) big = e;
    }
  }

  /* orbits: same filters, plus the well-measured toggle; during playback they share the discs' age opacity */
  let nOrb = 0,
    nOrbAll = 0;
  for (const i of set.orbIdx) {
    const e = ev[i],
      base = marks.on[i] === 1;
    if (base) nOrbAll++;
    const on = base && (!s.reliableOnly || e.rel) ? 1 : 0;
    if (on) nOrb++;
    if (marks.orbOn[i] !== on) {
      marks.orbOn[i] = on;
      for (const el of [nodes.orbPaths[i], nodes.impDots[i], nodes.skyDots[i]])
        toggle(el, "off", !on);
    }
    const op = on ? marks.op[i] : -1;
    if (marks.orbOp[i] !== op) {
      marks.orbOp[i] = op;
      const v = op < 0 ? "" : String(op);
      for (const el of [nodes.orbPaths[i], nodes.impDots[i], nodes.skyDots[i]]) opacity(el, v);
    }
  }
  engine.hooks.tipStillShown();

  const eRead = eDom.readout(eB[0], eB[1], openLo(s.e), openHi(s.e), eStrict);
  const tRead: Rich = s.pbOn
    ? [
        { b: fmtYM(Math.max(set.first.yr, tB[0])) },
        " to ",
        { b: fmtYM(Math.min(set.last.yr, tB[1])) },
        " · playing",
      ]
    : tDom.readout(tB[0], tB[1], openLo(tPos), openHi(tPos));
  const B = set.big;
  const next: Snapshot = {
    n,
    total: ev.length,
    big,
    shown,
    shownDesc: [
      richText(eRead),
      richText(tRead),
      s.wikiOnly ? "only events with a Wikipedia article" : "",
    ]
      .filter(Boolean)
      .join("; "),
    e: rangeSnap(prev.e, s.e, eDom, s.data.ePresets, eB, cE, eRead, playing),
    t: rangeSnap(prev.t, tPos, tDom, s.data.tPresets, tB, cT, tRead, playing),
    nOrb,
    nOrbAll,
    bigLabel: !s.pbOn && inE(B) && inT(B) && inW(B),
    announce: playing
      ? null
      : `${n.toLocaleString("en")} event${n === 1 ? "" : "s"} shown${big ? ", largest " + fmtKt(big.kt) + " kilotons" : ""}.`,
    pbDate: s.pbOn ? fmtYM(Math.min(pb.p, set.last.yr)) : "",
    pbEnded: s.pbOn && !playing && pb.p >= pb.B,
  };
  useSnapshot.setState(next, true);
}

/* the settings a filter pass depends on */
const filterKeys = [
  "e",
  "t",
  "wikiOnly",
  "reliableOnly",
  "mode",
  "pbOn",
  "pbPlaying",
  "data",
] as const;
export function connectFilter() {
  const ds = useSettings.getState().data.set;
  if (engine.marks.on.length !== ds.ev.length) resetEngineFor(ds);
  filterPass();
  return useSettings.subscribe((s, prev) => {
    if (filterKeys.some((k) => s[k] !== prev[k])) filterPass();
  });
}

/* views call this after mounting new nodes, so the next pass writes every one of them */
export function refreshMarks() {
  resetMarks(useSettings.getState().data.set.ev.length);
  filterPass();
}
