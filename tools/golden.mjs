#!/usr/bin/env node
// Writes tests/golden/*.json from the pure sections of the old original/src/app.js, run in a node:vm context.
//   node tools/golden.mjs
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const app = read("original/src/app.js");
const rows = JSON.parse(read("data/fireballs.json"));
const apiSample = read("tests/fixtures/fireball-api.json");

function between(start, end) {
  const a = app.indexOf(start);
  const b = app.indexOf(end, a + start.length);
  if (a < 0 || b < 0 || app.indexOf(start, a + 1) >= 0)
    throw new Error(`section not found once: ${start}`);
  return app.slice(a, b);
}

const sections = [
  between(
    "const BUILTIN=",
    "/* ===================================================================== flat map geometry",
  ).replace("__DATA__", "[]"),
  between("/* Natural Earth I projection", "/* country outlines come from"),
  between("function decodeRing", "const landRings="),
  between(
    "/* CNEOS gives the entry velocity",
    "/* ===================================================================== origin view: drawing",
  ),
  between("const FREQ=", "fsvg.innerHTML="),
  between("const countGE=", "const fitRate="),
  between("function energyDomain", "/* rebuilds only what depends on the data"),
  between("const DATE_RE=", "const latestOf="),
];

const ctx = vm.createContext({ matchMedia: () => ({ matches: false }) });
vm.runInContext(
  sections.join("\n") +
    "\nthis.lib={planar,ne,decodeRing,parseUTC,decYear,sunUp,unitVec,orbitOf,orbitPosAt,reliableOrbit,ORB,FREQ,countGE,brownRate," +
    "fmtKt,fmtDate,fmtDay,fmtYM,fmtLL,fmtEvery,wLink,energyDomain,timeDomain,parseApi,notableOf,H,SPHERE_FLAT,GRAT_FLAT};",
  ctx,
  { filename: "original/src/app.js (sections)" },
);
const L = ctx.lib;

// the same derivation as setData()
const ev = rows.map(([ds, lat, lon, rE, kt, alt, vx, vy, vz]) => {
  const t = L.parseUTC(ds);
  const e = { ds, lat, lon, rE, kt, alt, vx, vy, vz, t, notable: L.notableOf(ds) };
  e.orb = L.orbitOf(e, t);
  e.rel = L.reliableOrbit(e);
  return e;
});

const events = ev.map((e) => {
  const [x, y] = L.planar(e.lon, e.lat);
  const o = e.orb;
  return {
    ds: e.ds,
    day: L.sunUp(e.t, e.lat, e.lon),
    x,
    y,
    yr: L.decYear(e.t),
    rel: e.rel,
    orbit: o && {
      cls: o.cls,
      a: o.a,
      e: o.e,
      i: o.i,
      O: o.O,
      w: o.w,
      M0: o.M0,
      q: o.q,
      Q: o.Q,
      period: o.period,
      TJ: o.TJ,
      vinf: o.vinf,
      vh: o.vh,
      rE: o.rE,
      elong: o.elong,
      beta: o.beta,
      at30d: o.cls === "hyp" ? null : L.orbitPosAt(o, -30),
    },
  };
});

// freqDraw(): span as in freqSpan(), then the Hill estimator above max(fitMin, kmin); upper bounds are strict, as for presets
const first = ev.reduce((a, b) => (b.ds < a.ds ? b : a));
const last = ev.reduce((a, b) => (b.ds > a.ds ? b : a));
const yr = (e) => L.decYear(e.t);
function freqCase(name, { kmin = -Infinity, kmax = Infinity, tmin = -Infinity, tmax = Infinity }) {
  const shown = ev.filter((e) => e.kt >= kmin && e.kt < kmax && yr(e) >= tmin && yr(e) < tmax);
  const kts = shown.map((e) => e.kt).sort((p, q) => p - q);
  const a = Math.max(isFinite(tmin) ? tmin : yr(first), yr(first));
  const b = Math.min(isFinite(tmax) ? tmax : yr(last), yr(last));
  const span = Math.max(L.FREQ.minSpan, b - a);
  const Emin = Math.max(L.FREQ.fitMin, isFinite(kmin) ? kmin : 0);
  const above = kts.filter((k) => k >= Emin);
  let fit = null;
  if (above.length >= L.FREQ.fitN) {
    let s = 0;
    for (const k of above) s += Math.log(k / Emin);
    if (s > 0) fit = { Emin, n: above.length, b: (above.length - 1) / s };
  }
  const rate = (E) => (fit ? (fit.n / span) * Math.pow(E / fit.Emin, -fit.b) : null);
  return {
    name,
    filter: { kmin, kmax, tmin, tmax },
    n: kts.length,
    span,
    a,
    b,
    fit,
    table: L.FREQ.table.map((E) => ({
      E,
      count: L.countGE(kts, E),
      observed: L.fmtEvery(L.countGE(kts, E) / span),
      fitted: fit && E >= fit.Emin ? L.fmtEvery(rate(E)) : null,
      brown: L.fmtEvery(L.brownRate(E)),
      fitRate: rate(E),
    })),
  };
}
const freq = [
  freqCase("all", {}),
  freqCase("1994-2013", { tmin: 1994, tmax: 2014 }),
  freqCase("10 kt and up", { kmin: 10 }),
  freqCase("under 1 kt", { kmax: 1 }),
];

const kts = [
  0, 0.001, 0.0123, 0.04, 0.05, 0.099, 0.1, 0.105, 0.25, 0.5, 0.999, 1, 1.04, 1.05, 2.5, 9.99, 10,
  14.6, 440, 999.5, 12000, 123456,
];
const rates = [
  0,
  -1,
  NaN,
  Infinity,
  1e-6,
  1e-4,
  0.0123,
  0.5,
  0.99,
  1,
  1.5,
  4,
  12,
  26,
  52,
  200,
  365.25,
  400,
  3000,
  1e5,
];
const format = {
  fmtKt: kts.map((k) => [k, L.fmtKt(k)]),
  fmtEvery: rates.map((r) => [String(r), L.fmtEvery(r)]),
  fmtDate: ["1988-04-15 03:03:10", "2013-02-15 03:20:33", "2026-10-04 03:14:45"].map((d) => [
    d,
    L.fmtDate(d),
  ]),
  fmtDay: ["1988-04-15 03:03:10", "2026-10-04 03:14:45"].map((d) => [d, L.fmtDay(d)]),
  fmtYM: [1988, 1988.29, 1994.999, 2013.12, 2026.76, 2027].map((y) => [y, L.fmtYM(y)]),
  fmtLL: [
    [0, 0],
    [54.8, 61.1],
    [-41.8, -173.1],
    [-0.04, 179.96],
  ].map(([la, lo]) => [la, lo, L.fmtLL(la, lo)]),
  wLink: [
    "Chelyabinsk_meteor",
    "Bodaybo#Vitim_event",
    ["de", "Flensburg_(Meteorit)"],
    "Morávka_meteorite",
  ].map((w) => [w, L.wLink(w)]),
};

function domainCase(d, values, samples) {
  const hist = new Array(d.bins).fill(0);
  for (const e of ev) hist[Math.min(d.bins - 1, Math.max(0, d.binOf({ kt: e.kt, yr: yr(e) })))]++;
  return {
    bins: d.bins,
    openMin: String(d.openMin),
    lastYear: d.lastYear ?? null,
    ticks: d.ticks,
    hist,
    binCenter: Array.from({ length: d.bins }, (_, i) => d.binCenter(i)),
    toVal: values.map((v) => [v, d.toVal(v)]),
    fromVal: [0, 1, 8, 250, 500, 999, 1000].map((v) => [v, d.fromVal(v)]),
    readout: samples.map((s) => [s, d.readout(...s)]),
    valueText: values.map((v) => [v, d.valueText(v, false), d.valueText(v, true)]),
    openText: d.openText,
  };
}
const big = ev.reduce((a, b) => (b.kt > a.kt ? b : a));
const domains = {
  energy: domainCase(
    L.energyDomain(big.kt),
    [0.04, 0.1, 1, 10, 440, big.kt],
    [
      [0, Infinity, true, true, false],
      [0, 1, true, false, true],
      [0, 1, true, false, false],
      [1, Infinity, false, true, false],
      [0.5, 12.3, false, false, false],
      [0.5, 10, false, false, true],
    ],
  ),
  time: domainCase(
    L.timeDomain({ yr: yr(first) }, { yr: yr(last) }),
    [1988, 1994, 2014, 2016.76, 2026.5],
    [
      [-Infinity, Infinity, true, true],
      [1994, 2014, false, false],
      [2016.76, Infinity, false, true],
    ],
  ),
};

const errorOf = (txt) => {
  try {
    L.parseApi(txt);
    return null;
  } catch (err) {
    return err.message;
  }
};
const sample = JSON.parse(apiSample);
const parse = {
  sample: L.parseApi(apiSample),
  edgeRows: L.parseApi(
    JSON.stringify({
      fields: [...sample.fields],
      data: [
        [
          "2001-02-03 04:05:06",
          "1.5",
          "0.2",
          "10.04",
          "S",
          "20.06",
          "W",
          null,
          null,
          null,
          null,
          null,
        ],
        ["2001-02-03 04:05:07", "1.5", "0.2", "10", "N", "20", "E", "30", "15", "1", "2", "x"],
        ["2001-02-03 04:05:08", "1.5", "0.2", "10", "N", "20", "E", "30", "15", "1", "2", "3"],
        ["2001-02-03", "1.5", "0.2", "10", "N", "20", "E", null, null, null, null, null],
        ["2001-02-03 04:05:09", "1.5", "0", "10", "N", "20", "E", null, null, null, null, null],
        ["2001-02-03 04:05:10", "1.5", "0.2", "91", "N", "20", "E", null, null, null, null, null],
        ["2001-02-03 04:05:11", "1.5", "0.2", null, null, null, null, null, null, null, null, null],
        ["1999-12-31 23:59:59", "7", "0.3", "0", "N", "0", "E", null, null, null, null, null],
      ],
    }),
  ),
  errors: {
    invalidJson: errorOf("not json"),
    notApi: errorOf('{"a":1}'),
    missingFields: errorOf('{"fields":["date","lat"],"data":[]}'),
    noRows: errorOf(JSON.stringify({ fields: sample.fields, data: [] })),
  },
};

// the outlines as the old page built them from its CDN files, hashed: the paths run to hundreds of KB
const vendor = (file) => read(`tests/reference/vendor/${file}`);
vm.runInNewContext(vendor("echarts-world.js"), {
  echarts: { registerMap: (_name, g) => (ctx.window = { __world: g }) },
});
const amCharts = {};
vm.runInNewContext(
  vendor("amcharts-worldLow.js").replace(/export default map;\s*$/, "this.map = map;"),
  amCharts,
);
ctx.amCharts = { default: amCharts.map };
const amChartsThen = between(
  "import('https://cdn.jsdelivr.net/npm/@amcharts/amcharts5-geodata@5.1.6/worldLow.js').then(",
  ").catch(()=>{});",
).replace(/^import\('[^']+'\)\.then\(/, "");
vm.runInContext(
  between("const landRings=", "/* Antarctica: the ECharts outline omits it") +
    "\nconst ant={rings:[],flat:'',capFlat:''},globeGeo={},draw={};const render=()=>{};" +
    `(${amChartsThen})(this.amCharts);` +
    "this.outlines={landRings,LAND_FLAT,ant};",
  ctx,
  { filename: "original/src/app.js (outlines)" },
);
const digest = (s) => ({ length: s.length, sha256: createHash("sha256").update(s).digest("hex") });
const O = ctx.outlines;
const outlines = {
  landRings: { count: O.landRings.length, ...digest(JSON.stringify(O.landRings)) },
  landFlat: digest(O.LAND_FLAT),
  antRings: { count: O.ant.rings.length, ...digest(JSON.stringify(O.ant.rings)) },
  antFlat: digest(O.ant.flat),
  antCapFlat: digest(O.ant.capFlat),
};

const outDir = join(ROOT, "tests/golden");
mkdirSync(outDir, { recursive: true });
const write = (name, value) => {
  const text = JSON.stringify(
    value,
    (k, v) => (typeof v === "number" && !isFinite(v) ? String(v) : v),
    1,
  );
  writeFileSync(join(outDir, name), text + "\n");
  console.log(`wrote tests/golden/${name} (${(text.length / 1024).toFixed(0)} KB)`);
};
write("events.json", events);
write("freq.json", freq);
write("format.json", format);
write("domains.json", domains);
write("parse.json", parse);
write("outlines.json", outlines);
write("geo.json", {
  H: L.H,
  ne: [
    [0, 0],
    [180, 0],
    [0, 90],
    [-73.5, 40.7],
    [101.91, 60.903],
  ].map(([lo, la]) => [lo, la, L.ne(lo, la), L.planar(lo, la)]),
  sphereFlat: L.SPHERE_FLAT,
  graticuleFlat: L.GRAT_FLAT,
});
