/* how often: cumulative frequency of impact energies, log-log. The layout is declarative and follows the width;
   the crosshair and the keyboard are handled imperatively */
import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";

import { tip } from "../../hooks/tooltip.ts";
import { useResize } from "../../hooks/useResize.ts";
import { FREQ } from "../../lib/constants.ts";
import { fmtKt, n1 } from "../../lib/format.ts";
import { brownRate, countGE, type FreqLayout, freqLayout } from "../../lib/freq.ts";
import { clamp } from "../../lib/math.ts";
import { useSettings } from "../../state/settings.ts";
import { useSnapshot } from "../../state/snapshot.ts";
import { setA, setS } from "../dom.ts";
import { PlaybackDate } from "../PlaybackBar.tsx";
import { CrossTip, FreqDotTip } from "../tips.tsx";
import { Tooltip } from "../Tooltip.tsx";
import { type FreqData, freqData, rateOf } from "./freqData.ts";

type Dot = { i: number; px: number; py: number; count: number };

function Static({ L }: { L: FreqLayout }) {
  const { X0, X1, Y0, Y1 } = L;
  return (
    <g id="fStatic">
      {L.minorX.map((x, j) => (
        <line key={"m" + j} className="fgrid minor" x1={n1(x)} x2={n1(x)} y1={Y0} y2={Y1} />
      ))}
      {L.xTicks.map((t) => (
        <Fragment key={"x" + t.E}>
          <line className="fgrid" x1={n1(t.x)} x2={n1(t.x)} y1={Y0} y2={Y1} />
          <text className="ftick" x={n1(t.x)} y={Y1 + 20} textAnchor="middle">
            {t.label}
          </text>
        </Fragment>
      ))}
      {L.yTicks.map((t) => (
        <Fragment key={"y" + t.r}>
          <line
            className={`fgrid${t.r === 1 ? " one" : ""}`}
            x1={X0}
            x2={X1}
            y1={n1(t.y)}
            y2={n1(t.y)}
          />
          <text className="ftick" x={X0 - 8} y={n1(t.y + 4.5)} textAnchor="end">
            {t.label}
          </text>
        </Fragment>
      ))}
      {L.marks.map((k) => (
        <Fragment key={k.label}>
          <line className="fmark" x1={n1(k.x)} x2={n1(k.x)} y1={Y0 - 4} y2={Y1} />
          <text className="fmlab" x={n1(k.x)} y={Y0 - 9} textAnchor="middle">
            {k.label}
          </text>
        </Fragment>
      ))}
      <line className="fax" x1={X0} x2={X1} y1={Y1} y2={Y1} />
      <line className="fax" x1={X0} x2={X0} y1={Y0} y2={Y1} />
      <text className="fttl" x={X0} y="16">
        {L.title}
      </text>
      <text className="fttl" x={n1((X0 + X1) / 2)} y={L.H - 6} textAnchor="middle">
        {L.axisTitle}
      </text>
    </g>
  );
}

/* the curves for one filter pass */
function curves(L: FreqLayout, d: FreqData, shown: { kt: number; notable?: unknown; i: number }[]) {
  const { x, y, m } = L,
    { kts, n, span, fit } = d;
  const yc = (r: number) => n1(clamp(y(r), m.t - 40, L.H + 40));
  let obs = "";
  if (n) {
    obs = `M${n1(x(kts[0]))},${yc(n / span)}`;
    for (let j = 1; j < n; j++) {
      if (kts[j] === kts[j - 1]) continue;
      obs += `H${n1(x(kts[j]))}V${yc((n - j) / span)}`;
    }
  }
  const nTop = n ? countGE(kts, kts[n - 1]) : 0;
  let fitD = "",
    fitX = "";
  if (fit) {
    const E1 = Math.max(fit.Emin, FREQ.xMin),
      E2 = kts[n - 1];
    fitD = `M${n1(x(E1))},${yc(rateOf(d, E1))}L${n1(x(E2))},${yc(rateOf(d, E2))}`;
    fitX = `M${n1(x(E2))},${yc(rateOf(d, E2))}L${n1(x(FREQ.xMax))},${yc(rateOf(d, FREQ.xMax))}`;
  }
  /* events with a Wikipedia article, as rings on the curve */
  const dots: Dot[] = [];
  for (const e of shown) {
    if (!e.notable) continue;
    const count = countGE(kts, e.kt),
      px = x(e.kt),
      py = y(count / span);
    if (py < m.t - 6 || py > L.H - m.b + 6) continue;
    dots.push({ i: e.i, px, py, count });
  }
  /* direct labels: observed after its last step; of the two lines, the higher one is labelled above it, the lower below */
  const lab = (px: number, py: number, anchor: "start" | "end", show: boolean) =>
    show ? { x: n1(px), y: n1(clamp(py, m.t + 12, L.H - m.b - 6)), anchor } : null;
  const yTop = y((nTop || 1) / span);
  const Eref = FREQ.xMax / 4,
    fy = fit ? y(rateOf(d, Eref)) : NaN,
    ry = y(brownRate(Eref)),
    fitHigher = !!fit && fy < ry,
    xr = L.W - m.r - 4;
  return {
    obs,
    end: n ? { cx: n1(x(kts[n - 1])), cy: yc(nTop / span) } : null,
    fitD,
    fitX,
    dots,
    lObs: lab(x(kts[n - 1] || 1) + 9, yTop + 4.5, "start", n > 0 && yTop > m.t && yTop < L.H - m.b),
    lRef: lab(xr, fitHigher ? ry + 18 : ry - 9, "end", true),
    lFit: lab(xr, fitHigher ? fy - 9 : fy + 18, "end", !!fit),
  };
}

export function FreqChart() {
  const tab = useSettings((s) => s.tab),
    set = useSettings((s) => s.data.set);
  const snap = useSnapshot();
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null),
    cross = useRef<SVGGElement>(null);
  const [width, setWidth] = useState(900);
  const L = useMemo(() => freqLayout(width), [width]);
  const d = freqData(snap, set);
  const c = curves(L, d, snap.shown);
  /* what the handlers read: the layout, data and dots of the last render, and the crosshair's energy */
  const live = useRef({ L, d, dots: c.dots, E: 1 });
  useLayoutEffect(() => {
    live.current = { ...live.current, L, d, dots: c.dots };
  });
  /* re-laid out when the width changes, including when the hidden tab is shown */
  useResize(svg, () => {
    const w = svg.current!.clientWidth;
    if (useSettings.getState().tab !== "freq" || !w) return;
    if (Math.abs(live.current.L.W - w) > 1) {
      tip.hide();
      setWidth(Math.round(w));
    }
  });

  /* crosshair at energy E: a hairline, a point on each curve, and one tooltip listing all three */
  function showCross(E: number, cx?: number, cy?: number, keep = false) {
    const { L, d } = live.current,
      g = cross.current!;
    E = clamp(E, FREQ.xMin, FREQ.xMax);
    live.current.E = E;
    const count = countGE(d.kts, E),
      ro = count / d.span,
      rf = d.fit && E >= d.fit.Emin ? rateOf(d, E) : NaN,
      rb = brownRate(E),
      px = L.x(E);
    setS(g, "display", "");
    const [line, pRef, pFit, pObs] = g.children as unknown as SVGElement[];
    setA(line, "x1", n1(px));
    setA(line, "x2", n1(px));
    const pt = (el: SVGElement, r: number) => {
      const ok = r > 0 && isFinite(r) && r >= FREQ.yMin && r <= FREQ.yMax;
      setS(el, "display", ok ? "" : "none");
      if (ok) {
        setA(el, "cx", n1(px));
        setA(el, "cy", n1(L.y(r)));
      }
    };
    pt(pObs, ro);
    pt(pFit, rf);
    pt(pRef, rb);
    if (keep) return;
    if (cx == null || cy == null) {
      const r = svg.current!.getBoundingClientRect(),
        s = r.width / L.W;
      cx = r.left + px * s;
      cy = r.top + L.y(clamp(isFinite(rf) ? rf : rb, FREQ.yMin, FREQ.yMax)) * s;
    }
    const fitLabel = d.fit
      ? E >= d.fit.Emin
        ? "fitted line"
        : `fitted line (starts at ${fmtKt(d.fit.Emin)} kt)`
      : "";
    tip.show(
      "freq",
      "fx" + Math.round(Math.log10(E) * 200),
      <CrossTip
        E={E}
        count={count}
        observed={ro}
        fitted={d.fit ? rf : null}
        fitLabel={fitLabel}
        brown={rb}
      />,
      cx,
      cy,
      { clear: () => setS(g, "display", "none") },
    );
  }
  /* after each pass, a crosshair that is showing follows the new curves */
  useLayoutEffect(() => {
    const g = cross.current!;
    if (g.style.display !== "none" && String(tip.get().key).startsWith("fx"))
      showCross(live.current.E, undefined, undefined, true);
  });

  const local = (p: React.PointerEvent | React.MouseEvent) => {
    const r = svg.current!.getBoundingClientRect(),
      s = live.current.L.W / r.width;
    return { x: (p.clientX - r.left) * s, y: (p.clientY - r.top) * s };
  };
  const dotAt = (q: { x: number; y: number }) => {
    let best: Dot | null = null,
      bd = FREQ.dotHitPx ** 2;
    for (const dt of live.current.dots) {
      const dd = (dt.px - q.x) ** 2 + (dt.py - q.y) ** 2;
      if (dd < bd) {
        bd = dd;
        best = dt;
      }
    }
    return best;
  };
  function point(p: React.PointerEvent | React.MouseEvent, pin: boolean) {
    const q = local(p),
      dot = dotAt(q);
    if (dot) {
      setS(cross.current!, "display", "none");
      const e = useSettings.getState().data.set.ev[dot.i];
      tip.show("freq", "fd" + e.ds, <FreqDotTip e={e} count={dot.count} />, p.clientX, p.clientY);
      if (pin) tip.pin();
      return;
    }
    if (!live.current.L.inPlot(q.x, q.y)) {
      if (!tip.get().pinned) tip.hide();
      return;
    }
    if (pin && tip.get().pinned) {
      tip.hide();
      return;
    }
    showCross(live.current.L.xInv(q.x), p.clientX, p.clientY);
  }

  return (
    <div
      className="map freq"
      id="freq"
      data-tab="freq"
      role="tabpanel"
      aria-labelledby="tabFreq"
      hidden={tab !== "freq"}
      ref={host}
    >
      <svg
        id="fsvg"
        role="img"
        tabIndex={0}
        aria-label="How often impacts of each energy happen: the number of events a year at least as large as each energy, both axes logarithmic, with a fitted power law and the Brown et al. 2002 estimate. Use the arrow keys to read values."
        viewBox={`0 0 ${L.W} ${L.H}`}
        ref={svg}
        onPointerMove={(p) => {
          if (!tip.get().pinned) point(p, false);
        }}
        onPointerDown={(p) => {
          if (p.pointerType !== "mouse" && !tip.get().pinned) point(p, false);
        }}
        onPointerLeave={(p) => {
          if (!tip.get().pinned && p.pointerType === "mouse") tip.hide();
        }}
        onClick={(p) => point(p, true)}
        onFocus={() => showCross(live.current.E)}
        onBlur={() => {
          if (!tip.get().pinned) tip.hide();
        }}
        onKeyDown={(k) => {
          const st = (
            { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 } as Record<string, number>
          )[k.key];
          if (!st) return;
          k.preventDefault();
          showCross(live.current.E * Math.pow(10, st * FREQ.keyStep * (k.shiftKey ? 5 : 1)));
        }}
      >
        <defs>
          <clipPath id="fClip">
            <rect id="fClipR" x={L.m.l} y={L.m.t} width={L.pw} height={L.ph} />
          </clipPath>
        </defs>
        <Static L={L} />
        <g clipPath="url(#fClip)">
          <path
            className="fref"
            id="fRef"
            d={`M${n1(L.x(FREQ.xMin))},${n1(L.y(brownRate(FREQ.xMin)))}L${n1(L.x(FREQ.xMax))},${n1(L.y(brownRate(FREQ.xMax)))}`}
          />
          <path className="ffit ext" id="fFitX" d={c.fitX} />
          <path className="ffit" id="fFit" d={c.fitD} />
          <path className="fobs" id="fObs" d={c.obs} />
          <circle
            className="fend"
            id="fEnd"
            r="3.5"
            cx={c.end?.cx}
            cy={c.end?.cy}
            style={{ display: c.end ? undefined : "none" }}
          />
          <g id="fDots">
            {c.dots.map((dt) => (
              <circle key={dt.i} className="fdot" cx={n1(dt.px)} cy={n1(dt.py)} r="4.5" />
            ))}
          </g>
        </g>
        <g id="fLabs">
          {(
            [
              ["fLObs", "Observed", c.lObs],
              ["fLFit", "Fitted line", c.lFit],
              ["fLRef", "Brown et al. 2002", c.lRef],
            ] as const
          ).map(([id, text, l]) => (
            <text
              key={id}
              className="fdl"
              id={id}
              x={l?.x}
              y={l?.y}
              textAnchor={l?.anchor}
              style={{ display: l ? undefined : "none" }}
            >
              {text}
            </text>
          ))}
        </g>
        <g id="fCross" style={{ display: "none" }} ref={cross}>
          <line className="fcross" id="fCrossL" y1={L.Y0} y2={L.Y1} />
          <circle
            className="fpt"
            id="fPRef"
            r="4"
            style={{ "--c": "var(--mute)" } as React.CSSProperties}
          />
          <circle
            className="fpt"
            id="fPFit"
            r="4"
            style={{ "--c": "var(--day)" } as React.CSSProperties}
          />
          <circle
            className="fpt"
            id="fPObs"
            r="4.5"
            style={{ "--c": "var(--night)" } as React.CSSProperties}
          />
        </g>
      </svg>
      <Tooltip owner="freq" />
      <PlaybackDate tab="freq" />
    </div>
  );
}
