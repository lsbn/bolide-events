/* what the frequency chart, figures and table show, derived once per filter pass */
import type { Dataset } from "../../lib/data.ts";
import { type Fit, fitPowerLaw, fitRate, freqSpan } from "../../lib/freq.ts";
import type { Snapshot } from "../../state/snapshot.ts";

export type FreqData = {
  kts: number[];
  n: number;
  span: number;
  a: number;
  b: number;
  fit: Fit | null;
};
const cache = new WeakMap<Snapshot, FreqData>();

export function freqData(s: Snapshot, set: Dataset): FreqData {
  let d = cache.get(s);
  if (!d) {
    const kts = s.shown.map((e) => e.kt).sort((p, q) => p - q);
    /* the time window, and the fit above the energy slider's lower end (both bounds follow playback) */
    const { a, b, span } = freqSpan(s.t.lo, s.t.hi, set.first.yr, set.last.yr);
    d = { kts, n: kts.length, span, a, b, fit: fitPowerLaw(kts, s.e.lo) };
    cache.set(s, d);
  }
  return d;
}
export const rateOf = (d: FreqData, E: number) => fitRate(d.fit, d.span, E);
