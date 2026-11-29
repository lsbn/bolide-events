import { expect, test } from "vitest";

import type { Wiki } from "../../src/lib/constants.ts";
import { fmtDate, fmtDay, fmtEvery, fmtKt, fmtLL, fmtYM, wikiLink } from "../../src/lib/format.ts";
import golden from "../golden/format.json";
import { num } from "./golden.ts";

test("fmtKt", () => {
  for (const [k, s] of golden.fmtKt) expect(fmtKt(k as number), String(k)).toBe(s);
});

test("fmtEvery", () => {
  for (const [r, s] of golden.fmtEvery) expect(fmtEvery(num(r)), r).toBe(s);
});

test("dates, months and coordinates", () => {
  for (const [d, s] of golden.fmtDate) expect(fmtDate(d)).toBe(s);
  for (const [d, s] of golden.fmtDay) expect(fmtDay(d)).toBe(s);
  for (const [y, s] of golden.fmtYM) expect(fmtYM(y as number)).toBe(s);
  for (const [la, lo, s] of golden.fmtLL) expect(fmtLL(la as number, lo as number)).toBe(s);
});

test("Wikipedia links, as data that renders to the old markup", () => {
  for (const [w, html] of golden.wLink) {
    const l = wikiLink(w as Wiki);
    expect(
      `<a href="${l.href}" target="_blank" rel="noopener"${l.hreflang ? ` hreflang="${l.hreflang}"` : ""}>${l.text}</a>`,
    ).toBe(html);
  }
});
