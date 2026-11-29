import { expect, test } from "vitest";

import rows from "../../data/fireballs.json";
import { buildDataset, type Row } from "../../src/lib/data.ts";
import { type Domain, energyDomain, timeDomain } from "../../src/lib/domains.ts";
import type { Rich } from "../../src/lib/format.ts";
import golden from "../golden/domains.json";
import { asJson, num } from "./golden.ts";

const { ev, first, last, big } = buildDataset(rows as Row[]);
const html = (r: Rich) => r.map((p) => (typeof p === "string" ? p : `<b>${p.b}</b>`)).join("");

function describeDomain(d: Domain, g: (typeof golden)["energy" | "time"]) {
  const hist = new Array(d.bins).fill(0);
  for (const e of ev) hist[Math.min(d.bins - 1, Math.max(0, d.binOf(e)))]++;
  return asJson({
    bins: d.bins,
    openMin: String(d.openMin),
    lastYear: d.lastYear ?? null,
    ticks: d.ticks,
    hist,
    binCenter: Array.from({ length: d.bins }, (_, i) => d.binCenter(i)),
    toVal: g.toVal.map(([v]) => [v, d.toVal(v)]),
    fromVal: g.fromVal.map(([v]) => [v, d.fromVal(v)]),
    readout: g.readout.map(([s]) => {
      const [lo, hi, oL, oH, strict] = s as [
        number | string,
        number | string,
        boolean,
        boolean,
        boolean?,
      ];
      return [s, html(d.readout(num(lo), num(hi), oL, oH, strict))];
    }),
    valueText: g.valueText.map(([v]) => [
      v,
      d.valueText(v as number, false),
      d.valueText(v as number, true),
    ]),
    openText: d.openText,
  });
}

test("energy slider domain", () => {
  expect(describeDomain(energyDomain(big.kt), golden.energy)).toEqual(golden.energy);
});

test("time slider domain", () => {
  expect(describeDomain(timeDomain(first, last), golden.time)).toEqual(golden.time);
});
