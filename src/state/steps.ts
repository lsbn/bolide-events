/* the loop steps that only need state: turning the globe, and moving the playhead */
import { PLAY, SPIN_DEG_PER_MS } from "../lib/constants.ts";
import { pbAdvanced } from "./actions.ts";
import { engine } from "./engine.ts";
import { bounds, inRange, strictHi } from "./range.ts";
import { useSettings } from "./settings.ts";

/* whether the globe turns: only in view, and not while the viewer points at it, holds it or has pinned a tooltip */
export function spinStep(t: number, dt: number, pinned: boolean) {
  const s = useSettings.getState();
  const spinning =
    s.tab === "map" &&
    s.view === "globe" &&
    s.spin &&
    !engine.hovering &&
    !engine.mapHeld() &&
    !pinned;
  if (spinning) {
    engine.rot = [engine.rot[0] + dt * SPIN_DEG_PER_MS, engine.rot[1], 0];
    engine.draw.lastMove = t;
    engine.draw.dirty = true;
  }
  return spinning;
}

/* advances the playhead, slowing briefly at events with a Wikipedia article, and starts each arrival's effects */
export function playbackStep(now: number, dt: number) {
  const s = useSettings.getState(),
    pb = engine.pb,
    { ev, byYr } = s.data.set;
  if (!ev.length) return false;
  if (s.pbOn && s.pbPlaying) {
    const mul = PLAY.slowTo + (1 - PLAY.slowTo) * Math.min(1, (now - pb.slowAt) / PLAY.slowMs),
      prev = pb.p;
    pb.p = Math.min(pb.B, pb.p + (dt / 1000) * PLAY.yearsPerSec * s.speed * mul);
    const eB = bounds(s.e, s.data.eDom),
      eStrict = strictHi(s.e);
    let ci = pb.ci;
    while (ci < byYr.length && ev[byYr[ci]].yr <= pb.p) {
      const i = byYr[ci],
        e = ev[i];
      if (e.yr > prev && inRange(e.kt, eB, eStrict) && (!s.wikiOnly || e.notable)) {
        engine.hooks.spawn(e, i, now);
        if (e.notable) pb.slowAt = now;
      }
      ci++;
    }
    pb.ci = ci;
    pbAdvanced();
  }
  const after = useSettings.getState();
  if (after.tab === "orb" && (after.pbOn || engine.approach.size)) engine.hooks.orbFrame();
  return after.pbPlaying || engine.approach.size > 0;
}
