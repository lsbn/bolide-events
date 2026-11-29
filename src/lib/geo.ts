import world from "../data/world.json";
import { DISC, ENERGY, W } from "./constants.ts";
import { n1 } from "./format.ts";
import { rad } from "./math.ts";

export type LonLat = [lon: number, lat: number];
export type Vec3 = [number, number, number];

/* one parse per timestamp, shared by the solar position and the decimal year */
export const parseUTC = (ds: string) => Date.parse(ds.replace(" ", "T") + "Z");
export function decYear(t: number) {
  const y = new Date(t).getUTCFullYear(),
    a = Date.UTC(y, 0, 1),
    b = Date.UTC(y + 1, 0, 1);
  return y + (t - a) / (b - a);
}
export const yearToMs = (y: number) => {
  const yy = Math.floor(y),
    a = Date.UTC(yy, 0, 1),
    b = Date.UTC(yy + 1, 0, 1);
  return a + (y - yy) * (b - a);
};
export function sunUp(t: number, lat: number, lon: number) {
  const d = t / 864e5 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * rad,
    q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad,
    e = (23.439 - 3.6e-7 * d) * rad;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)),
    ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad;
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const H = (gmst * 15 + lon - ra) * rad;
  /* Sun above -0.833°: standard sunrise */
  return (
    Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(H) >
    -0.01454
  );
}
export const unitVec = (lon: number, lat: number): Vec3 => {
  const l = lon * rad,
    p = lat * rad,
    c = Math.cos(p);
  return [c * Math.cos(l), c * Math.sin(l), Math.sin(p)];
};

/* disc radius in viewBox units: logarithmic in energy, or area proportional to it */
export const discR = (kt: number, scale: "log" | "lin") =>
  scale === "log"
    ? DISC.logBase + DISC.logPerDecade * Math.log10(Math.max(kt, ENERGY.min) / ENERGY.min)
    : Math.max(DISC.linMin, DISC.linPerSqrtKt * Math.sqrt(kt));

/* Natural Earth I projection (planar, after d3-geo) */
export function ne(lon: number, lat: number): [number, number] {
  const l = lon * rad,
    p = lat * rad,
    p2 = p * p,
    p4 = p2 * p2;
  return [
    l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))),
  ];
}
const XM = ne(180, 0)[0],
  YM = ne(0, 90)[1],
  SC = W / (2 * XM);
export const H = Math.ceil(2 * YM * SC) + 2;
export const planar = (lon: number, lat: number): [number, number] => {
  const [x, y] = ne(lon, lat);
  return [(x + XM) * SC, (YM - y) * SC + 1];
};
export const ringPath = (pts: LonLat[]) =>
  "M" +
  pts
    .map((p) => {
      const q = planar(p[0], p[1]);
      return n1(q[0]) + "," + n1(q[1]);
    })
    .join("L") +
  "Z";
const linePath = (pts: [number, number][]) =>
  "M" + pts.map((p) => n1(p[0]) + "," + n1(p[1])).join("L");
export const SPHERE_FLAT = (() => {
  const a: LonLat[] = [];
  for (let t = -90; t <= 90; t += 2) a.push([180, t]);
  for (let t = 90; t >= -90; t -= 2) a.push([-180, t]);
  return ringPath(a);
})();
export const GRAT_FLAT = (() => {
  let s = "";
  for (let lo = -180; lo <= 180; lo += 30) {
    const a: [number, number][] = [];
    for (let t = -90; t <= 90; t += 3) a.push(planar(lo, t));
    s += linePath(a);
  }
  for (let la = -60; la <= 60; la += 30) {
    const a: [number, number][] = [];
    for (let t = -180; t <= 180; t += 3) a.push(planar(t, la));
    s += linePath(a);
  }
  return s;
})();

/* country outlines, from the ECharts world map in its compact encoding (see tools/build-geodata.mjs) */
export function decodeRing(s: string, off: [number, number], sc: number): LonLat[] {
  const out: LonLat[] = [];
  let px = off[0],
    py = off[1];
  for (let i = 0; i < s.length; i += 2) {
    let x = s.charCodeAt(i) - 64,
      y = s.charCodeAt(i + 1) - 64;
    x = (x >> 1) ^ -(x & 1);
    y = (y >> 1) ^ -(y & 1);
    x += px;
    y += py;
    px = x;
    py = y;
    out.push([x / sc, y / sc]);
  }
  return out;
}
export const LAND_RINGS = (world.land as [number, number, string][]).map(([x, y, s]) =>
  decodeRing(s, [x, y], world.scale),
);
export const LAND_FLAT = LAND_RINGS.map(ringPath).join("");

/* Antarctica: the ECharts outline omits it, so it comes from amCharts, with a cap over the pole
   (drawn as its own path on the flat map, and as one more ring on the globe) */
const ant = world.antarctica as {
  rings: LonLat[][];
  flatCap: LonLat[] | null;
  globeCap: LonLat[] | null;
};
export const ANTARCTICA = {
  rings: ant.globeCap ? [...ant.rings, ant.globeCap] : ant.rings,
  flat: ant.rings.map(ringPath).join(""),
  capFlat: ant.flatCap ? ringPath(ant.flatCap) : "",
};
