import { expect, test } from "vitest";

import rows from "../../data/fireballs.json";
import { FREQ } from "../../src/lib/constants.ts";
import { buildDataset, type Row } from "../../src/lib/data.ts";
import { fmtEvery } from "../../src/lib/format.ts";
import { brownRate, countGE, fitPowerLaw, fitRate, freqSpan } from "../../src/lib/freq.ts";
import golden from "../golden/freq.json";
import { asJson, num } from "./golden.ts";

const { ev, first, last } = buildDataset(rows as Row[]);

test.each(golden)("power-law fit and rate table: $name", (g) => {
  const [kmin, kmax, tmin, tmax] = [g.filter.kmin, g.filter.kmax, g.filter.tmin, g.filter.tmax].map(
    num,
  );
  /* upper bounds are strict, as for the presets */
  const kts = ev
    .filter((e) => e.kt >= kmin && e.kt < kmax && e.yr >= tmin && e.yr < tmax)
    .map((e) => e.kt)
    .sort((p, q) => p - q);
  const { a, b, span } = freqSpan(tmin, tmax, first.yr, last.yr);
  const fit = fitPowerLaw(kts, kmin);
  const rate = (E: number) => (fit ? fitRate(fit, span, E) : null);
  const actual = {
    name: g.name,
    filter: { kmin, kmax, tmin, tmax },
    n: kts.length,
    span,
    a,
    b,
    fit,
    table: FREQ.table.map((E) => ({
      E,
      count: countGE(kts, E),
      observed: fmtEvery(countGE(kts, E) / span),
      fitted: fit && E >= fit.Emin ? fmtEvery(fitRate(fit, span, E)) : null,
      brown: fmtEvery(brownRate(E)),
      fitRate: rate(E),
    })),
  };
  expect(asJson(actual)).toEqual(g);
});
