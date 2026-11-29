import { pbExit, pbPause, pbStart } from "../state/actions.ts";
import { type Tab, useSettings } from "../state/settings.ts";
import { useSnapshot } from "../state/snapshot.ts";
import { Segmented } from "./controls.tsx";

export function PlaybackBar() {
  const on = useSettings((s) => s.pbOn),
    playing = useSettings((s) => s.pbPlaying),
    speed = useSettings((s) => s.speed),
    mode = useSettings((s) => s.mode);
  const ended = useSnapshot((s) => s.pbEnded);
  return (
    <div className="pbar" role="group" aria-label="Playback">
      <button
        type="button"
        className="play"
        id="pbPlay"
        aria-label={
          playing ? "Pause playback" : ended ? "Replay from the start" : "Play through time"
        }
        onClick={() => (playing ? pbPause() : pbStart())}
      >
        {playing ? "❚❚ Pause" : ended ? "↻ Replay" : on ? "▶ Resume" : "▶ Play"}
      </button>
      <button
        type="button"
        className="stop"
        id="pbStop"
        aria-label="Stop and restore the time window"
        title="Stop"
        hidden={!on}
        onClick={() => pbExit(true)}
      >
        ■
      </button>
      <Segmented
        id="pbSpeed"
        label="Playback speed"
        title="Speed"
        value={speed}
        onChange={(v) => useSettings.setState({ speed: v })}
        options={[
          { value: 0.5, label: "½×" },
          { value: 1, label: "1×" },
          { value: 2, label: "2×" },
          { value: 4, label: "4×" },
        ]}
      />
      <Segmented
        id="pbMode"
        label="Past events during playback"
        title="Past events"
        value={mode}
        onChange={(v) => useSettings.setState({ mode: v })}
        options={[
          { value: "keep", label: "Remain" },
          { value: "fade", label: "Fade out" },
        ]}
      />
    </div>
  );
}

/* the playhead's month, shown over whichever view is open (one element, like the tooltip) */
export function PlaybackDate({ tab }: { tab: Tab }) {
  const on = useSettings((s) => s.pbOn),
    current = useSettings((s) => s.tab),
    date = useSnapshot((s) => s.pbDate);
  if (current !== tab) return null;
  return (
    <div className="pbdate" id="pbDate" hidden={!on} aria-live="off">
      {date}
    </div>
  );
}
