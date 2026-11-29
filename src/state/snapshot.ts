/* the results of the last filter pass, published once per pass */
import { create } from "zustand";

import type { Ev } from "../lib/data.ts";
import type { Rich } from "../lib/format.ts";

export type RangeSnap = {
  /* positions shown on the slider (playback moves the time handles) and the bounds they mean */
  a: number;
  b: number;
  lo: number;
  hi: number;
  /* histogram: events in each bin that pass the other filters */
  counts: number[];
  readout: Rich;
  valueText: [string, string];
  presetPressed: boolean[];
};

export type Snapshot = {
  n: number;
  total: number;
  big: Ev | null;
  shown: Ev[];
  shownDesc: string;
  e: RangeSnap;
  t: RangeSnap;
  nOrb: number;
  nOrbAll: number;
  /* the label on the largest event in the record, hidden when it is filtered out or during playback */
  bigLabel: boolean;
  /* for the live region, spoken after a pause; null while playing */
  announce: string | null;
  pbDate: string;
  pbEnded: boolean;
};

const emptyRange: RangeSnap = {
  a: 0,
  b: 0,
  lo: 0,
  hi: 0,
  counts: [],
  readout: [],
  valueText: ["", ""],
  presetPressed: [],
};
export const emptySnapshot: Snapshot = {
  n: 0,
  total: 0,
  big: null,
  shown: [],
  shownDesc: "",
  e: emptyRange,
  t: emptyRange,
  nOrb: 0,
  nOrbAll: 0,
  bigLabel: false,
  announce: null,
  pbDate: "",
  pbEnded: false,
};

export const useSnapshot = create<Snapshot>()(() => emptySnapshot);
