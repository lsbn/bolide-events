import { expect, test } from "vitest";

import {
  ANTARCTICA,
  GRAT_FLAT,
  H,
  LAND_FLAT,
  LAND_RINGS,
  ne,
  planar,
  SPHERE_FLAT,
} from "../../src/lib/geo.ts";
import golden from "../golden/geo.json";
import outlines from "../golden/outlines.json";

const sha256 = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
const digest = async (s: string) => ({ length: s.length, sha256: await sha256(s) });

test("Natural Earth projection", () => {
  expect(H).toBe(golden.H);
  for (const [lo, la, n, p] of golden.ne) {
    expect(ne(lo as number, la as number)).toEqual(n);
    expect(planar(lo as number, la as number)).toEqual(p);
  }
});

test("flat map sphere and graticule", () => {
  expect(SPHERE_FLAT).toBe(golden.sphereFlat);
  expect(GRAT_FLAT).toBe(golden.graticuleFlat);
});

/* world.json decodes to exactly the outlines the old page built from its CDN files */
test("country and Antarctica outlines", async () => {
  expect({
    landRings: { count: LAND_RINGS.length, ...(await digest(JSON.stringify(LAND_RINGS))) },
    landFlat: await digest(LAND_FLAT),
    antRings: {
      count: ANTARCTICA.rings.length,
      ...(await digest(JSON.stringify(ANTARCTICA.rings))),
    },
    antFlat: await digest(ANTARCTICA.flat),
    antCapFlat: await digest(ANTARCTICA.capFlat),
  }).toEqual(outlines);
});
