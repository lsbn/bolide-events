/* what the two sliders map onto: positions 0…SLIDER_MAX, histogram bins, ticks and readouts, set per dataset */
import { ENERGY, SLIDER_MAX, YEARS } from "./constants.ts";
import { fmtKt, fmtYM, type Rich } from "./format.ts";

export type Tick = { at: number; minor: boolean; label: string };
export type Domain = {
  bins: number;
  openMin: number;
  lastYear?: number;
  toVal: (v: number) => number;
  fromVal: (v: number) => number;
  binOf: (e: { kt: number; yr: number }) => number;
  binCenter: (i: number) => number;
  ticks: Tick[];
  readout: (lo: number, hi: number, openLo: boolean, openHi: boolean, strict?: boolean) => Rich;
  valueText: (v: number, isEnd: boolean) => string;
  openText: [string, string];
};

export function energyDomain(maxKt: number): Domain {
  const top = Math.max(ENERGY.maxAtLeast, maxKt * ENERGY.headroom),
    L0 = Math.log10(ENERGY.min),
    L1 = Math.log10(top),
    at = (k: number) => (Math.log10(k) - L0) / (L1 - L0);
  const topK = Math.round(maxKt);
  return {
    bins: ENERGY.bins,
    openMin: 0,
    toVal: (k) => Math.round(at(k) * SLIDER_MAX),
    fromVal: (v) => 10 ** (L0 + ((L1 - L0) * v) / SLIDER_MAX),
    binOf: (e) => Math.floor(at(e.kt) * ENERGY.bins),
    binCenter: (i) => 10 ** (L0 + ((L1 - L0) * (i + 0.5)) / ENERGY.bins),
    ticks: [0.05, 0.1, 0.5, 1, 5, 10, 50, 100, topK]
      .filter((k, i, a) => k <= top && (i === a.length - 1 || k < topK * 0.7))
      .map((k) => ({
        at: at(k),
        minor: [0.05, 0.5, 5, 50].includes(k),
        label: k === topK ? topK.toLocaleString("en") + " kt" : fmtKt(k),
      })),
    readout: (lo, hi, oL, oH, strict) =>
      oL && oH
        ? [{ b: "All energies" }]
        : oL
          ? [`${strict ? "Under" : "Up to"} `, { b: `${fmtKt(hi)} kt` }]
          : oH
            ? [{ b: `${fmtKt(lo)} kt` }, " and up"]
            : [{ b: fmtKt(lo) }, ` to ${strict ? "under " : ""}`, { b: `${fmtKt(hi)} kt` }],
    valueText: (k) => fmtKt(k) + " kilotons",
    openText: ["no minimum", "no maximum"],
  };
}

export function timeDomain(first: { yr: number }, last: { yr: number }): Domain {
  const T0 = Math.min(YEARS.startAtMost, Math.floor(first.yr)),
    T1 = Math.max(YEARS.endAtLeast, Math.floor(last.yr) + 1),
    at = (y: number) => (y - T0) / (T1 - T0);
  const ticks: Tick[] = [];
  for (let y = Math.ceil(T0 / YEARS.tickEvery) * YEARS.tickEvery; y < T1; y += YEARS.tickEvery)
    if (y > T0) ticks.push({ at: at(y), minor: y % YEARS.labelEvery !== 0, label: String(y) });
  const startL = fmtYM(first.yr),
    endL = fmtYM(last.yr);
  return {
    bins: T1 - T0,
    openMin: -Infinity,
    lastYear: last.yr,
    toVal: (y) => Math.round(at(y) * SLIDER_MAX),
    fromVal: (v) => T0 + ((T1 - T0) * v) / SLIDER_MAX,
    binOf: (e) => Math.floor(e.yr - T0),
    binCenter: (i) => T0 + i + 0.5,
    ticks,
    readout: (lo, hi, oL, oH) => [
      { b: oL ? startL : fmtYM(lo) },
      " to ",
      { b: oH ? endL : fmtYM(hi - 0.02) },
    ],
    valueText: (y, isEnd) => fmtYM(isEnd ? y - 0.02 : y),
    openText: ["from the start", "to the latest"],
  };
}
