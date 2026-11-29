/* view geometry shared by the map, the orbit view and the effects */
import { ORB, W } from "../lib/constants.ts";
import type { Ev } from "../lib/data.ts";
import { H } from "../lib/geo.ts";
import { engine } from "./engine.ts";
import { useSettings } from "./settings.ts";

const isGlobe = () => useSettings.getState().view === "globe";
export const zoomOf = () => (isGlobe() ? engine.globeZoom : engine.flat.k);
/* discs inside the zoomed group divide their radius by this to keep their size */
export const discDiv = () => (isGlobe() ? 1 : engine.flat.k);
/* where an event is in the map's viewBox, after zoom and pan */
export const screenOf = (e: Ev): [number, number] =>
  isGlobe()
    ? [engine.place.gx[e.i], engine.place.gy[e.i]]
    : [e.px * engine.flat.k + engine.flat.tx, e.py * engine.flat.k + engine.flat.ty];

/* orbit view: the Sun at the centre, y up, in viewBox units per AU */
export const OCX = W / 2,
  OCY = H / 2;
export const auPx = () => ORB.auUnits * engine.oz.k;
export const oScreen = (x: number, y: number): [number, number] => [
  OCX + engine.oz.tx + x * auPx(),
  OCY + engine.oz.ty - y * auPx(),
];
