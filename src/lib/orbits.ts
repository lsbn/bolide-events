/* CNEOS gives the entry velocity in an Earth-fixed frame (z along the spin axis, x toward the prime meridian).
   It is turned into an inertial velocity, traced back out of Earth's gravity to its incoming asymptote, rotated to the
   ecliptic and added to Earth's own orbital velocity; the result gives the object's orbit around the Sun. */
import { ORB, type OrbClass } from "./constants.ts";
import type { Vec3 } from "./geo.ts";
import { clamp, rad } from "./math.ts";

const MU_E = 398600.4418,
  MU_S = 0.01720209895 ** 2,
  AU_KM = 1.495978707e8,
  DAY_S = 86400,
  EARTH_SPIN = 7.2921159e-5,
  OBLIQ = 23.4392911 * rad,
  A_JUP = 5.2026;
const v3 = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  len: (a: Vec3) => Math.hypot(a[0], a[1], a[2]),
};
export const jdOf = (t: number) => t / 864e5 + 2440587.5;
function solveKepler(M: number, e: number) {
  let E = e < 0.8 ? M : Math.PI;
  for (let k = 0; k < 30; k++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}
export type Planet = {
  name: string;
  a: number;
  e: number;
  i: number;
  O: number;
  P: number;
  L: number;
  dL: number;
  earth?: boolean;
};
/* mean J2000 elements (Standish); L and the perihelion longitude advance per Julian century */
export const PLANETS: Planet[] = [
  {
    name: "Mercury",
    a: 0.38709927,
    e: 0.20563593,
    i: 7.00497902,
    O: 48.33076593,
    P: 77.45779628,
    L: 252.2503235,
    dL: 149472.67411175,
  },
  {
    name: "Venus",
    a: 0.72333566,
    e: 0.00677672,
    i: 3.39467605,
    O: 76.67984255,
    P: 131.60246718,
    L: 181.9790995,
    dL: 58517.81538729,
  },
  {
    name: "Earth",
    a: 1.00000261,
    e: 0.01671123,
    i: 0,
    O: 0,
    P: 102.93768193,
    L: 100.46457166,
    dL: 35999.37244981,
    earth: true,
  },
  {
    name: "Mars",
    a: 1.52371034,
    e: 0.0933941,
    i: 1.84969142,
    O: 49.55953891,
    P: -23.94362959,
    L: -4.55343205,
    dL: 19140.30268499,
  },
  {
    name: "Jupiter",
    a: 5.202887,
    e: 0.04838624,
    i: 1.30439695,
    O: 100.47390909,
    P: 14.72847983,
    L: 34.39644051,
    dL: 3034.74612775,
  },
];
/* position (and velocity) on an elliptic orbit, ecliptic J2000, AU and AU/day */
export function ellipseState(a: number, e: number, i: number, O: number, w: number, M: number) {
  const E = solveKepler(M, e),
    cE = Math.cos(E),
    sE = Math.sin(E),
    b = Math.sqrt(1 - e * e),
    n = Math.sqrt(MU_S / (a * a * a)),
    r = 1 - e * cE;
  const x = a * (cE - e),
    y = a * b * sE,
    vx = (-a * n * sE) / r,
    vy = (a * n * b * cE) / r;
  const cO = Math.cos(O),
    sO = Math.sin(O),
    cw = Math.cos(w),
    sw = Math.sin(w),
    ci = Math.cos(i),
    si = Math.sin(i);
  const X = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si],
    Y = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  return {
    r: [X[0] * x + Y[0] * y, X[1] * x + Y[1] * y, X[2] * x + Y[2] * y] as Vec3,
    v: [X[0] * vx + Y[0] * vy, X[1] * vx + Y[1] * vy, X[2] * vx + Y[2] * vy] as Vec3,
  };
}
export function planetState(pl: Planet, jd: number) {
  const T = (jd - 2451545) / 36525,
    L = (pl.L + pl.dL * T) * rad,
    P = pl.P * rad,
    O = pl.O * rad;
  return ellipseState(
    pl.a,
    pl.e,
    pl.i * rad,
    O,
    P - O,
    (((L - P) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
  );
}
/* the planet's whole orbit as n points, x and y only */
export function planetOrbit(pl: Planet, n = 120) {
  const p = new Float32Array(2 * n);
  for (let k = 0; k < n; k++) {
    const st = ellipseState(
      pl.a,
      pl.e,
      pl.i * rad,
      pl.O * rad,
      (pl.P - pl.O) * rad,
      (k / n) * 2 * Math.PI,
    );
    p[2 * k] = st.r[0];
    p[2 * k + 1] = st.r[1];
  }
  return p;
}
const EARTH = PLANETS[2];
function geodeticToEcef(lat: number, lon: number, alt: number): Vec3 {
  const A = 6378.137,
    f = 1 / 298.257223563,
    e2 = f * (2 - f),
    s = Math.sin(lat * rad),
    N = A / Math.sqrt(1 - e2 * s * s);
  return [
    (N + alt) * Math.cos(lat * rad) * Math.cos(lon * rad),
    (N + alt) * Math.cos(lat * rad) * Math.sin(lon * rad),
    (N * (1 - e2) + alt) * s,
  ];
}

export type Orbit = {
  a: number;
  e: number;
  i: number;
  O: number;
  w: number;
  M0: number;
  jd: number;
  q: number;
  Q: number;
  TJ: number;
  cls: OrbClass;
  vinf: number;
  vh: number;
  rE: Vec3;
  pts: Float32Array;
  elong: number;
  beta: number;
  period: number | null;
};
export type Entry = {
  lat: number;
  lon: number;
  alt: number | null;
  vx: number | null;
  vy: number | null;
  vz: number | null;
};
/* heliocentric orbit for one event; null when it has no velocity */
export function orbitOf(e: Entry, t: number): Orbit | null {
  if (e.vx == null || e.vy == null || e.vz == null) return null;
  const jd = jdOf(t),
    th = ((280.46061837 + 360.98564736629 * (jd - 2451545)) % 360) * rad,
    c = Math.cos(th),
    s = Math.sin(th);
  const rot = (u: Vec3): Vec3 => [c * u[0] - s * u[1], s * u[0] + c * u[1], u[2]];
  const r = rot(geodeticToEcef(e.lat, e.lon, e.alt == null ? 30 : e.alt));
  const v = v3.add(rot([e.vx, e.vy, e.vz]), v3.cross([0, 0, EARTH_SPIN], r));
  /* incoming asymptote of the geocentric hyperbola */
  const R = v3.len(r),
    V = v3.len(v),
    en = (V * V) / 2 - MU_E / R;
  if (en <= 0) return null;
  const vinf = Math.sqrt(2 * en),
    h = v3.cross(r, v),
    Hl = v3.len(h);
  const ev = v3.mul(v3.sub(v3.mul(r, V * V - MU_E / R), v3.mul(v, v3.dot(r, v))), 1 / MU_E),
    ec = v3.len(ev);
  const Pv = v3.mul(ev, 1 / ec),
    Qv = v3.mul(v3.cross(h, Pv), 1 / Hl);
  let d = v3.add(v3.mul(Pv, Math.sqrt(1 - 1 / (ec * ec))), v3.mul(Qv, ec - 1 / ec));
  d = v3.mul(d, vinf / v3.len(d));
  const ecl = (u: Vec3): Vec3 => [
    u[0],
    Math.cos(OBLIQ) * u[1] + Math.sin(OBLIQ) * u[2],
    -Math.sin(OBLIQ) * u[1] + Math.cos(OBLIQ) * u[2],
  ];
  const vi = ecl(d),
    ES = planetState(EARTH, jd),
    rh = ES.r,
    vh = v3.add(ES.v, v3.mul(vi, DAY_S / AU_KM));
  /* orbital elements */
  const Rh = v3.len(rh),
    Vh = v3.len(vh),
    a = 1 / (2 / Rh - (Vh * Vh) / MU_S),
    hh = v3.cross(rh, vh),
    Hh = v3.len(hh);
  const evh = v3.mul(v3.sub(v3.mul(rh, Vh * Vh - MU_S / Rh), v3.mul(vh, v3.dot(rh, vh))), 1 / MU_S),
    eh = v3.len(evh);
  const inc = Math.acos(clamp(hh[2] / Hh, -1, 1)),
    node: Vec3 = [-hh[1], hh[0], 0],
    Nn = Math.hypot(node[0], node[1]) || 1e-12;
  const O = Math.atan2(node[1], node[0]);
  let w = Math.acos(clamp(v3.dot(node, evh) / (Nn * eh), -1, 1));
  if (evh[2] < 0) w = 2 * Math.PI - w;
  const q = a * (1 - eh),
    Q = a * (1 + eh),
    TJ = A_JUP / a + 2 * Math.cos(inc) * Math.sqrt(Math.max(0, (a / A_JUP) * (1 - eh * eh)));
  const cls: OrbClass = eh >= 1 || a <= 0 ? "hyp" : a < 1 ? "aten" : TJ < 3 ? "jfc" : "apollo";
  let M0 = 0,
    pts: Float32Array;
  if (cls !== "hyp") {
    const cosE = (1 - Rh / a) / eh,
      E0 = Math.acos(clamp(cosE, -1, 1)) * (v3.dot(rh, vh) < 0 ? -1 : 1);
    M0 = E0 - eh * Math.sin(E0);
    pts = new Float32Array(ORB.ptsPerOrbit * 2);
    for (let k = 0; k < ORB.ptsPerOrbit; k++) {
      const st = ellipseState(a, eh, inc, O, w, (k / ORB.ptsPerOrbit) * 2 * Math.PI);
      pts[2 * k] = st.r[0];
      pts[2 * k + 1] = st.r[1];
    }
  } else {
    /* unbound: draw the incoming branch as a straight line along the velocity, 3 AU long */
    pts = new Float32Array(4);
    pts[0] = rh[0];
    pts[1] = rh[1];
    const u = v3.mul(vh, -3 / Vh);
    pts[2] = rh[0] + u[0];
    pts[3] = rh[1] + u[1];
  }
  /* where it came from, as seen from Earth: ecliptic direction of -v∞ relative to the Sun's direction */
  const rd = v3.mul(vi, -1 / v3.len(vi)),
    lam = Math.atan2(rd[1], rd[0]) / rad,
    beta = Math.asin(clamp(rd[2], -1, 1)) / rad;
  const lamSun = Math.atan2(-rh[1], -rh[0]) / rad,
    elong = (((lam - lamSun) % 360) + 360) % 360;
  return {
    a,
    e: eh,
    i: inc,
    O,
    w,
    M0,
    jd,
    q,
    Q,
    TJ,
    cls,
    vinf,
    vh: (Vh * AU_KM) / DAY_S,
    rE: rh,
    pts,
    elong,
    beta,
    period: a > 0 ? Math.pow(a, 1.5) : null,
  };
}
/* where the object was dt days before impact */
export function orbitPosAt(o: Orbit, days: number) {
  const n = Math.sqrt(MU_S / (o.a * o.a * o.a));
  return ellipseState(o.a, o.e, o.i, o.O, o.w, o.M0 + n * days).r;
}
export const reliableOrbit = (e: { ds: string; kt: number }) =>
  e.ds >= ORB.reliableFrom || e.kt >= ORB.reliableKt;
/* an orbit's points as a path in thousandths of an AU, y up */
export const ptsPath = (p: Float32Array, closed: boolean) => {
  let s = "";
  for (let k = 0; k < p.length; k += 2)
    s += (k ? "L" : "M") + (p[k] * 1000).toFixed(0) + "," + (-p[k + 1] * 1000).toFixed(0);
  return s + (closed ? "Z" : "");
};
