import { DataPanel } from "./components/DataPanel.tsx";
import { FreqChart } from "./components/freq/FreqChart.tsx";
import { FreqPanel } from "./components/freq/FreqPanel.tsx";
import { Header } from "./components/Header.tsx";
import { FreqLegend, MapLegend, OrbitLegend } from "./components/Legends.tsx";
import { MapView } from "./components/map/MapView.tsx";
import { Credits, Notes } from "./components/Notes.tsx";
import { MapOptions, OrbitOptions } from "./components/Options.tsx";
import { OrbitView, SkyChart } from "./components/orbit/OrbitView.tsx";
import { PlaybackBar } from "./components/PlaybackBar.tsx";
import { RangeSlider } from "./components/RangeSlider.tsx";
import { Tabs } from "./components/Tabs.tsx";
import { STEP, useAnimationStep } from "./hooks/loop.ts";
import { useEscapeHidesTip } from "./hooks/tooltip.ts";
import { useSettings } from "./state/settings.ts";
import { playbackStep } from "./state/steps.ts";

export default function App() {
  const tab = useSettings((s) => s.tab);
  useEscapeHidesTip();
  useAnimationStep(playbackStep, STEP.playback);
  return (
    <main className="band">
      <Header />
      <Tabs />
      <MapView />
      <OrbitView />
      <FreqChart />
      <PlaybackBar />
      <div data-tab="map" hidden={tab !== "map"}>
        <MapLegend />
        <MapOptions />
      </div>
      <div data-tab="orb" hidden={tab !== "orb"}>
        <OrbitLegend />
        <OrbitOptions />
        <SkyChart />
      </div>
      <div data-tab="freq" hidden={tab !== "freq"}>
        <FreqLegend />
        <FreqPanel />
      </div>
      <div className="ctls">
        <RangeSlider k="e" />
        <RangeSlider k="t" />
      </div>
      <DataPanel />
      <footer className="src" aria-labelledby="notesH">
        <Notes />
        <Credits />
      </footer>
    </main>
  );
}
