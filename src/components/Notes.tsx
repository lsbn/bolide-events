import { fmtDay } from "../lib/format.ts";
import { useSettings } from "../state/settings.ts";

export function Notes() {
  const { set, meta } = useSettings((s) => s.data);
  return (
    <>
      <h2 id="notesH">Notes</h2>
      <div className="notes">
        <section>
          <h3>The record</h3>
          <p>
            {"Currently loaded: "}
            <span id="dataNote">{`${set.ev.length.toLocaleString("en")} events with a reported location, ${fmtDay(set.first.ds)} to ${fmtDay(set.last.ds)}; ${meta.label}`}</span>
            .
          </p>
          <p>The record begins in 1988 and is thin before 1994, so the early years undercount.</p>
          <p>
            Impact energy is the estimated total, in kilotons of TNT; radiated energy is the light
            the sensors saw. For scale, the Hiroshima bomb was about 15 kt.
          </p>
        </section>
        <section>
          <h3>Impact map</h3>
          <p>Day or night comes from the Sun’s elevation at each event’s time and place.</p>
          <p>
            Logarithmic sizing grows the disc radius with the logarithm of energy; linear sizing
            makes disc area proportional to energy.
          </p>
          <p>
            The flat map uses the Natural Earth projection; the globe is an orthographic projection.
          </p>
          <p>
            Tunguska (30 June 1908, 60.90°N 101.91°E, about 00:14 UTC) predates the sensor record.
            Its energy is estimated at 3 to 30 Mt, most often 10 to 15, and it is drawn at 12 Mt. It
            is not counted in the figures and ignores the sliders.
          </p>
        </section>
        <section>
          <h3>Playback</h3>
          <p>
            Time moves at half a year per second at 1×, slowing briefly at events with a Wikipedia
            article.
          </p>
          <p>
            With “Fade out”, events disappear a year after they happen; with “Remain” they stay,
            dimming after a year.
          </p>
          <p>
            In the origin view each object travels along its orbit for the four months before it
            arrives.
          </p>
        </section>
        <section>
          <h3>Where they came from</h3>
          <p>
            Orbits use the entry velocity NASA reports for 359 of the events. It is converted from
            Earth’s rotating frame to a fixed one, traced back out of Earth’s gravity, and added to
            Earth’s orbital velocity on that date. The planets use mean orbital elements.
          </p>
          <p>
            Studies of the CNEOS data find directions reliable mainly after late 2017 or above about
            0.45 kt, so other orbits are hidden unless you turn off “Only well-measured orbits”.
          </p>
        </section>
        <section>
          <h3>How often</h3>
          <p>
            For each energy, the chart counts the shown events at least that large and divides by
            the length of the time window. It follows the energy and time sliders.
          </p>
          <p>
            The fitted line is a maximum-likelihood power law over the shown events of 0.5 kt or
            more. Below that the sensors miss more and more events, which is why the observed curve
            flattens at small energies.
          </p>
          <p>
            The Chelyabinsk and Tunguska figures extrapolate the line beyond most of the data; later
            studies suggest the largest impacts may be somewhat more common than a single power law
            predicts.
          </p>
        </section>
      </div>
    </>
  );
}

export function Credits() {
  return (
    <>
      <h2>Credits</h2>
      <ul className="credits">
        <li>
          <b>Data</b>{" "}
          <a href="https://cneos.jpl.nasa.gov/fireballs/">
            NASA JPL CNEOS Fireball and Bolide Data
          </a>
        </li>
        <li>
          <b>Reference curve</b> Brown, Spalding, ReVelle, Tagliaferri and Worden,{" "}
          <a href="https://doi.org/10.1038/nature01238">
            “The flux of small near-Earth objects colliding with the Earth”
          </a>
          , Nature 420, 294–296 (2002)
        </li>
        <li>
          <b>Country outlines</b> <a href="https://echarts.apache.org/">Apache ECharts</a> world map
        </li>
        <li>
          <b>Antarctica</b>{" "}
          <a href="https://www.npmjs.com/package/@amcharts/amcharts5-geodata">amCharts 5 geodata</a>
          {" ("}
          <a href="https://cdn.jsdelivr.net/npm/@amcharts/amcharts5-geodata@5.1.6/LICENSE">
            licence
          </a>
          )
        </li>
        <li>
          <b>Globe</b> <a href="https://d3js.org/d3-geo">d3-geo</a>
        </li>
        <li>
          <b>Event links</b> Wikipedia, checked on 28 Nov 2026; where an event has no English
          article, another language is linked with its code
        </li>
        <li>
          <b>Type</b> Barlow and Barlow Condensed, via{" "}
          <a href="https://fontsource.org/">Fontsource</a>
        </li>
        <li>
          <b>Inspired by</b> the NASA/JPL{" "}
          <a href="https://en.wikipedia.org/wiki/File:SmallAsteroidImpacts-Frequency-Bolide-20141114.jpg">
            “Small Asteroid Impacts 1994–2013”
          </a>{" "}
          map
        </li>
      </ul>
    </>
  );
}
