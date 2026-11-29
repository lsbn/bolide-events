/* a dual-handle slider with a histogram, ticks and preset buttons; positions come from the snapshot, which
   follows the playhead during playback */
import clsx from "clsx";
import { useMemo, useState } from "react";

import { NARROW, useMediaQuery } from "../hooks/useMediaQuery.ts";
import { SLIDER_MAX } from "../lib/constants.ts";
import { clamp } from "../lib/math.ts";
import { setHandle, setPreset } from "../state/actions.ts";
import { useSettings } from "../state/settings.ts";
import { useSnapshot } from "../state/snapshot.ts";
import { Rich } from "./Rich.tsx";

type Key = "e" | "t";
const TEXT: Record<Key, { title: string; lo: string; hi: string }> = {
  e: { title: "Impact energy", lo: "Minimum impact energy", hi: "Maximum impact energy" },
  t: { title: "Time window", lo: "Start of time window", hi: "End of time window" },
};

export function RangeSlider({ k }: { k: Key }) {
  const data = useSettings((s) => s.data);
  const r = useSnapshot((s) => s[k]);
  const narrow = useMediaQuery(NARROW);
  /* the handle last touched stays on top, so overlapping handles can both be reached */
  const [top, setTop] = useState<"lo" | "hi" | null>(null);
  const d = k === "e" ? data.eDom : data.tDom,
    presets = k === "e" ? data.ePresets : data.tPresets;
  /* bar heights are relative to the fullest bin over all events */
  const max = useMemo(() => {
    const all = new Array(d.bins).fill(0);
    data.set.ev.forEach((e) => all[clamp(d.binOf(e), 0, d.bins - 1)]++);
    return Math.max(1, ...all);
  }, [d, data.set]);
  const t = TEXT[k];
  const input = (h: "lo" | "hi") => (
    <input
      type="range"
      id={k + (h === "lo" ? "Lo" : "Hi")}
      min="0"
      max={SLIDER_MAX}
      value={h === "lo" ? r.a : r.b}
      aria-label={h === "lo" ? t.lo : t.hi}
      aria-valuetext={h === "lo" ? r.valueText[0] : r.valueText[1]}
      style={top ? { zIndex: top === h ? 2 : 1 } : undefined}
      onPointerDown={() => setTop(h)}
      onChange={(ev) => setHandle(k, h, +ev.target.value)}
    />
  );
  return (
    <section className="ctl" aria-labelledby={k + "h"}>
      <div className="ctlhead">
        <h2 id={k + "h"}>{t.title}</h2>
        <div className="readout" id={k + "Read"}>
          <Rich text={r.readout} />
        </div>
      </div>
      <div className={clsx("hist", k === "t" && "t")} id={k + "Hist"} aria-hidden="true">
        {Array.from({ length: d.bins }, (_, i) => {
          const c = r.counts[i] ?? 0,
            m = d.binCenter(i);
          return (
            <i
              key={i}
              className={m >= r.lo && m <= r.hi ? "on" : undefined}
              style={{ height: c ? Math.max(5, Math.sqrt(c / max) * 100).toFixed(1) + "%" : "0" }}
            ></i>
          );
        })}
      </div>
      <div className="range">
        <div className="rail"></div>
        <div
          className="fill"
          id={k + "Fill"}
          style={
            {
              "--a": String(r.a / SLIDER_MAX),
              "--b": String(r.b / SLIDER_MAX),
            } as React.CSSProperties
          }
        ></div>
        {input("lo")}
        {input("hi")}
      </div>
      <div className="ticks" id={k + "Ticks"}>
        {d.ticks.map((tk) => (
          <span
            key={tk.label}
            style={{ left: `${tk.at * 100}%`, display: tk.minor && narrow ? "none" : undefined }}
            className={tk.minor ? "mn" : ""}
          >
            {tk.label}
          </span>
        ))}
      </div>
      <div className="presets" id={k + "Pre"}>
        {presets.map((p, i) => (
          <button
            key={p.label}
            type="button"
            aria-pressed={r.presetPressed[i] ?? false}
            onClick={() => setPreset(k, i)}
          >
            {p.label}
          </button>
        ))}
      </div>
    </section>
  );
}
