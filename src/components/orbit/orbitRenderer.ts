/* the orbit view's imperative side. #ozg is in AU (Sun at the origin, y up); everything inside keeps a constant
   stroke and counter-scales its markers */
import { ORB } from "../../lib/constants.ts";
import { n1 } from "../../lib/format.ts";
import { yearToMs } from "../../lib/geo.ts";
import { clamp } from "../../lib/math.ts";
import { jdOf, orbitPosAt, PLANETS, planetState } from "../../lib/orbits.ts";
import { engine } from "../../state/engine.ts";
import { bounds, inRange, strictHi } from "../../state/range.ts";
import { useSettings } from "../../state/settings.ts";
import { useSnapshot } from "../../state/snapshot.ts";
import { auPx, OCX, OCY, oScreen } from "../../state/view.ts";
import { NS, setA, setDisabled, vbPoint } from "../dom.ts";
import { fxLayers } from "../effects.ts";

export type OrbitNodes = {
  svg: SVGSVGElement;
  zg: SVGGElement;
  hi: SVGGElement;
  sun: SVGCircleElement;
  sunLab: SVGTextElement;
  plDots: SVGCircleElement[];
  plLabs: SVGTextElement[];
  oIn: HTMLButtonElement;
  oOut: HTMLButtonElement;
  oReset: HTMLButtonElement;
};

export function createOrbitRenderer(n: OrbitNodes) {
  const OZ = engine.oz,
    st = useSettings.getState;
  /* the date the planets are drawn at: the playhead, or the end of the time window */
  function shownJd() {
    if (st().pbOn) return jdOf(yearToMs(engine.pb.p));
    const hi = useSnapshot.getState().t.hi,
      last = st().data.set.last.yr;
    return jdOf(yearToMs(Math.min(isFinite(hi) ? hi : last, last)));
  }
  function place() {
    const k = auPx() / 1000;
    setA(
      n.zg,
      "transform",
      `translate(${(OCX + OZ.tx).toFixed(2)},${(OCY + OZ.ty).toFixed(2)}) scale(${k.toFixed(5)})`,
    );
    const dotR = (v: number) => (v / k).toFixed(1);
    setA(n.sun, "r", dotR(6));
    /* planets at the shown date */
    const jd = shownJd();
    PLANETS.forEach((pl, j) => {
      const r = planetState(pl, jd).r;
      setA(n.plDots[j], "cx", (r[0] * 1000).toFixed(0));
      setA(n.plDots[j], "cy", (-r[1] * 1000).toFixed(0));
      setA(n.plDots[j], "r", dotR(pl.earth ? 5 : pl.name === "Jupiter" ? 5 : 3.5));
      const q = oScreen(r[0], r[1]);
      setA(n.plLabs[j], "x", n1(q[0] + 8));
      setA(n.plLabs[j], "y", n1(q[1] - 6));
    });
    const sq = oScreen(0, 0);
    setA(n.sunLab, "x", n1(sq[0] + 9));
    setA(n.sunLab, "y", n1(sq[1] + 4));
    if (engine.oDirty) {
      for (const i of st().data.set.orbIdx) engine.nodes.impDots[i]?.setAttribute("r", dotR(2.6));
      engine.oDirty = false;
    }
    setDisabled(n.oIn, OZ.k >= ORB.maxZoom - 1e-6);
    setDisabled(n.oOut, OZ.k <= ORB.minZoom + 1e-6);
    setDisabled(n.oReset, OZ.k === 1 && !OZ.tx && !OZ.ty);
  }
  const point = (cx: number, cy: number) => vbPoint(n.svg, cx, cy, { x: OCX, y: OCY });
  function zoomAt(fac: number, cx?: number, cy?: number) {
    const k2 = clamp(OZ.k * fac, ORB.minZoom, ORB.maxZoom),
      a = k2 / OZ.k,
      p = cx == null ? { x: OCX, y: OCY } : point(cx, cy!);
    OZ.tx = p.x - OCX - (p.x - OCX - OZ.tx) * a;
    OZ.ty = p.y - OCY - (p.y - OCY - OZ.ty) * a;
    OZ.k = k2;
    engine.oDirty = true;
    place();
  }
  function panBy(dx: number, dy: number) {
    const m = n.svg.getScreenCTM(),
      s = m && m.a ? 1 / m.a : 1;
    OZ.tx += dx * s;
    OZ.ty += dy * s;
    place();
  }
  function resetZoom() {
    Object.assign(OZ, { k: 1, tx: 0, ty: 0 });
    engine.oDirty = true;
    place();
  }
  /* nearest visible orbit to a screen point, within ORB.hitPx; checked in JS instead of adding thousands of hit paths */
  function hit(cx: number, cy: number) {
    const m = n.svg.getScreenCTM();
    if (!m) return -1;
    const p = point(cx, cy),
      ax = (p.x - OCX - OZ.tx) / auPx(),
      ay = -(p.y - OCY - OZ.ty) / auPx();
    const lim = ORB.hitPx / (m.a * auPx());
    let best = -1,
      bd = lim * lim;
    const { ev, orbIdx } = st().data.set;
    for (const i of orbIdx) {
      if (engine.marks.orbOn[i] !== 1) continue;
      const pts = ev[i].orb!.pts,
        len = pts.length,
        closed = len > 4;
      for (let k = 0; k < len; k += 2) {
        const k2 = (k + 2) % len;
        if (!closed && k2 === 0) break;
        const x1 = pts[k],
          y1 = pts[k + 1],
          x2 = pts[k2],
          y2 = pts[k2 + 1],
          dx = x2 - x1,
          dy = y2 - y1,
          L = dx * dx + dy * dy;
        const t = L ? clamp(((ax - x1) * dx + (ay - y1) * dy) / L, 0, 1) : 0,
          ex = x1 + t * dx - ax,
          ey = y1 + t * dy - ay,
          d = ex * ex + ey * ey;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    }
    return best;
  }
  let cur = -1;
  function highlight(i: number) {
    if (i === cur) return;
    cur = i;
    n.hi.innerHTML = i < 0 ? "" : `<use href="#orb${i}"/>`;
    /* the orbit paths are redrawn with each dataset, so look the group up */
    n.svg.querySelector("#orbs")?.classList.toggle("dim", i >= 0);
  }
  /* objects due to arrive within the approach window, drawn along their orbits */
  function frame() {
    const s = st(),
      pb = engine.pb,
      { ev, orbIdx } = s.data.set,
      k = auPx() / 1000,
      eB = bounds(s.e, s.data.eDom),
      eStrict = strictHi(s.e),
      seen = new Set<number>();
    if (s.pbOn) {
      for (const i of orbIdx) {
        const e = ev[i],
          o = e.orb!;
        if (o.cls === "hyp") continue;
        const dtY = e.yr - pb.p;
        if (dtY <= 0 || dtY > ORB.approachYears) continue;
        if (!inRange(e.kt, eB, eStrict) || (s.wikiOnly && !e.notable) || (s.reliableOnly && !e.rel))
          continue;
        seen.add(i);
        let a = engine.approach.get(i);
        if (!a) {
          const g = document.createElementNS(NS, "g");
          g.setAttribute("class", "appr " + o.cls);
          g.innerHTML = '<polyline class="tail"/><circle class="obj"/>';
          fxLayers.oFx?.appendChild(g);
          a = { g, tail: g.firstChild as SVGPolylineElement, dot: g.lastChild as SVGCircleElement };
          engine.approach.set(i, a);
        }
        const days = -dtY * 365.25,
          pts: string[] = [];
        for (let j = 0; j <= ORB.tailSteps; j++) {
          const r = orbitPosAt(o, days - (j * ORB.tailDays) / ORB.tailSteps);
          pts.push((r[0] * 1000).toFixed(0) + "," + (-r[1] * 1000).toFixed(0));
        }
        a.tail.setAttribute("points", pts.join(" "));
        const p0 = pts[0].split(",");
        a.dot.setAttribute("cx", p0[0]);
        a.dot.setAttribute("cy", p0[1]);
        a.dot.setAttribute("r", (3.2 / k).toFixed(1));
      }
    }
    engine.approach.forEach((a, i) => {
      if (!seen.has(i)) {
        a.g.remove();
        engine.approach.delete(i);
      }
    });
    place();
  }
  return {
    place,
    frame,
    zoomAt,
    panBy,
    resetZoom,
    hit,
    highlight,
    zoomRange: (): [number, number, number] => [ORB.minZoom, ORB.maxZoom, OZ.k],
  };
}
export type OrbitRenderer = ReturnType<typeof createOrbitRenderer>;
