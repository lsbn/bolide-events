import { useSettings } from "../state/settings.ts";
import { useSnapshot } from "../state/snapshot.ts";
import { Segmented, Toggle } from "./controls.tsx";

const set = useSettings.setState;

export function MapOptions() {
  const view = useSettings((s) => s.view),
    spin = useSettings((s) => s.spin),
    scale = useSettings((s) => s.discScale),
    tunguska = useSettings((s) => s.tunguska),
    wikiOnly = useSettings((s) => s.wikiOnly);
  return (
    <div className="opts">
      <Segmented
        id="viewSeg"
        label="Map view"
        title="View"
        value={view}
        onChange={(v) => set({ view: v })}
        options={[
          { value: "map", label: "Flat map" },
          { value: "globe", label: "Globe" },
        ]}
      />
      <Toggle
        id="spin"
        label="Spin"
        on={spin}
        hidden={view !== "globe"}
        onChange={(v) => set({ spin: v })}
      />
      <Segmented
        id="scale"
        label="Disc size scale"
        title="Disc size"
        value={scale}
        onChange={(v) => set({ discScale: v })}
        options={[
          { value: "log", label: "Logarithmic" },
          { value: "lin", label: "Linear" },
        ]}
      />
      <Toggle
        id="tung"
        label="Tunguska, 1908"
        on={tunguska}
        onChange={(v) => set({ tunguska: v })}
      />
      <Toggle
        id="wonly"
        label="Only events with a Wikipedia article"
        on={wikiOnly}
        onChange={(v) => set({ wikiOnly: v })}
      />
    </div>
  );
}

export function OrbitOptions() {
  const reliable = useSettings((s) => s.reliableOnly);
  const nOrb = useSnapshot((s) => s.nOrb),
    nOrbAll = useSnapshot((s) => s.nOrbAll);
  return (
    <div className="opts">
      <p className="ocount">
        <b id="orbCount">{`${nOrb.toLocaleString("en")} orbit${nOrb === 1 ? "" : "s"} shown`}</b>{" "}
        <span id="orbOf">
          {reliable
            ? `of ${nOrbAll.toLocaleString("en")} shown events with a measured direction; ${(nOrbAll - nOrb).toLocaleString("en")} measured before late 2017 and under 0.45 kt are hidden as unreliable`
            : `of ${nOrbAll.toLocaleString("en")} shown events with a measured direction, including less reliable ones measured before late 2017`}
        </span>
      </p>
      <Toggle
        id="reliable"
        label="Only well-measured orbits"
        on={reliable}
        onChange={(v) => set({ reliableOnly: v })}
      />
    </div>
  );
}
