# Bolide events

Bolide events is a web page that shows the fireball and bolide events from the [NASA JPL CNEOS fireball data](https://cneos.jpl.nasa.gov/fireballs/). A bolide is a very bright meteor. You can see the events on a map, see the orbits of their objects, and see how frequently they occur.

**Open the page:** <https://lsbn.github.io/bolide-events/>

The page is one HTML file. The file contains all the data, scripts, fonts and map outlines. The page uses the network only when you open a link or get new data from NASA.

## Context

I read the Wikipedia article [Impact event](https://en.wikipedia.org/wiki/Impact_event). In that article, I found the NASA/JPL map of [small asteroid impacts from 1994 to 2013](https://en.wikipedia.org/wiki/File:SmallAsteroidImpacts-Frequency-Bolide-20141114.jpg). The map is a fixed image. I wanted a version of the map that I can zoom, filter and play in time order.

The first version of the page was a Claude artifact. The `original/` folder contains an export of that page. This repository is a refactor of that page with Vite, React and TypeScript. The interface and the behaviour of the page did not change.

To build the first version again, use `python3 original/build.py -o page.html`. If you do not use `-o`, the script writes over `original/dist/bolide-events.html`.

## Features

- **Impact map:** Each disc is one event. An orange disc is a daytime event and a blue disc is a night-time event. The size of the disc shows the impact energy.
  - You can use a flat map or a globe. You can zoom and pan both.
  - The disc size can be logarithmic or linear.
  - Optional: the Tunguska event of 1908, and only the events that have a Wikipedia article.
- **Where they came from:** The page calculates an orbit for each event that has velocity data. It shows the orbits around the Sun and a sky chart of the arrival directions.
- **How often:** A chart shows how frequently events of each energy occur. It shows the observed curve, a fitted power law and a reference curve from Brown et al. (2002).
- **Filters:** An energy slider and a time slider, each above a histogram, with presets. All the views use the same filters.
- **Playback:** The page shows the events in time order, at different speeds. Events can stay on the map or go away after one year.
- **Data:** You can get the latest data from NASA in your browser. You can download the events that the page shows, as a JSON file.
- **Display:** The page has a light theme and a dark theme. It also has a layout for phones.

## Quick start

You must have Node.js 22.12 or later. The CI workflow uses Node.js 26.

```
npm ci
npm run dev        # start the development server
npm run build      # write dist/bolide-events.html
npm run preview    # serve the built page
```

You can also open `dist/bolide-events.html` directly in a browser.

Other scripts:

| Script | What it does |
|---|---|
| `npm test` | Runs the Vitest tests. |
| `npm run lint` | Runs ESLint and Prettier. `npm run lint:fix` also corrects the files. |
| `npm run geodata` | Makes `src/data/world.json` again from the ECharts and amCharts files. |

`npm run geodata` downloads the two source files and makes sure that their SHA-256 values are correct. To read the files from a folder, use `npm run geodata -- --from DIR`.

### Golden tests

`tests/golden/` contains results from the maths of the original page: sun position, projection, orbits, frequency fit, formats, slider ranges and `parseApi`. The Vitest tests compare the code in `src/lib/` with these results. If a test fails, the new code does not give the same results as the original page.

## Data

`data/fireballs.json` contains the built-in data: 887 events from 15 April 1988 to 4 October 2026. This data came from the NASA API on 28 November 2026.

The file is a JSON array with one row for each event:

```
[date "YYYY-MM-DD HH:MM:SS" (UTC), lat, lon, radiated energy (10^10 J), impact energy (kt),
 altitude (km) or null, vx, vy, vz (km/s, Earth-fixed frame) or null]
```

Latitude and longitude are decimal degrees. North and east are positive. A row can also have only the first 5 fields.

To build the page with a different data file, use `DATA=other.json npm run build`. The build stops with an error if a row has an incorrect format.

### Refresh the data in the browser

The page cannot get data from NASA directly. Thus, the refresh has two steps in the **Refresh data** panel:

1. Open the NASA link in a new tab.
2. Save the tab as a file and drop the file on the page. You can also copy the text and paste it.

The browser keeps the new data in `localStorage`. The page uses it again when you open the page later.

The **Download** button writes the shown events in the same format as the NASA API. Thus, you can load a downloaded file again with **Refresh data**.

### Why 359 velocities but only 356 orbits

NASA reports an entry velocity for 359 of the events, but the orbit view draws 356 orbits. Three events have no orbit:

| Date (UTC) | Speed | Altitude |
|---|---|---|
| 2008-07-01 17:40 | 9.8 km/s | 36.1 km |
| 2014-06-26 05:54 | 11.2 km/s | 28.5 km |
| 2018-04-19 13:39 | 10.9 km/s | 31.5 km |

To get an orbit around the Sun, the page converts the velocity from Earth's rotating frame to a fixed one and then traces the object back out of Earth's gravity. That only works if the object arrived faster than escape speed at its altitude. For these three, the speed after the rotation correction is at or below escape speed, so they would have been bound to Earth rather than coming from interplanetary space. `orbitOf()` in `src/lib/orbits.ts` returns `null` for them.

That's physically implausible for a natural meteoroid, so the reported velocities are most likely wrong or very uncertain. The original page had the same three gaps.

## Credits

- **Data:** [NASA JPL CNEOS Fireball and Bolide Data](https://cneos.jpl.nasa.gov/fireballs/)
- **Reference curve:** Brown, Spalding, ReVelle, Tagliaferri and Worden, [“The flux of small near-Earth objects colliding with the Earth”](https://doi.org/10.1038/nature01238), Nature 420, 294–296 (2002)
- **Country outlines:** the [Apache ECharts](https://echarts.apache.org/) 4.9.0 world map (Apache License 2.0)
- **Antarctica outline:** [amCharts 5 geodata](https://www.npmjs.com/package/@amcharts/amcharts5-geodata) 5.1.6 (free amCharts licence, see [`src/data/LICENSE-amcharts`](src/data/LICENSE-amcharts))
- **Globe projection:** [d3-geo](https://d3js.org/d3-geo) (ISC licence)
- **Fonts:** Barlow and Barlow Condensed (SIL Open Font License 1.1), from [Fontsource](https://fontsource.org/)
- **Event links:** Wikipedia
- **Idea:** the NASA/JPL [“Small Asteroid Impacts 1994–2013”](https://en.wikipedia.org/wiki/File:SmallAsteroidImpacts-Frequency-Bolide-20141114.jpg) map

## Licence

The code in this repository is free to use under the [WTFPL v2](LICENSE). The data, the map outlines, the fonts and the other items in **Credits** have their own licences.
