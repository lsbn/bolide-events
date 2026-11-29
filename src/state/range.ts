/* a dual-handle slider: two positions 0…SLIDER_MAX, and the exact values of the preset that set them */
import { MIN_GAP, SLIDER_MAX } from "../lib/constants.ts";
import type { Domain } from "../lib/domains.ts";
import { clamp } from "../lib/math.ts";

/* a preset keeps its exact values (slider steps would round them) until a handle moves */
export type Exact = { a: number; b: number; lo: number | null; hi: number | null; strict: boolean };
export type RangeState = { a: number; b: number; exact: Exact | null };
export type Handle = "lo" | "hi";

export const FULL: RangeState = { a: 0, b: SLIDER_MAX, exact: null };

export type PresetSpec = { label: string; r: [string, string] };
export const E_PRESETS: PresetSpec[] = [
  { label: "All", r: ["min", "max"] },
  { label: "Under 1 kt", r: ["min", "1"] },
  { label: "1 kt and up", r: ["1", "max"] },
  { label: "10 kt and up", r: ["10", "max"] },
];
export const T_PRESETS: PresetSpec[] = [
  { label: "All years", r: ["min", "max"] },
  { label: "1994–2013, as in the JPL map", r: ["1994", "2014"] },
  { label: "Last 10 years", r: ["last10", "max"] },
];

/* the positions and exact values a preset stands for on this domain */
export type Preset = { label: string; lo: number; hi: number; x: number | null; y: number | null };
export const presetsFor = (specs: PresetSpec[], d: Domain): Preset[] =>
  specs.map(({ label, r: [xs, ys] }) => {
    const x = xs === "min" ? null : xs === "last10" ? d.lastYear! - 10 : +xs,
      y = ys === "max" ? null : +ys;
    return {
      label,
      x,
      y,
      lo: x == null ? 0 : d.toVal(x),
      hi: y == null ? SLIDER_MAX : d.toVal(y),
    };
  });

/* a range input only holds whole positions within its bounds */
const pos = (v: number) => clamp(Math.round(v), 0, SLIDER_MAX);

export const applyPreset = (p: Preset): RangeState => {
  const a = pos(p.lo),
    b = pos(p.hi);
  return { a, b, exact: { a, b, lo: p.x, hi: p.y, strict: p.y != null } };
};
export const moveHandle = (r: RangeState, handle: Handle, v: number): RangeState => {
  let a = handle === "lo" ? pos(v) : r.a,
    b = handle === "hi" ? pos(v) : r.b;
  if (a > b - MIN_GAP) {
    if (handle === "lo") a = pos(b - MIN_GAP);
    else b = pos(a + MIN_GAP);
  }
  return { ...r, a, b };
};

export const openLo = (r: { a: number }) => r.a <= 0;
export const openHi = (r: { b: number }) => r.b >= SLIDER_MAX;
const exactNow = (r: RangeState, override: unknown) => {
  const x = r.exact;
  return !override && x && x.a === r.a && x.b === r.b ? x : null;
};
/* bounds in domain units; an open end means "no limit"; playback overrides the time window */
export function bounds(
  r: RangeState,
  d: Domain,
  override: [number, number] | null = null,
): [number, number] {
  if (override) return override;
  const x = exactNow(r, override);
  return [
    openLo(r) ? d.openMin : x ? (x.lo ?? d.fromVal(r.a)) : d.fromVal(r.a),
    openHi(r) ? Infinity : x ? (x.hi ?? Infinity) : d.fromVal(r.b),
  ];
}
export const strictHi = (r: RangeState, override: [number, number] | null = null) => {
  const x = exactNow(r, override);
  return !!(x && x.strict && !openHi(r));
};
export const inRange = (v: number, [lo, hi]: [number, number], strict: boolean) =>
  v >= lo && (strict ? v < hi : v <= hi);
