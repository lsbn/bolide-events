import { useLayoutEffect, useRef } from "react";

import { useGestures } from "../../hooks/gestures.ts";
import { tip, type TipOwner } from "../../hooks/tooltip.ts";
import { ENERGY, SKY, W, ZOOM } from "../../lib/constants.ts";
import { n1 } from "../../lib/format.ts";
import { H } from "../../lib/geo.ts";
import { planetOrbit, PLANETS, ptsPath } from "../../lib/orbits.ts";
import { engine } from "../../state/engine.ts";
import { refreshMarks } from "../../state/filter.ts";
import { useSettings } from "../../state/settings.ts";
import { useSnapshot } from "../../state/snapshot.ts";
import { fxLayers } from "../effects.ts";
import { PlaybackDate } from "../PlaybackBar.tsx";
import { OrbitTip } from "../tips.tsx";
import { Tooltip } from "../Tooltip.tsx";
import { createOrbitRenderer, type OrbitNodes, type OrbitRenderer } from "./orbitRenderer.ts";

/* shared with the arrival-direction chart, which shows the same tooltip */
const orbit: { r: OrbitRenderer | null } = { r: null };
function showOrbitTip(owner: TipOwner, i: number, cx: number, cy: number) {
  const e = useSettings.getState().data.set.ev[i];
  tip.show(owner, "orb" + i, <OrbitTip e={e} />, cx, cy, {
    clear: () => orbit.r?.highlight(-1),
    stillShown: () => engine.marks.orbOn[i] === 1,
  });
  orbit.r?.highlight(i);
}

/* static layers: 1-AU grid and planet orbits (drawn in thousandths of an AU) */
const GRID = [1, 2, 3, 4, 5].map((r) => <circle key={r} className="ogrid" r={r * 1000} />);
const PLANET_ORBITS = PLANETS.map((pl) => (
  <path
    key={pl.name}
    className={`plorb${pl.earth ? " earth" : ""}${pl.name === "Jupiter" ? " jup" : ""}`}
    d={ptsPath(planetOrbit(pl), true)}
  />
));

/* one path per orbit and an arrival marker on Earth's orbit, largest first; drawn once per dataset */
function OrbitPaths() {
  const set = useSettings((s) => s.data.set);
  const orbs = useRef<SVGGElement>(null),
    imp = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const paths: SVGElement[] = [],
      dots: SVGElement[] = [];
    [...orbs.current!.children].forEach((p, k) => (paths[set.orbIdx[k]] = p as SVGElement));
    [...imp.current!.children].forEach((p, k) => (dots[set.orbIdx[k]] = p as SVGElement));
    engine.nodes.orbPaths = paths;
    engine.nodes.impDots = dots;
    engine.oDirty = true;
    refreshMarks();
  }, [set]);
  return (
    <>
      <g id="orbs" ref={orbs}>
        {set.orbIdx.map((i) => {
          const o = set.ev[i].orb!;
          return (
            <path
              key={i}
              className={`orb ${o.cls}`}
              id={`orb${i}`}
              d={ptsPath(o.pts, o.cls !== "hyp")}
            />
          );
        })}
      </g>
      <g id="oImp" ref={imp}>
        {set.orbIdx.map((i) => {
          const o = set.ev[i].orb!;
          return (
            <circle
              key={i}
              className={`imp ${o.cls}`}
              cx={(o.rE[0] * 1000).toFixed(0)}
              cy={(-o.rE[1] * 1000).toFixed(0)}
              r="1"
            />
          );
        })}
      </g>
    </>
  );
}

export function OrbitView() {
  const tab = useSettings((s) => s.tab),
    dataId = useSettings((s) => s.data.id);
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const el = svg.current!,
      q = (sel: string) => el.querySelector(sel),
      zb = host.current!.querySelector(".zbtns")!;
    const r = createOrbitRenderer({
      svg: el,
      zg: q("#ozg"),
      hi: q("#oHi"),
      sun: q(".sun"),
      sunLab: q("#sunLab"),
      plDots: [...q("#oPl")!.children],
      plLabs: [...el.querySelectorAll(".plab:not(#sunLab)")],
      oIn: zb.children[0],
      oOut: zb.children[1],
      oReset: zb.children[2],
    } as OrbitNodes);
    orbit.r = r;
    engine.hooks.orbFrame = r.frame;
    /* the planets follow the end of the time window */
    const off = useSnapshot.subscribe(() => {
      if (useSettings.getState().tab === "orb") r.place();
    });
    return () => {
      off();
      orbit.r = null;
      engine.hooks.orbFrame = () => {};
    };
  }, []);
  useLayoutEffect(() => {
    if (tab !== "orb") return;
    engine.oDirty = true;
    orbit.r!.place();
  }, [tab, dataId]);

  useGestures(svg, {
    canPan: () => true,
    pan: (dx, dy) => orbit.r!.panBy(dx, dy),
    zoom: (f, x, y) => orbit.r!.zoomAt(f, x, y),
    zoomRange: () => orbit.r!.zoomRange(),
    onItem: (d) => orbit.r!.hit(d.clientX, d.clientY) >= 0,
    hover: (p) => {
      const i = orbit.r!.hit(p.clientX, p.clientY);
      if (i >= 0) showOrbitTip("orbit", i, p.clientX, p.clientY);
      else if (p.pointerType === "mouse") tip.hide();
    },
    click: (p) => {
      const i = orbit.r!.hit(p.clientX, p.clientY);
      if (i >= 0) {
        showOrbitTip("orbit", i, p.clientX, p.clientY);
        tip.pin();
      } else tip.hide();
    },
  });

  return (
    <div
      className="map orbit"
      id="orbit"
      data-tab="orb"
      role="tabpanel"
      aria-labelledby="tabOrb"
      hidden={tab !== "orb"}
      ref={host}
    >
      <svg
        id="osvg"
        role="img"
        aria-label="Orbits around the Sun of the objects behind the fireballs, seen from above the plane of Earth's orbit"
        viewBox={`0 0 ${W} ${H}`}
        ref={svg}
      >
        <rect className="space" x="0" y="0" width={W} height={H} />
        <g id="ozg">
          <g id="ogrid">{GRID}</g>
          <g id="oplOrb">{PLANET_ORBITS}</g>
          <OrbitPaths key={dataId} />
          <g id="oHi"></g>
          <g id="oFx" ref={(el) => void (fxLayers.oFx = el)}></g>
          <circle className="sun" r="0.035" />
          <g id="oPl">
            {PLANETS.map((pl) => (
              <circle key={pl.name} className={`planet${pl.earth ? " earth" : ""}`} r="1" />
            ))}
          </g>
        </g>
        <g id="oLabs">
          {PLANETS.map((pl) => (
            <text key={pl.name} className={`plab${pl.earth ? " earth" : ""}`}>
              {pl.name}
            </text>
          ))}
          <text className="plab" id="sunLab">
            Sun
          </text>
        </g>
      </svg>
      <div className="zbtns">
        <button
          type="button"
          id="oIn"
          aria-label="Zoom in"
          onClick={() => orbit.r!.zoomAt(ZOOM.button)}
        >
          +
        </button>
        <button
          type="button"
          id="oOut"
          aria-label="Zoom out"
          onClick={() => orbit.r!.zoomAt(1 / ZOOM.button)}
        >
          −
        </button>
        <button
          type="button"
          id="oReset"
          aria-label="Reset zoom"
          title="Reset zoom"
          onClick={() => orbit.r!.resetZoom()}
        >
          ⟲
        </button>
      </div>
      <Tooltip owner="orbit" />
      <PlaybackDate tab="orb" />
    </div>
  );
}

/* ----- direction of arrival: Sun-centred ecliptic chart (apex in the middle) */
/* apex (270°) at the centre */
const skyX = (elong: number) => {
  const d = ((((elong - 270) % 360) + 540) % 360) - 180;
  return SKY.w / 2 + (d / 180) * (SKY.w / 2 - 10);
};
const skyY = (b: number) => SKY.h / 2 - (b / 90) * (SKY.h / 2 - 10);
const SKY_GRID = (() => {
  const out = [];
  for (let L = -180; L <= 180; L += 30) {
    const x = n1(SKY.w / 2 + (L / 180) * (SKY.w / 2 - 10));
    out.push(<line key={"L" + L} className="ogrid" x1={x} x2={x} y1="10" y2={SKY.h - 10} />);
  }
  for (let B = -60; B <= 60; B += 30)
    out.push(
      <line
        key={"B" + B}
        className={`ogrid${B ? "" : " ecl"}`}
        x1="10"
        x2={SKY.w - 10}
        y1={n1(skyY(B))}
        y2={n1(skyY(B))}
      />,
    );
  const lab = (el: number, t: string, anchor: "start" | "middle" | "end" = "middle") => (
    <text key={t} className="slab" x={n1(skyX(el))} y={SKY.h - 16} textAnchor={anchor}>
      {t}
    </text>
  );
  out.push(
    lab(0, "Toward the Sun", "end"),
    lab(180, "Away from the Sun"),
    lab(270, "Earth’s direction of travel"),
    lab(90.01, "Behind Earth", "start"),
  );
  return out;
})();

function SkyDots() {
  const set = useSettings((s) => s.data.set);
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const dots: SVGElement[] = [];
    [...ref.current!.children].forEach((p, k) => (dots[set.orbIdx[k]] = p as SVGElement));
    engine.nodes.skyDots = dots;
    refreshMarks();
  }, [set]);
  return (
    <g id="skyDots" ref={ref}>
      {set.orbIdx.map((i) => {
        const e = set.ev[i],
          o = e.orb!;
        return (
          <circle
            key={i}
            className={`sk ${o.cls}`}
            data-i={i}
            cx={n1(skyX(o.elong))}
            cy={n1(skyY(o.beta))}
            r={(2 + 1.4 * Math.log10(Math.max(e.kt, ENERGY.min) / ENERGY.min)).toFixed(1)}
          />
        );
      })}
    </g>
  );
}

export function SkyChart() {
  const dataId = useSettings((s) => s.data.id);
  const dot = (p: React.PointerEvent | React.MouseEvent) =>
    (p.target as Element).closest<SVGElement>(".sk");
  return (
    <section className="skybox" aria-labelledby="skyh">
      <h2 id="skyh">Direction they arrived from</h2>
      <p className="dsrc">
        Each dot is where in the sky an object came from, seen from Earth before it was pulled in by
        Earth’s gravity, measured relative to the Sun. The centre is the direction Earth is
        travelling in its orbit; up and down are north and south of the plane of Earth’s orbit.
      </p>
      <div className="skywrap" id="skywrap">
        <svg
          id="sky"
          role="img"
          aria-label="Arrival directions of the objects relative to the Sun and Earth's motion"
          viewBox={`0 0 ${SKY.w} ${SKY.h}`}
          onPointerMove={(p) => {
            if (tip.get().pinned) return;
            const c = dot(p);
            if (c) showOrbitTip("sky", +c.dataset.i!, p.clientX, p.clientY);
            else if (p.pointerType === "mouse") tip.hide();
          }}
          onPointerLeave={(p) => {
            if (!tip.get().pinned && p.pointerType === "mouse") tip.hide();
          }}
          onClick={(p) => {
            const c = dot(p);
            if (c) {
              showOrbitTip("sky", +c.dataset.i!, p.clientX, p.clientY);
              tip.pin();
            } else tip.hide();
          }}
        >
          <rect className="space" x="0" y="0" width={SKY.w} height={SKY.h} rx="6" />
          {SKY_GRID}
          <SkyDots key={dataId} />
        </svg>
        <Tooltip owner="sky" />
      </div>
    </section>
  );
}
