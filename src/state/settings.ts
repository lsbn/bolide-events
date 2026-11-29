/* what the viewer has chosen; components read it through selectors */
import builtin from "virtual:fireballs";
import { create } from "zustand";

import { matches, REDUCED_MOTION } from "../hooks/useMediaQuery.ts";
import { buildDataset, BUILTIN_META, type Dataset, type Meta, type Row } from "../lib/data.ts";
import { type Domain, energyDomain, timeDomain } from "../lib/domains.ts";
import { E_PRESETS, FULL, type Preset, presetsFor, type RangeState, T_PRESETS } from "./range.ts";

export type Tab = "map" | "orb" | "freq";
export type MapView = "map" | "globe";
export type DiscScale = "log" | "lin";
export type PlayMode = "keep" | "fade";

/* the dataset and everything derived from it that the controls need */
export type Data = {
  /* changes with every dataset, so views that draw it can start afresh */
  id: number;
  rows: Row[];
  meta: Meta;
  set: Dataset;
  eDom: Domain;
  tDom: Domain;
  ePresets: Preset[];
  tPresets: Preset[];
};
let dataSeq = 0;
export function makeData(rows: Row[], meta: Meta): Data {
  const set = buildDataset(rows),
    eDom = energyDomain(set.big.kt),
    tDom = timeDomain(set.first, set.last);
  return {
    id: ++dataSeq,
    rows,
    meta,
    set,
    eDom,
    tDom,
    ePresets: presetsFor(E_PRESETS, eDom),
    tPresets: presetsFor(T_PRESETS, tDom),
  };
}

export type Settings = {
  tab: Tab;
  view: MapView;
  discScale: DiscScale;
  tunguska: boolean;
  wikiOnly: boolean;
  spin: boolean;
  reliableOnly: boolean;
  e: RangeState;
  t: RangeState;
  speed: number;
  mode: PlayMode;
  pbOn: boolean;
  pbPlaying: boolean;
  data: Data;
};

export const initialSettings = (data = makeData(builtin, BUILTIN_META)): Settings => ({
  tab: "map",
  view: "map",
  discScale: "log",
  tunguska: false,
  wikiOnly: false,
  spin: !matches(REDUCED_MOTION),
  reliableOnly: true,
  e: FULL,
  t: FULL,
  speed: 1,
  mode: "keep",
  pbOn: false,
  pbPlaying: false,
  data,
});

export const useSettings = create<Settings>()(() => initialSettings());
