/* changes that touch both the settings and the engine */
import type { Meta, Row } from "../lib/data.ts";
import { clamp } from "../lib/math.ts";
import { engine, resetEngineFor } from "./engine.ts";
import { filterPass, playbackWindow } from "./filter.ts";
import { applyPreset, FULL, type Handle, moveHandle, openHi, openLo } from "./range.ts";
import { makeData, useSettings } from "./settings.ts";

type RangeKey = "e" | "t";
const get = useSettings.getState,
  set = useSettings.setState;

/* cursor into byYr: index of the first event later than year y */
export function seek(y: number) {
  const { ev, byYr } = get().data.set;
  let lo = 0,
    hi = byYr.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (ev[byYr[m]].yr <= y) lo = m + 1;
    else hi = m;
  }
  engine.pb.ci = lo;
}

/* a handle moved: during playback the right time handle scrubs the playhead and the left one ends playback */
export function setHandle(key: RangeKey, handle: Handle, v: number) {
  const s = get();
  if (key === "t" && s.pbOn) {
    if (handle === "hi") {
      const pb = engine.pb;
      pb.p = clamp(s.data.tDom.fromVal(v), pb.A, pb.B);
      engine.hooks.clearFx();
      seek(pb.p);
      if (s.pbPlaying) set({ pbPlaying: false });
      else filterPass();
      return;
    }
    pbExit(false);
  }
  set({ [key]: moveHandle(get()[key], handle, v) });
}

export function setPreset(key: RangeKey, index: number) {
  if (key === "t") pbExit(false);
  const d = get().data;
  set({ [key]: applyPreset((key === "e" ? d.ePresets : d.tPresets)[index]) });
}

/* a continuous playhead in data years; past events remain (dimming) or fade out */
export function pbStart() {
  const s = get(),
    pb = engine.pb,
    { set: ds, tDom } = s.data;
  if (!s.pbOn) {
    pb.A = openLo(s.t) ? ds.first.yr : tDom.fromVal(s.t.a);
    pb.B = openHi(s.t) ? ds.last.yr + 0.001 : tDom.fromVal(s.t.b);
    pb.p = pb.A;
    engine.hooks.hideTip();
    seek(pb.A);
  } else if (pb.p >= pb.B) {
    pb.p = pb.A;
    engine.hooks.clearFx();
    seek(pb.A);
  }
  set({ pbOn: true, pbPlaying: true });
  engine.hooks.wake();
}
export const pbPause = () => set({ pbPlaying: false });
/* the playhead moved (called by the animation loop): one filter pass, and stop at the end */
export function pbAdvanced() {
  if (engine.pb.p >= engine.pb.B) set({ pbPlaying: false });
  else filterPass();
}
/* restore puts the time window back as it was; otherwise it stays where playback left it */
export function pbExit(restore: boolean) {
  const s = get();
  if (!s.pbOn) return;
  const t = restore ? s.t : playbackWindow(s).pos;
  engine.hooks.clearFx();
  set({ pbOn: false, pbPlaying: false, t });
  engine.hooks.orbFrame();
}

/* rebuilds only what depends on the data; controls and view state stay as they are */
export function setData(rows: Row[], meta: Meta) {
  pbExit(false);
  engine.hooks.hideTip();
  engine.hooks.clearFx();
  const data = makeData(rows, meta);
  resetEngineFor(data.set);
  engine.approach.clear();
  set({ data, e: FULL, t: FULL });
  engine.hooks.wake();
}
