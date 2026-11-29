import { geoArea, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import type { MultiPolygon } from "geojson";

import { GLOBE_DETAIL, W } from "./constants.ts";
import { ANTARCTICA, H, LAND_RINGS, type LonLat } from "./geo.ts";

export const RG = H / 2 - 3; /* globe radius at zoom 1, in viewBox units */
export const SPHERE = { type: "Sphere" } as const;
export const GRAT = geoGraticule10();

export function makeGlobe() {
  const proj = geoOrthographic()
    .scale(RG)
    .translate([W / 2, H / 2])
    .clipAngle(90)
    .precision(0.6);
  return { proj, path: geoPath(proj) };
}
export type Globe = ReturnType<typeof makeGlobe>;

const closeRing = (r: LonLat[]) => {
  const a = r[0],
    b = r[r.length - 1];
  return a[0] === b[0] && a[1] === b[1] ? r : r.concat([a]);
};
/* d3 treats ring winding as meaningful on the sphere: flip any ring that would enclose more than half the globe */
const fixRing = (r: LonLat[]) => {
  r = closeRing(r);
  return geoArea({ type: "Polygon", coordinates: [r] }) > 2 * Math.PI ? r.slice().reverse() : r;
};
const toGeo = (rings: LonLat[][]): MultiPolygon => ({
  type: "MultiPolygon",
  coordinates: rings.filter((r) => r.length > 3).map((r) => [fixRing(r)]),
});
/* drop points closer than tol degrees (used only while the globe moves) */
const simplify = (rings: LonLat[][], tol: number) =>
  rings
    .map((r) => {
      const o = [r[0]];
      for (let i = 1; i < r.length - 1; i++) {
        const q = o[o.length - 1];
        if (Math.abs(r[i][0] - q[0]) + Math.abs(r[i][1] - q[1]) >= tol) o.push(r[i]);
      }
      o.push(r[r.length - 1]);
      return o;
    })
    .filter((r) => r.length > 3);

const cache: {
  full: MultiPolygon | null;
  levels: (MultiPolygon | null)[];
  ant: MultiPolygon | null;
} = { full: null, levels: GLOBE_DETAIL.map(() => null), ant: null };
/* land at full detail, or coarser while moving unless zoomed in */
export function landGeoFor(moving: boolean, zoom: number) {
  if (moving)
    for (let i = 0; i < GLOBE_DETAIL.length; i++)
      if (zoom < GLOBE_DETAIL[i].belowZoom)
        return (
          cache.levels[i] || (cache.levels[i] = toGeo(simplify(LAND_RINGS, GLOBE_DETAIL[i].tol)))
        );
  return cache.full || (cache.full = toGeo(LAND_RINGS));
}
export const antGeo = () => cache.ant || (cache.ant = toGeo(ANTARCTICA.rings));
