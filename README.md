# Bolide events

An interactive page of NASA JPL CNEOS fireball (bolide) events, built as one self-contained HTML file. It has three views: an impact map (flat or globe), reconstructed orbits ("Where they came from") and a log-log frequency chart ("How often"). Energy and time sliders and a shared playback bar sit below the views.

## Layout

```
build.py                    combines everything below into one HTML file
src/index.html              page markup; /*__CSS__*/ and /*__JS__*/ mark where the styles and script go
src/style.css               all styles (light and dark themes)
src/app.js                  the whole script; __DATA__ and __ANT__ mark where the data goes
data/fireballs.json         built-in events (887 rows, data pulled 28 Nov 2026)
data/antarctica_sketch.json simplified Antarctica outline, used if the detailed one can't load
dist/bolide-events.html     the built page, identical to the published version
```

## Building

```
python3 build.py                        # writes dist/bolide-events.html
python3 build.py -o page.html           # choose the output file
python3 build.py --data other.json      # build with a different data file
```

Python 3.8 or later, standard library only. The build checks that the data is valid JSON and that every placeholder appears exactly once.

`src/index.html` doesn't work when opened on its own, because the styles, script and data are only inlined at build time. Open the file in `dist/` instead.

## Data format

`data/fireballs.json` is a JSON array, one row per event:

```
[date "YYYY-MM-DD HH:MM" (UTC), lat, lon, radiated energy (10^10 J), impact energy (kt),
 altitude (km) or null, vx, vy, vz (km/s, Earth-fixed frame) or null]
```

Latitude and longitude are signed decimal degrees (north and east positive). Velocity is present for about 40% of events; the orbit view uses only those.

## Runtime dependencies

The built page loads these from public CDNs:

- Barlow and Barlow Condensed fonts (Google Fonts)
- d3 7.9.0, used only for the globe projection (cdnjs)
- ECharts 4.9.0 `world.js`, used only as a source of country outlines; a small shim in the page decodes it, and ECharts itself isn't loaded (jsDelivr)
- amCharts 5 geodata 5.1.6 `worldLow.js` for the detailed Antarctica outline (jsDelivr)

If one of them fails, the page falls back where it can: system fonts, the flat map only, no country outlines, or the sketch of Antarctica.

## Outside the Claude artifact host

- **Download button:** it uses the host's downloads API (`window.claude.use('downloads')`). Elsewhere that API doesn't exist, so the button stays hidden.
- **Data refresh:** it still works the two-step way (open the NASA link, then paste or upload the JSON). A refreshed dataset is kept in the browser's `localStorage`.
- **Wikipedia links:** the list is static and lives near the top of `src/app.js` (the `NOTABLE` table). An entry can point to a page section, for example `Bodaybo#Vitim_event`.

## Reference tests

These pin down the current page before the Vite + React port (see `docs/react-port-plan.md`).

```
npm install
npx playwright install chromium
npm run test:e2e                         # Playwright scenes against tests/reference/bolide-events.html
TARGET=dist/bolide-events.html npm run test:e2e   # the same scenes against another build
npm run golden                           # rewrite tests/golden/*.json from src/app.js
```

- `tests/reference/` is a frozen copy of the built page, with its CDN files in `vendor/` (Latin font subsets only). The tests serve everything from disk and fail on any other request.
- `tests/e2e/__snapshots__/` holds the screenshots, ARIA snapshots and text readouts recorded from the reference. Every scene runs with a fixed clock (29 Nov 2026, UTC) and an empty `localStorage`, in Chromium only. Fonts render differently on each OS, so the screenshots were recorded on macOS.
- `tests/golden/` holds outputs of the pure maths (sun position, projection, orbits, frequency fit, formatting, slider domains, `parseApi`), produced by `tools/golden.mjs` running sections of `src/app.js` in `node:vm`.
- `tests/fixtures/fireball-api.json` is a NASA API response saved on 29 Nov 2026.

