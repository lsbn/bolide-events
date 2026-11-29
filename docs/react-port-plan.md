# Plan: port Bolide events to Vite + React 19 + TypeScript

Goal: the same interface and behaviour as the current page, built with Vite and written as modular React components, and still shipped as one self-contained HTML file.

## Decisions

- **Output:** a single HTML file built with `vite-plugin-singlefile`, written to `dist/bolide-events.html`.
- **Language:** TypeScript with `"strict": true`.
- **Rendering:** a hybrid setup.
  - React renders the controls, panels and legends, plus the structure of every SVG.
  - Anything that changes every frame stays imperative, in hooks that write to the DOM through refs:
    - pan, zoom and globe spin
    - the playback playhead
    - rings, approach tails and the opacity of past events
- **Dependencies:** everything is bundled from npm, with no CDN or Google Fonts requests at runtime.
  - d3 is replaced by `d3-geo`.
  - The ECharts and amCharts outlines are converted once into a committed asset.
  - Barlow and Barlow Condensed come from `@fontsource`, Latin subsets only.
- **CSS:** `src/style.css` is reused as it is and imported once. It isn't split into component files and doesn't use CSS Modules. Later, the very short class names (`.m`, `.d`, `.n`, `.w`, …) may get longer names, once the screenshot tests can catch mistakes.
- **State:** `zustand` for reactive state; a plain mutable `engine` object for per-frame state.
- **Class names:** `clsx`.
- **Tests:**
  - **Playwright (Chromium):** screenshots and ARIA snapshots, compared against the current build.
  - **Vitest:** golden tests for the pure maths, with no React Testing Library.
- **Lint and formatting:** the TransportBuddy frontend setup.
  - ESLint flat config with `@eslint/js`, `typescript-eslint`, `react-hooks`, `react-refresh`, `eslint-plugin-prettier` and `simple-import-sort`.
  - Prettier config copied as it is.
  - React Compiler through `@rolldown/plugin-babel`.
  - No `@/*` alias; import groups are external packages, then relative paths.
- **Git:** commit directly to `main`.

## Phase 0: capture the current page as the reference

This phase doesn't change the app.

1. **Freeze the current build.** Copy `dist/bolide-events.html` to `tests/reference/bolide-events.html`. The new build overwrites `dist/`, so the reference needs its own copy.
2. **Make the reference run offline.** Save its CDN files to `tests/reference/vendor/`: d3 7.9.0, ECharts 4.9.0 `world.js`, amCharts 5.1.6 `worldLow.js`, and the Barlow font files. Playwright's `page.route` serves them from there. This keeps the tests offline and gives both versions the same font files.
3. **Write the golden fixtures.** A script, `tools/golden.mjs`, takes the pure sections out of the old `src/app.js` and runs them in a `node:vm` context against `data/fireballs.json` and a sample NASA API response.
   - **Sections:** helpers, sun position, projection, orbit maths, frequency maths, `parseApi` and the slider domains.
   - **Output:** the results go to `tests/golden/*.json`, which is committed.
   - **Contents:**
     - per event: the day/night flag, flat-map x/y, decimal year, orbit elements, class, Tisserand parameter and arrival direction
     - the power-law fit
     - the `fmtEvery` and `fmtKt` outputs
4. **Write the Playwright scenes, run against the reference.** Every test uses a fixed `page.clock`, empty `localStorage` and Chromium only.

   | Scene group | Screenshots |
   |---|---|
   | Impact map | Initial view (light/dark), zoomed flat map, globe, linear sizing, Tunguska on, Wikipedia only, energy and time presets |
   | Tooltips | Hovering Chelyabinsk, a pinned tooltip with its Wikipedia link |
   | Orbits | Orbit tab, orbit hover, "well-measured" off, arrival-direction chart |
   | Frequency | Chart, crosshair via the keyboard, table open |
   | Playback | Mid-playback in "Remain" and "Fade out", after advancing the clock by a fixed amount |
   | Data panel | Refresh panel open, invalid paste (error message), valid file loaded |
   | Phone width | 375 px versions of the main tabs |

   In addition:
   - an ARIA snapshot of each tab
   - text checks on a few tooltips, such as orbit a/e/i and the frequency readouts

## Phase 1: scaffolding

- **Runtime packages:** `react`, `react-dom`, `zustand`, `clsx`, `d3-geo` + `@types/d3-geo`, `@fontsource/barlow`, `@fontsource/barlow-condensed`.
- **Development packages:** `vite` 8, `@vitejs/plugin-react`, `@rolldown/plugin-babel` + `babel-plugin-react-compiler`, `vite-plugin-singlefile`, `typescript` 6, `vitest`, `@playwright/test`, plus the ESLint and Prettier packages from TransportBuddy.
- **Lint and formatting:**
  - the TransportBuddy ESLint config with simplified import groups, plus a Node-globals block for `tests/` and `tools/`
  - `.prettierignore` covering `src/style.css`
- **TypeScript:** `tsconfig.json`, `tsconfig.app.json` and `tsconfig.node.json`, all with `strict`.
- **Entry point:** `src/main.tsx` imports `style.css` as it is, plus the font CSS for weights 400, 500 and 600.
- **Build checks:** a small Vite plugin replaces the `build.py` checks, which require a non-empty array with the right row shape. `DATA=other.json npm run build` replaces `--data`.
- **Scripts:** `dev`, `build` (`tsc -b && vite build`), `preview`, `lint`, `lint:fix`, `test` (Vitest), `test:e2e` (Playwright).

## Phase 2: map outlines as a bundled asset

`tools/build-geodata.mjs` turns the ECharts world map and the amCharts Antarctica outline into `src/data/world.json`.

- **Size:** the ECharts outlines keep their compact encoding and are decoded at runtime.
- **Antarctica:** the polar cap is computed once, at this stage.

The following code is removed because it can no longer fail: the ECharts shim, the dynamic `import()`, the Antarctica sketch, the "outline could not load" note and the `hasD3` fallback paths.

## Phase 3: `src/lib/`, the pure TypeScript port

| File | Contents |
|---|---|
| `constants.ts` | All tuning constants and `NOTABLE` |
| `format.ts` | `fmtKt`, `fmtDate`, `fmtYM`, `fmtLL`, `fmtEvery`, the Wikipedia link as data instead of HTML |
| `geo.ts` | Natural Earth projection, path builders, `sunUp`, ring decoding |
| `globe.ts` | d3-geo projection, ring fixing and simplification, detail levels |
| `orbits.ts` | Kepler maths, `orbitOf`, `orbitPosAt`, planets |
| `freq.ts` | `countGE`, the power-law fit, chart layout |
| `domains.ts` | `energyDomain`, `timeDomain` |
| `data.ts` | `parseApi`, `localStorage` load and validation, the `Ev` event model |

The code moves over nearly line for line, with types added. The golden Vitest tests must pass before Phase 4 starts.

## Phase 4: state

| Layer | Holds | Read by |
|---|---|---|
| `settingsStore` (zustand, reactive) | Tab, map view, disc scale, Tunguska, Wikipedia only, spin, well-measured only, slider positions and preset "exact" values, playback speed and mode, `pb.on`/`pb.playing`, dataset and meta | Components, through selectors |
| `snapshotStore` (zustand, reactive) | Results of each filter pass: count, share, largest event, histogram counts, readouts, orbit counts, shown events | Figures, sliders, readouts, frequency chart |
| `engine` (plain mutable object) | Flat zoom and pan, globe rotation and zoom, orbit zoom, playhead, effect items, approach markers, DOM node references, render dirty flags | Imperative hooks, animation loop |

`filterPass()` replaces today's `update()`. It runs whenever settings change and on every playback frame. Each time, it changes the dot and orbit classes and opacity directly, then publishes one snapshot.

## Phase 5: hooks

- **`useAnimationLoop`:** one `requestAnimationFrame` loop with `wake()`, the same as today. The spin, playback, effects and render-flush steps register with it.
- **`useGestures(ref, handlers)`:** a port of `gestures()`, covering pointer drag, pinch, wheel, double-click and the click slop.
- **`useResize`, `useMediaQuery`:** for the narrow layout and the reduced-motion setting.
- **Tooltip:** a small store holding the owner, key, content and pinned state.
  - Content is rendered as JSX.
  - Its position is updated imperatively on pointer move.
  - Each view hosts it through `createPortal`, which replaces today's code that moves the tooltip element between views.

## Phase 6: components

**Declarative:**
- `App`, `Header` (with `Figures`), `Tabs`, `PlaybackBar`
- `Segmented`, `Toggle`, `RangeSlider` (histogram, ticks, presets)
- `MapLegend`, `MapOptions`, `OrbitLegend`, `OrbitOptions`
- `FreqFigures`, `FreqTable`, `DataPanel`, `Notes`, `Credits`

**Rendered once, then updated through hooks:**
- `map/`: `MapView`, `MapBase`, `MapDots`, `TunguskaMarker`, `FxLayer`. `MapDots` draws the dots largest first and keeps their ids for `<use href>`.
- `orbit/`: `OrbitView`, `OrbitPaths`, `ApproachLayer`, `SkyChart`.
- `freq/FreqChart`: the layout is declarative and recomputes on resize; the crosshair and keyboard handling are imperative.

**Download button:** it keeps today's behaviour and is shown only when `window.claude?.use('downloads')` exists. A type declaration is added.

## Phase 7: matching the reference, then cleanup

1. Run Playwright against the new build. Fix differences until all screenshots and ARIA snapshots match, within a small tolerance.
2. Move the original files to `original/` at the repo root: `build.py`, `src/app.js`, `src/index.html` and `data/antarctica_sketch.json` are moved, and the files the new build still uses or has changed are copied there as first committed. `original/build.py` still builds the old page.
3. Once the new build matches the reference and the golden tests pass, delete the port's test scaffolding:
   - `tests/reference/`
   - `tests/e2e/`, including its screenshots, ARIA snapshots and text snapshots, and `playwright.config.ts`
   - `tools/golden.mjs`, which reads `original/src/app.js`
   - the `golden` and `test:e2e` scripts and the `@playwright/test` dependency

   `tests/golden/` and the Vitest golden tests stay, as unit tests for `src/lib/`. So does `tests/fixtures/fireball-api.json`, the input to the `parseApi` golden test.
4. Update the README: layout, scripts, how to build with another data file. Replace the "Reference tests" section with a short note on the golden tests.

## Risks

- **Dev-mode double effects:** React's development mode runs effects twice, so the imperative hooks must clean up and be safe to repeat.
- **Drawing order:** the order of the dots and orbits decides what can be hovered, so it has to match exactly.
- **Bundle size:** the file grows from about 170 KB to an estimated 500–600 KB, because React DOM, d3-geo, the fonts and the outlines are now inside it.
- **Playback timing:** `page.clock` must control `requestAnimationFrame` for the playback scenes to be repeatable. If it doesn't, a test-only hook sets the playhead directly.

## After the port

- **Fonts:** try alternatives to the embedded Barlow fonts, such as system fonts, subsetting or other faces.
- **Download:** make "Download shown events" work outside the Claude artifact host, using a Blob with `<a download>` and optionally `showSaveFilePicker`.
