/* the impact map's imperative side: outlines, disc positions and sizes, zoom and pan, the globe projection.
   #zg holds everything that moves with zoom/pan: on the flat map it carries the zoom transform (discs counter-scale
   their radius so they keep their size); on the globe it is untransformed and discs are positioned by the projection */
import { DISC, MOVE_MS, TUNGUSKA, W, ZOOM } from "../../lib/constants.ts";
import { n1 } from "../../lib/format.ts";
import {
  ANTARCTICA,
  discR,
  GRAT_FLAT,
  H,
  LAND_FLAT,
  parseUTC,
  planar,
  SPHERE_FLAT,
  sunUp,
  unitVec,
} from "../../lib/geo.ts";
import { antGeo, GRAT, landGeoFor, makeGlobe, RG, SPHERE } from "../../lib/globe.ts";
import { clamp, rad } from "../../lib/math.ts";
import { engine } from "../../state/engine.ts";
import { useSettings } from "../../state/settings.ts";
import { discDiv, screenOf, zoomOf } from "../../state/view.ts";
import { useViewport } from "../../state/viewport.ts";
import { setA, setDisabled, vbPoint } from "../dom.ts";

export type MapNodes = {
  svg: SVGSVGElement;
  zg: SVGGElement;
  clipP: SVGPathElement;
  seaP: SVGPathElement;
  gratP: SVGPathElement;
  landP: SVGPathElement;
  antP: SVGPathElement;
  capP: SVGPathElement;
  tgG: SVGGElement;
  tgC: SVGCircleElement;
  tgDot: SVGCircleElement;
  tgLab: SVGTextElement;
  bigLab: SVGTextElement;
  zIn: HTMLButtonElement;
  zOut: HTMLButtonElement;
  zReset: HTMLButtonElement;
};

/* Tunguska predates the record: it has its own marker and ignores the filters */
const tgT = parseUTC(TUNGUSKA.ds),
  [tgPx, tgPy] = planar(TUNGUSKA.lon, TUNGUSKA.lat);
export const TG = {
  ...TUNGUSKA,
  t: tgT,
  px: tgPx,
  py: tgPy,
  day: sunUp(tgT, TUNGUSKA.lat, TUNGUSKA.lon),
  u: unitVec(TUNGUSKA.lon, TUNGUSKA.lat),
  vis: true,
  gx: tgPx,
  gy: tgPy,
};

export function createMapRenderer(n: MapNodes) {
  const { proj, path } = makeGlobe();
  const draw = engine.draw,
    st = useSettings.getState,
    isGlobe = () => st().view === "globe";
  let pxS = 0; /* screen px per viewBox unit, cached; reset on resize or view change */
  const pxScale = () =>
    pxS ||
    (pxS = (() => {
      const m = n.svg.getScreenCTM();
      return m && m.a ? m.a : (n.svg.clientWidth || W) / W;
    })());
  const tgScreen = (): [number, number] =>
    isGlobe()
      ? [TG.gx, TG.gy]
      : [TG.px * engine.flat.k + engine.flat.tx, TG.py * engine.flat.k + engine.flat.ty];

  function setViewBox() {
    n.svg.setAttribute(
      "viewBox",
      isGlobe() ? `${n1(W / 2 - RG - 6)} 0 ${n1(2 * RG + 12)} ${H}` : `0 0 ${W} ${H}`,
    );
    pxS = 0;
  }
  function drawBase(moving: boolean) {
    const g = isGlobe(),
      z = engine.flat,
      set = (p: SVGPathElement, d: string) => p.setAttribute("d", d);
    setA(
      n.zg,
      "transform",
      g ? "" : `translate(${z.tx.toFixed(2)},${z.ty.toFixed(2)}) scale(${z.k.toFixed(4)})`,
    );
    n.svg.classList.toggle("zoomed", zoomOf() > 1);
    if (!g) {
      if (draw.base !== "map") {
        set(n.clipP, SPHERE_FLAT);
        set(n.seaP, SPHERE_FLAT);
        set(n.gratP, GRAT_FLAT);
        n.landP.setAttribute("fill-rule", "evenodd");
        set(n.landP, LAND_FLAT);
        set(n.antP, ANTARCTICA.flat);
        set(n.capP, ANTARCTICA.capFlat);
        draw.base = "map";
        draw.sphereZoom = 0;
      }
      draw.coarse = false;
      return;
    }
    if (draw.base !== "globe") {
      n.landP.setAttribute("fill-rule", "nonzero");
      set(n.capP, "");
      draw.base = "globe";
    }
    if (draw.sphereZoom !== engine.globeZoom) {
      const sp = path(SPHERE) ?? "";
      set(n.clipP, sp);
      set(n.seaP, sp);
      draw.sphereZoom = engine.globeZoom;
    }
    /* while moving: no curve resampling, and coarser outlines unless zoomed in; full detail once it stops */
    proj.precision(moving ? 0 : 0.6);
    set(n.gratP, path(GRAT) ?? "");
    set(n.landP, path(landGeoFor(moving, engine.globeZoom)) || "");
    set(n.antP, path(antGeo()) || "");
    draw.coarse = moving;
  }
  /* positions discs and labels; on the flat map discs only move when the view changes (the group transform pans them) */
  function placeAll() {
    const g = isGlobe(),
      div = discDiv(),
      s = st(),
      { ev, big } = s.data.set,
      dots = engine.nodes.dots,
      P = engine.place;
    if (g) {
      const l = -engine.rot[0] * rad,
        p = -engine.rot[1] * rad,
        cp = Math.cos(p),
        c0 = cp * Math.cos(l),
        c1 = cp * Math.sin(l),
        c2 = Math.sin(p),
        LIM = 0.005;
      const front = (u: number[]) => u[0] * c0 + u[1] * c1 + u[2] * c2 > LIM;
      ev.forEach((e, i) => {
        const v = front(e.u) ? 1 : 0,
          c = dots[i];
        if (v !== P.vis[i]) {
          P.vis[i] = v;
          c?.classList.toggle("bk", !v);
        }
        if (v) {
          const q = proj([e.lon, e.lat])!;
          P.gx[i] = q[0];
          P.gy[i] = q[1];
          c?.setAttribute("cx", n1(q[0]));
          c?.setAttribute("cy", n1(q[1]));
        }
      });
      TG.vis = front(TG.u);
      if (TG.vis) [TG.gx, TG.gy] = proj([TG.lon, TG.lat])!;
    } else if (draw.placedView !== "map") {
      ev.forEach((e, i) => {
        const c = dots[i];
        P.gx[i] = e.px;
        P.gy[i] = e.py;
        if (!P.vis[i]) {
          P.vis[i] = 1;
          c?.classList.remove("bk");
        }
        c?.setAttribute("cx", n1(e.px));
        c?.setAttribute("cy", n1(e.py));
      });
      TG.vis = true;
      TG.gx = TG.px;
      TG.gy = TG.py;
    }
    draw.placedView = s.view;
    if (draw.placedDiv !== div) {
      ev.forEach((_e, i) => dots[i]?.setAttribute("r", (P.r[i] / div).toFixed(3)));
      draw.placedDiv = div;
    }
    n.tgG.classList.toggle("bk", !TG.vis);
    n.tgLab.classList.toggle("bk", !TG.vis);
    if (TG.vis) {
      setA(n.tgC, "cx", n1(TG.gx));
      setA(n.tgC, "cy", n1(TG.gy));
      setA(n.tgC, "r", (discR(TG.kt, s.discScale) / div).toFixed(2));
      setA(n.tgDot, "cx", n1(TG.gx));
      setA(n.tgDot, "cy", n1(TG.gy));
      setA(n.tgDot, "r", (DISC.tgDot / div).toFixed(3));
      const q = tgScreen();
      setA(n.tgLab, "x", n1(q[0]));
      setA(n.tgLab, "y", n1(q[1] + 16));
    }
    n.bigLab.classList.toggle("bk", !P.vis[big.i]);
    if (P.vis[big.i]) {
      const q = screenOf(big),
        r = P.r[big.i];
      setA(n.bigLab, "x", n1(q[0] - r - 5));
      setA(n.bigLab, "y", n1(q[1] - r + 4));
    }
  }
  function zoomButtons() {
    const k = zoomOf(),
      mx = isGlobe() ? ZOOM.globeMax : ZOOM.flatMax;
    setDisabled(n.zIn, k >= mx - 1e-6);
    setDisabled(n.zOut, k <= 1 + 1e-6);
    setDisabled(n.zReset, k <= 1 + 1e-6);
  }
  function render(moving: boolean) {
    if (isGlobe()) proj.rotate(engine.rot).scale(RG * engine.globeZoom);
    drawBase(moving);
    placeAll();
    zoomButtons();
  }
  /* continuous input only marks the view dirty; the animation loop renders at most once per frame */
  function requestRender(moving: boolean) {
    if (moving) draw.lastMove = performance.now();
    draw.dirty = true;
    if (st().tab === "map") engine.hooks.wake();
  }
  function flushRender(t: number) {
    const moving = t - draw.lastMove < MOVE_MS;
    if (draw.dirty || (draw.coarse && !moving)) {
      draw.dirty = false;
      render(moving);
    }
    return draw.coarse;
  }
  function sizeLegend() {
    useViewport.setState({ mapPx: pxScale() });
  }
  function applySizes() {
    const { ev } = st().data.set,
      scale = st().discScale;
    ev.forEach((e, i) => (engine.place.r[i] = discR(e.kt, scale)));
    draw.placedDiv = 0;
    placeAll();
    sizeLegend();
  }

  /* ----- zoom and pan */
  function clampPan() {
    const z = engine.flat;
    z.tx = clamp(z.tx, W - W * z.k, 0);
    z.ty = clamp(z.ty, H - H * z.k, 0);
  }
  function zoomAt(fac: number, cx?: number, cy?: number) {
    if (isGlobe()) engine.globeZoom = clamp(engine.globeZoom * fac, 1, ZOOM.globeMax);
    else {
      const z = engine.flat,
        p = cx == null ? { x: W / 2, y: H / 2 } : vbPoint(n.svg, cx, cy!, { x: W / 2, y: H / 2 }),
        k2 = clamp(z.k * fac, 1, ZOOM.flatMax),
        a = k2 / z.k;
      z.tx = p.x - (p.x - z.tx) * a;
      z.ty = p.y - (p.y - z.ty) * a;
      z.k = k2;
      clampPan();
    }
    requestRender(true);
  }
  function panBy(dx: number, dy: number) {
    if (isGlobe()) {
      const dpp = 180 / Math.PI / (RG * engine.globeZoom * pxScale());
      engine.rot = [engine.rot[0] + dx * dpp, clamp(engine.rot[1] - dy * dpp, -89, 89), 0];
    } else {
      const s = 1 / pxScale();
      engine.flat.tx += dx * s;
      engine.flat.ty += dy * s;
      clampPan();
    }
    requestRender(true);
  }
  function resetZoom() {
    if (isGlobe()) engine.globeZoom = 1;
    else Object.assign(engine.flat, { k: 1, tx: 0, ty: 0 });
    requestRender(true);
  }
  function setView() {
    n.svg.classList.toggle("globe", isGlobe());
    setViewBox();
    draw.base = "";
    render(false);
    sizeLegend();
    engine.hooks.wake();
  }
  /* the cached scale is stale after a resize or when the map is shown again */
  function measured() {
    pxS = 0;
    sizeLegend();
  }

  return {
    render,
    flushRender,
    applySizes,
    sizeLegend,
    measured,
    setView,
    zoomAt,
    panBy,
    resetZoom,
    zoomRange: (): [number, number, number] => [
      1,
      isGlobe() ? ZOOM.globeMax : ZOOM.flatMax,
      zoomOf(),
    ],
    canPan: () => isGlobe() || engine.flat.k > 1 /* nothing to pan on an unzoomed flat map */,
  };
}
export type MapRenderer = ReturnType<typeof createMapRenderer>;
