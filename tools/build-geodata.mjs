#!/usr/bin/env node
// Writes src/data/world.json: the ECharts world outlines (kept in their compact encoding) and the
// amCharts Antarctica outline with its polar cap. Run once; the output is committed.
//   node tools/build-geodata.mjs               # downloads the pinned files
//   node tools/build-geodata.mjs --from DIR    # reads echarts-world.js and amcharts-worldLow.js from DIR
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "src/data/world.json");

const SOURCES = {
  world: {
    url: "https://cdn.jsdelivr.net/npm/echarts@4.9.0/map/js/world.js",
    file: "echarts-world.js",
    sha256: "81fb963c0a057e73ecca32247162e2076224d9de3f60e628450e81ce1fe90e4e",
  },
  antarctica: {
    url: "https://cdn.jsdelivr.net/npm/@amcharts/amcharts5-geodata@5.1.6/worldLow.js",
    file: "amcharts-worldLow.js",
    sha256: "ab593e56cc2a06996cab53231ff1d017f51edfa0e584fb6d624812e7012dfed4",
  },
};

async function load({ url, file, sha256 }, fromDir) {
  const text = fromDir
    ? readFileSync(join(fromDir, file), "utf8")
    : await fetch(url).then((r) => {
        if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
        return r.text();
      });
  const got = createHash("sha256").update(text).digest("hex");
  if (got !== sha256) throw new Error(`${fromDir ? file : url}: sha256 ${got}, expected ${sha256}`);
  return text;
}

/** every ring of every feature, in the order the old page drew them, still encoded */
function landRings(source) {
  let map = null;
  vm.runInNewContext(source, {
    echarts: { registerMap: (_name, g) => (map = g) },
  });
  if (!map?.UTF8Encoding) throw new Error("world.js: no UTF8-encoded map registered");
  const rings = [];
  for (const ft of map.features) {
    const gm = ft.geometry;
    if (!gm) continue;
    const polys = gm.type === "Polygon" ? [gm.coordinates] : gm.coordinates;
    const offs = gm.type === "Polygon" ? [gm.encodeOffsets] : gm.encodeOffsets;
    polys.forEach((poly, i) =>
      poly.forEach((r, j) => {
        if (typeof r !== "string")
          throw new Error(`world.js: ring ${ft.properties?.name} is not encoded`);
        rings.push([offs[i][j][0], offs[i][j][1], r]);
      }),
    );
  }
  return { scale: map.UTF8Scale ?? 1024, rings };
}

/** Antarctica's rings, plus a cap closing the gap the source leaves at the pole */
function antarctica(source) {
  const ctx = {};
  vm.runInNewContext(source.replace(/export default map;\s*$/, "this.map = map;"), ctx);
  const aq = ctx.map.features.find((x) => x.id === "AQ" || x.properties?.id === "AQ");
  if (!aq) throw new Error("worldLow.js: no AQ feature");
  const polys =
    aq.geometry.type === "Polygon" ? [aq.geometry.coordinates] : aq.geometry.coordinates;
  const rings = polys.flat();
  const minLat = Math.min(...rings.map((r) => Math.min(...r.map((q) => q[1]))));
  if (minLat <= -89.5) return { rings, flatCap: null, globeCap: null };
  // the flat map fills down to the bottom edge; on the globe the cap is one more ring, wound the other way
  const top = minLat + 0.4;
  const flatCap = [];
  const globeCap = [];
  for (let x = -180; x <= 180; x += 5) flatCap.push([x, top]);
  flatCap.push([180, -90], [-180, -90]);
  for (let x = 180; x >= -180; x -= 5) globeCap.push([x, top]);
  return { rings, flatCap, globeCap };
}

const fromDir = process.argv[2] === "--from" ? process.argv[3] : null;
const land = landRings(await load(SOURCES.world, fromDir));
const ant = antarctica(await load(SOURCES.antarctica, fromDir));

const out = {
  sources: [SOURCES.world.url, SOURCES.antarctica.url],
  // land rings are [x offset, y offset, encoded points]; see decodeRing in src/lib/geo.ts
  scale: land.scale,
  land: land.rings,
  antarctica: ant,
};
mkdirSync(dirname(OUT), { recursive: true });
const text = JSON.stringify(out);
writeFileSync(OUT, text + "\n");
console.log(
  `wrote src/data/world.json (${(text.length / 1024).toFixed(0)} KB, ${land.rings.length} land rings, ` +
    `${ant.rings.length} Antarctica rings${ant.flatCap ? " + polar cap" : ""})`,
);
