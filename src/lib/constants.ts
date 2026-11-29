export const BUILT_PULLED = "28 Nov 2026";
export const STORE_KEY = "bolide-data-v1";
export const API = "https://ssd-api.jpl.nasa.gov/fireball.api?req-loc=true&vel-comp=true";

export const W = 1000; /* map viewBox width; height follows the projection */
export const SLIDER_MAX = 1000; /* slider resolution */
export const MIN_GAP = 8; /* minimum gap between a slider's two handles */
export const ENERGY = { min: 0.04, maxAtLeast: 500, headroom: 1.15, bins: 44 }; /* kilotons */
export const YEARS = { startAtMost: 1988, endAtLeast: 2027, tickEvery: 5, labelEvery: 10 };
export const DISC = { logBase: 1.6, logPerDecade: 2.6, linPerSqrtKt: 2.62, linMin: 1, tgDot: 2.2 };
export const ZOOM = {
  flatMax: 24,
  globeMax: 12,
  button: 1.6,
  dblclick: 2,
  wheel: 0.0022,
  wheelPinch: 0.01,
};
export const CLICK_SLOP = 4; /* px a press may move and still count as a click */
export const SPIN_DEG_PER_MS = 0.008;
export const MOVE_MS = 160;
export const ANNOUNCE_MS = 700;
/* simplification while the globe moves */
export const GLOBE_DETAIL = [
  { belowZoom: 2.5, tol: 1.5 },
  { belowZoom: 6, tol: 0.5 },
];
export const PLAY = { yearsPerSec: 0.5, trail: 1, keepDim: 0.45, slowTo: 0.25, slowMs: 2500 };
export const FX = {
  ringBase: 12,
  ringPerDecade: 7,
  ringStaggerMs: 300,
  ringMs: 1500,
  popMs: 420,
  labelMs: 3800,
  rings: (kt: number) => (kt >= 100 ? 3 : kt >= 10 ? 2 : 1),
};
export const TUNGUSKA = { ds: "1908-06-30 00:14:00", lat: 60.903, lon: 101.91, kt: 12000 };
export const HINT = {
  map: "Scroll or pinch to zoom; drag to pan",
  globe:
    "Scroll or pinch to zoom; drag to turn the globe; spinning pauses while your pointer is over it",
};

export const ORB = {
  auUnits: 80,
  minZoom: 0.55,
  maxZoom: 20,
  approachYears: 0.35,
  tailDays: 36,
  tailSteps: 12,
  ptsPerOrbit: 96,
  reliableFrom: "2017-10-01",
  reliableKt: 0.45,
  hitPx: 7,
};
export type OrbClass = "apollo" | "aten" | "jfc" | "hyp";
export const ORB_CLASS: Record<OrbClass, { label: string }> = {
  apollo: { label: "Apollo: crosses Earth’s orbit from outside" },
  aten: { label: "Aten: orbit mostly inside Earth’s" },
  jfc: { label: "Jupiter-family-like (Tisserand < 3)" },
  hyp: { label: "Unbound: likely a measurement error" },
};
export const SKY = { w: 1000, h: 380 };

export const FREQ = {
  xMin: 0.03,
  xMax: 3e4,
  yMin: 1e-4,
  yMax: 100,
  fitMin: 0.5,
  fitN: 10,
  minSpan: 1 / 52,
  dotHitPx: 14,
  keyStep: 0.05,
  /* Brown et al. 2002: N(≥E) = 3.7 E^-0.9 impacts a year, E in kt */
  brownA: 3.7,
  brownB: 0.9,
  marks: [
    { kt: 15, label: "Hiroshima" },
    { kt: 440, label: "Chelyabinsk" },
    { kt: 12000, label: "Tunguska" },
  ],
  xTicks: [0.1, 1, 10, 100, 1000, 10000],
  yTicks: [100, 10, 1, 0.1, 0.01, 0.001, 0.0001],
  table: [0.1, 0.3, 1, 3, 10, 30, 100, 440, 1000, 12000],
};

/* a Wikipedia page, in English unless a language code is given */
export type Wiki = string | [lang: string, page: string];
export type Notable = { wiki: Wiki; label: string };

/* events with their own Wikipedia article, keyed by UTC date and minute */
export const NOTABLE: Record<string, Notable> = {
  "1994-06-15 00:02": { wiki: "St-Robert_meteorite", label: "St-Robert meteorite, 1994" },
  "2000-01-18 16:43": { wiki: "Tagish_Lake_(meteorite)", label: "Tagish Lake meteorite, 2000" },
  "2000-05-06 11:51": { wiki: "Morávka_meteorite", label: "Morávka meteorite, 2000" },
  "2002-06-06 04:28": {
    wiki: "Eastern_Mediterranean_event",
    label: "Eastern Mediterranean event, 2002",
  },
  "2002-09-24 16:48": { wiki: "Bodaybo#Vitim_event", label: "Vitim event, 2002" },
  "2003-03-27 05:50": { wiki: "Park_Forest_(meteorite)", label: "Park Forest meteorite, 2003" },
  "2006-06-07 00:06": {
    wiki: ["no", "Meteorittnedslag_i_Troms_7._juni_2006"],
    label: "Troms bolide, 2006",
  },
  "2008-10-07 02:45": { wiki: "2008_TC3", label: "2008 TC3" },
  "2008-11-21 00:26": { wiki: "Buzzard_Coulee_meteorite", label: "Buzzard Coulee meteorite, 2008" },
  "2009-10-08 02:57": { wiki: "2009_Sulawesi_superbolide", label: "Sulawesi superbolide, 2009" },
  "2013-02-15 03:20": { wiki: "Chelyabinsk_meteor", label: "Chelyabinsk meteor, 2013" },
  "2015-09-07 01:41": { wiki: "2015_Thailand_bolide", label: "Thailand bolide, 2015" },
  "2018-06-02 16:44": { wiki: "2018_LA", label: "2018 LA" },
  "2018-12-18 23:48": { wiki: "Kamchatka_meteor", label: "Kamchatka (Bering Sea) meteor, 2018" },
  "2019-02-01 18:17": { wiki: "Viñales_meteorite", label: "Viñales meteorite, 2019" },
  "2019-06-22 21:25": { wiki: "2019_MO", label: "2019 MO" },
  "2019-09-12 12:49": { wiki: ["de", "Flensburg_(Meteorit)"], label: "Flensburg meteorite, 2019" },
  "2020-02-28 09:30": {
    wiki: ["hr", "Superbolid_nad_Hrvatskom_2020."],
    label: "Croatia–Slovenia superbolide, 2020",
  },
  "2020-12-22 23:23": { wiki: "2020_China_bolide", label: "China bolide, 2020" },
  "2022-03-11 21:22": { wiki: "2022_EB5", label: "2022 EB5" },
  "2024-09-04 16:39": { wiki: "2024_RW1", label: "2024 RW1" },
  "2024-10-22 10:54": { wiki: "2024_UQ", label: "2024 UQ" },
};
export const notableOf = (ds: string): Notable | undefined => NOTABLE[ds.slice(0, 16)];
