import { Fragment } from "react";

import { HINT } from "../lib/constants.ts";
import { fmtKt } from "../lib/format.ts";
import { discR } from "../lib/geo.ts";
import { useSettings } from "../state/settings.ts";
import { useViewport } from "../state/viewport.ts";

/* reference discs at their size on screen */
function SizeLegend() {
  const scale = useSettings((s) => s.discScale),
    px = useViewport((s) => s.mapPx);
  const ks = scale === "log" ? [0.1, 1, 10, 100] : [1, 10, 100];
  return (
    <span id="sizeLeg">
      {ks.map((k, j) => {
        const d = Math.max(3, Math.round(discR(k, scale) * 2 * px));
        return (
          <Fragment key={k}>
            {j > 0 && " "}
            <span style={{ whiteSpace: "nowrap" }}>
              <i style={{ width: d, height: d, border: "1.5px solid var(--mute)" }}></i>
              {`${fmtKt(k)} kt`}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

export function MapLegend() {
  const view = useSettings((s) => s.view);
  return (
    <div className="legend">
      <span>
        <i style={{ width: 12, height: 12, background: "var(--day)" }}></i>Daytime
      </span>
      <span>
        <i style={{ width: 12, height: 12, background: "var(--night)" }}></i>Night-time
      </span>
      <SizeLegend />
      <span>
        <i style={{ width: 12, height: 12, border: "1.5px solid var(--ink)" }}></i>Has a Wikipedia
        article: click to open
      </span>
      <span id="mapHint">{HINT[view]}</span>
    </div>
  );
}

export function OrbitLegend() {
  return (
    <div className="legend olegend">
      <span>
        <i className="sw-l apollo"></i>Apollo: crosses Earth’s orbit from outside
      </span>
      <span>
        <i className="sw-l aten"></i>Aten: orbit mostly inside Earth’s
      </span>
      <span>
        <i className="sw-l jfc"></i>Jupiter-family-like (Tisserand &lt; 3)
      </span>
      <span>
        <i className="sw-l hyp dash"></i>Unbound: likely a measurement error
      </span>
      <span>
        <i className="sw-l earth"></i>Earth’s orbit; dots mark where Earth was at each impact
      </span>
      <span>Scroll or pinch to zoom; drag to pan; point at an orbit for details</span>
    </div>
  );
}

export function FreqLegend() {
  return (
    <div className="legend olegend">
      <span>
        <i className="sw-l" style={{ "--c": "var(--night)" } as React.CSSProperties}></i>Observed:
        shown events at least this large, per year
      </span>
      <span>
        <i className="sw-l" style={{ "--c": "var(--day)" } as React.CSSProperties}></i>Power law
        fitted to the shown events (dotted beyond the largest)
      </span>
      <span>
        <i className="sw-l dash" style={{ "--c": "var(--mute)" } as React.CSSProperties}></i>Brown
        et al. 2002: N = 3.7 E<sup>−0.9</sup> a year
      </span>
      <span>
        <i
          style={{ width: 10, height: 10, border: "1.5px solid var(--ink)", borderRadius: "50%" }}
        ></i>
        Has a Wikipedia article
      </span>
      <span>Point at the chart to read the rates</span>
    </div>
  );
}
