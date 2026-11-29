import { expect, test } from "vitest";

import rows from "../../data/fireballs.json";
import { buildDataset, type Row } from "../../src/lib/data.ts";
import { orbitPosAt } from "../../src/lib/orbits.ts";
import golden from "../golden/events.json";
import { asJson } from "./golden.ts";

const data = buildDataset(rows as Row[]);

test("every built-in event matches the old page: day/night, map position, year, orbit", () => {
  const actual = data.ev.map((e) => {
    const o = e.orb;
    return {
      ds: e.ds,
      day: e.day,
      x: e.px,
      y: e.py,
      yr: e.yr,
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
        at30d: o.cls === "hyp" ? null : orbitPosAt(o, -30),
      },
    };
  });
  expect(asJson(actual)).toEqual(golden);
});

test("drawing orders: largest first, and orbits in the same order", () => {
  const kts = data.order.map((i) => data.ev[i].kt);
  expect(kts).toEqual([...kts].sort((a, b) => b - a));
  expect(data.orbIdx).toEqual(data.order.filter((i) => golden[i].orbit));
  expect(data.big.ds.startsWith("2013-02-15")).toBe(true);
  expect([data.first.ds, data.last.ds]).toEqual(["1988-04-15 03:03:10", "2026-10-04 03:14:45"]);
});
