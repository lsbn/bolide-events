/* how often: cumulative frequency of impact energies, log-log */
import { FREQ } from "./constants.ts";
import { clamp } from "./math.ts";

export const brownRate = (E: number) => FREQ.brownA * Math.pow(E, -FREQ.brownB);
export const fxLab = (k: number) =>
  k >= 1000 ? (k / 1000).toLocaleString("en") + " Mt" : k + " kt";
export const fyLab = (r: number, short: boolean) => {
  if (r >= 1) return short ? `${r}/yr` : `${r} a year`;
  const n = Math.round(1 / r);
  return short ? `1/${n >= 1000 ? n / 1000 + "k" : n} yr` : `1 per ${n.toLocaleString("en")} yr`;
};

/* number of shown events with energy ≥ E (kts sorted ascending) */
export const countGE = (kts: ArrayLike<number>, E: number) => {
  let lo = 0,
    hi = kts.length;
  while (lo < hi) {
    const md = (lo + hi) >> 1;
    if (kts[md] < E) lo = md + 1;
    else hi = md;
  }
  return kts.length - lo;
};

/* the time the window covers, in years: open ends stop at the first and last events of the record */
export function freqSpan(lo: number, hi: number, firstYr: number, lastYr: number) {
  const a = Math.max(isFinite(lo) ? lo : firstYr, firstYr),
    b = Math.min(isFinite(hi) ? hi : lastYr, lastYr);
  return { a, b, span: Math.max(FREQ.minSpan, b - a) };
}

export type Fit = { Emin: number; n: number; b: number };
/* maximum-likelihood power law above the completeness cut (Hill estimator); kts sorted ascending */
export function fitPowerLaw(kts: number[], kmin: number): Fit | null {
  const Emin = Math.max(FREQ.fitMin, isFinite(kmin) ? kmin : 0),
    above = kts.filter((k) => k >= Emin);
  if (above.length < FREQ.fitN) return null;
  let s = 0;
  for (const k of above) s += Math.log(k / Emin);
  return s > 0 ? { Emin, n: above.length, b: (above.length - 1) / s } : null;
}
export const fitRate = (fit: Fit | null, span: number, E: number) =>
  fit ? (fit.n / span) * Math.pow(E / fit.Emin, -fit.b) : NaN;

/* layout in screen pixels, so text stays a readable size at any width */
export function freqLayout(width: number) {
  const W = Math.max(300, Math.round(width)),
    narrow = W < 560,
    H = Math.round(clamp(W * 0.56, 360, 560));
  const m = { l: narrow ? 64 : 108, r: narrow ? 16 : 30, t: narrow ? 44 : 46, b: 54 },
    lx0 = Math.log10(FREQ.xMin),
    lx1 = Math.log10(FREQ.xMax),
    ly0 = Math.log10(FREQ.yMin),
    ly1 = Math.log10(FREQ.yMax);
  const pw = W - m.l - m.r,
    ph = H - m.t - m.b;
  const x = (E: number) => m.l + ((Math.log10(E) - lx0) / (lx1 - lx0)) * pw;
  const y = (r: number) => m.t + ((ly1 - Math.log10(r)) / (ly1 - ly0)) * ph;
  const minorX: number[] = [];
  for (let d = Math.ceil(lx0); d <= Math.floor(lx1); d++)
    for (let j = 2; j < 10; j++) {
      const E = j * 10 ** d;
      if (E > FREQ.xMin && E < FREQ.xMax) minorX.push(x(E));
    }
  return {
    W,
    H,
    m,
    narrow,
    pw,
    ph,
    X0: m.l,
    X1: W - m.r,
    Y0: m.t,
    Y1: H - m.b,
    x,
    y,
    xInv: (px: number) => Math.pow(10, lx0 + ((px - m.l) / pw) * (lx1 - lx0)),
    inPlot: (px: number, py: number) =>
      px >= m.l && px <= W - m.r && py >= m.t - 10 && py <= H - m.b + 10,
    minorX,
    xTicks: FREQ.xTicks.map((E) => ({ E, x: x(E), label: fxLab(E) })),
    yTicks: FREQ.yTicks.map((r) => ({ r, y: y(r), label: fyLab(r, narrow) })),
    marks: FREQ.marks.map((k) => ({ ...k, x: x(k.kt) })),
    title: narrow
      ? "How often, at least this large"
      : "How often an event at least this large happens",
    axisTitle: `Impact energy, kilotons of TNT${narrow ? "" : " (both axes logarithmic)"}`,
  };
}
export type FreqLayout = ReturnType<typeof freqLayout>;
