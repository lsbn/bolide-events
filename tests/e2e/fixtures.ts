import { expect, type Page, test as base } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// TARGET picks the page under test; the snapshots were recorded against the reference copy of the old build
const TARGET = resolve(process.env.TARGET ?? "tests/reference/bolide-events.html");
const VENDOR = resolve("tests/reference/vendor");
export const ORIGIN = "http://bolide.test";
export const NOW = new Date("2026-11-29T12:00:00Z");

const VENDOR_FILES: [RegExp, string, string][] = [
  [
    /^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/d3\/7\.9\.0\/d3\.min\.js$/,
    "d3.min.js",
    "text/javascript",
  ],
  [
    /^https:\/\/cdn\.jsdelivr\.net\/npm\/echarts@4\.9\.0\/map\/js\/world\.js$/,
    "echarts-world.js",
    "text/javascript",
  ],
  [
    /^https:\/\/cdn\.jsdelivr\.net\/npm\/@amcharts\/amcharts5-geodata@5\.1\.6\/worldLow\.js$/,
    "amcharts-worldLow.js",
    "text/javascript",
  ],
  [/^https:\/\/fonts\.googleapis\.com\/css2\?/, "fonts.css", "text/css"],
  [/^https:\/\/fonts\.googleapis\.com\/(fonts\/[\w-]+\.woff2)$/, "$1", "font/woff2"],
];

export const rows: [string, ...unknown[]][] = JSON.parse(
  readFileSync("data/fireballs.json", "utf8"),
);
export const indexOf = (date: string) => rows.findIndex((r) => r[0].startsWith(date));
export const CHELYABINSK = indexOf("2013-02-15 03:20");

type Fixtures = { servedFromDisk: string[] };

export const test = base.extend<Fixtures>({
  // serves the page and its CDN files from disk; anything else is refused and fails the test
  servedFromDisk: [
    async ({ context }, use) => {
      const refused: string[] = [];
      await context.route("**/*", async (route) => {
        const url = route.request().url();
        if (url === `${ORIGIN}/`)
          return route.fulfill({ path: TARGET, contentType: "text/html; charset=utf-8" });
        for (const [re, file, contentType] of VENDOR_FILES) {
          const m = url.match(re);
          if (m)
            return route.fulfill({
              path: resolve(VENDOR, file.replace("$1", m[1] ?? "")),
              contentType,
              headers: { "access-control-allow-origin": "*" },
            });
        }
        refused.push(url);
        return route.abort("blockedbyclient");
      });
      await use(refused);
      expect(refused, "requests outside the offline set").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** advances the fake clock, running timers and animation frames */
export const settle = (page: Page, ms = 1000) => page.clock.runFor(ms);

/** opens the page with a fixed clock, then waits for the fonts and the detailed Antarctica outline */
export async function open(page: Page) {
  await page.clock.install({ time: NOW });
  await page.goto(`${ORIGIN}/`);
  await page.clock.pauseAt(new Date(NOW.getTime() + 5000));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect
    .poll(() => page.evaluate(() => document.getElementById("ant")?.getAttribute("d")?.length ?? 0))
    .toBeGreaterThan(ANT_SKETCH_MAX);
  await settle(page);
}
// the built-in sketch's path is shorter than this; the amCharts outline is far longer
const ANT_SKETCH_MAX = 3000;

export async function tab(page: Page, name: "Impact map" | "Where they came from" | "How often") {
  await page.getByRole("tab", { name }).click();
  await settle(page);
}

/** centre of an element's box, in page coordinates */
export async function centre(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
