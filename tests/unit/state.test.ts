import { afterEach, beforeEach, expect, test } from "vitest";

import { richText } from "../../src/lib/format.ts";
import {
  pbAdvanced,
  pbExit,
  pbPause,
  pbStart,
  setData,
  setHandle,
  setPreset,
} from "../../src/state/actions.ts";
import { engine, resetEngineFor } from "../../src/state/engine.ts";
import { connectFilter } from "../../src/state/filter.ts";
import { initialSettings, useSettings } from "../../src/state/settings.ts";
import { useSnapshot } from "../../src/state/snapshot.ts";

let disconnect = () => {};
beforeEach(() => {
  useSettings.setState(initialSettings(), true);
  resetEngineFor(useSettings.getState().data.set);
  disconnect = connectFilter();
});
afterEach(() => disconnect());

const snap = () => useSnapshot.getState();
/* the header figures as the old page showed them (recorded by the Phase 0 scenes) */
const figures = () => {
  const s = snap();
  return [
    s.n.toLocaleString("en"),
    Math.round((s.n / s.total) * 100) + "%",
    s.big
      ? `${s.big.kt >= 10 ? Math.round(s.big.kt) : s.big.kt} kt, ${s.big.ds.slice(0, 4)}`
      : "none",
  ];
};

test("initial view", () => {
  expect(figures()).toEqual(["887", "100%", "441 kt, 2013"]);
  expect(richText(snap().e.readout)).toBe("All energies");
  expect(richText(snap().t.readout)).toBe("Apr 1988 to Oct 2026");
  expect(snap().e.valueText).toEqual(["no minimum", "no maximum"]);
  expect([snap().nOrb, snap().nOrbAll]).toEqual([262, 356]);
  expect(snap().bigLabel).toBe(true);
  expect(snap().announce).toBe("887 events shown, largest 441 kilotons.");
  expect(snap().e.presetPressed).toEqual([true, false, false, false]);
});

test.each([
  ["e", 1, ["771", "87%", "0.98 kt, 2020"]],
  ["e", 3, ["12", "1%", "441 kt, 2013"]],
  ["t", 1, ["426", "48%", "441 kt, 2013"]],
  ["t", 2, ["349", "39%", "49 kt, 2018"]],
] as const)("preset %s #%i", (key, i, expected) => {
  setPreset(key, i);
  expect(figures()).toEqual(expected);
  expect(snap()[key].presetPressed[i]).toBe(true);
});

test("strict upper bound and readouts of presets", () => {
  setPreset("e", 1);
  expect(richText(snap().e.readout)).toBe("Under 1 kt");
  setPreset("t", 1);
  expect(richText(snap().t.readout)).toBe("Jan 1994 to Dec 2013");
  expect(snap().shownDesc).toBe("Under 1 kt; Jan 1994 to Dec 2013");
  /* moving a handle drops the preset's exact values */
  setHandle("e", "hi", snap().e.b - 1);
  expect(richText(snap().e.readout)).toMatch(/^Up to /);
  expect(snap().e.presetPressed).toEqual([false, false, false, false]);
});

test("handles keep their minimum gap", () => {
  setHandle("e", "lo", 600);
  setHandle("e", "hi", 300);
  expect([useSettings.getState().e.a, useSettings.getState().e.b]).toEqual([600, 608]);
});

test("well-measured toggle and Wikipedia-only filter", () => {
  useSettings.setState({ reliableOnly: false });
  expect([snap().nOrb, snap().nOrbAll]).toEqual([356, 356]);
  useSettings.setState({ wikiOnly: true });
  expect(snap().shown.every((e) => e.notable)).toBe(true);
  expect(snap().shownDesc).toMatch(/; only events with a Wikipedia article$/);
});

test("the filter pass writes classes and opacity to registered nodes", () => {
  const cls = new Set<string>();
  const node = {
    classList: { toggle: (c: string, on: boolean) => (on ? cls.add(c) : cls.delete(c)) },
    style: { opacity: "" },
  } as unknown as SVGElement;
  const i = snap().shown.findIndex((e) => e.kt < 1);
  engine.nodes.dots[i] = node;
  resetEngineFor(useSettings.getState().data.set);
  setPreset("e", 3);
  expect(cls.has("off")).toBe(true);
  setPreset("e", 0);
  expect(cls.has("off")).toBe(false);
  /* during playback: dimmed after a year with "Remain"; with "Fade out" it leaves the window */
  pbStart();
  engine.pb.p = engine.pb.B;
  pbAdvanced();
  expect(node.style.opacity).toBe("0.55");
  useSettings.setState({ mode: "fade" });
  expect([cls.has("off"), node.style.opacity]).toEqual([true, ""]);
  pbExit(true);
  expect([cls.has("off"), node.style.opacity]).toEqual([false, ""]);
  engine.nodes.dots = [];
});

test("playback: window, readout, pause, scrub, stop", () => {
  pbStart();
  expect(useSettings.getState()).toMatchObject({ pbOn: true, pbPlaying: true });
  expect(snap().announce).toBeNull();
  engine.pb.p = engine.pb.A + 5;
  pbAdvanced();
  expect(snap().pbDate).toBe("Apr 1993");
  expect(richText(snap().t.readout)).toBe("Apr 1988 to Apr 1993 · playing");
  expect(snap().bigLabel).toBe(false);
  useSettings.setState({ mode: "fade" });
  expect(richText(snap().t.readout)).toBe("Apr 1992 to Apr 1993 · playing");
  pbPause();
  expect(snap().pbEnded).toBe(false);
  setHandle("t", "hi", 1000);
  expect(snap().pbEnded).toBe(true);
  pbExit(true);
  expect(useSettings.getState().t).toEqual({ a: 0, b: 1000, exact: null });
  expect(richText(snap().t.readout)).toBe("Apr 1988 to Oct 2026");
});

test("playback stops at the end, and ending it without restoring keeps the window", () => {
  setPreset("t", 1);
  pbStart();
  engine.pb.p = engine.pb.B;
  pbAdvanced();
  expect(useSettings.getState().pbPlaying).toBe(false);
  expect(snap().pbEnded).toBe(true);
  setHandle("t", "lo", 0);
  expect(useSettings.getState().pbOn).toBe(false);
  expect(useSettings.getState().t.a).toBe(0);
});

test("a new dataset resets the sliders", () => {
  setPreset("e", 3);
  const rows = useSettings.getState().data.rows.slice(0, 100);
  setData(rows, { custom: true, label: "test" });
  expect(snap().n).toBe(100);
  expect(useSettings.getState().e).toEqual({ a: 0, b: 1000, exact: null });
});
