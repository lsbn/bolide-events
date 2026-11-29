/* the recurrence figures, the method line and the table, below the chart */
import { useState } from "react";

import { FREQ } from "../../lib/constants.ts";
import { fmtEvery, fmtKt, fmtYM, sig2 } from "../../lib/format.ts";
import { brownRate, countGE } from "../../lib/freq.ts";
import { useSettings } from "../../state/settings.ts";
import { useSnapshot } from "../../state/snapshot.ts";
import { type FreqData, freqData, rateOf } from "./freqData.ts";

function Figures({ d }: { d: FreqData }) {
  const fig = (E: number, useFit: boolean) => {
    const r = useFit ? rateOf(d, E) : countGE(d.kts, E) / d.span;
    return !d.n ? "–" : useFit && !d.fit ? "no fit" : r > 0 ? "about " + fmtEvery(r) : "none shown";
  };
  return (
    <ul className="figs ffigs">
      <li>
        <b id="fq1">{fig(1, false)}</b>
        <span>1 kt or more, observed</span>
      </li>
      <li>
        <b id="fq10">{fig(10, false)}</b>
        <span>10 kt or more, observed</span>
      </li>
      <li>
        <b id="fqC">{fig(440, true)}</b>
        <span>Chelyabinsk-size (440 kt or more), fitted line</span>
      </li>
      <li>
        <b id="fqT">{fig(12000, true)}</b>
        <span>Tunguska-size (12 Mt or more), fitted line</span>
      </li>
    </ul>
  );
}

function Note({ d, lastYr }: { d: FreqData; lastYr: number }) {
  const { fit, span } = d;
  return (
    <p className="ocount fnote" id="fNote">
      {"Rates are the shown events divided by the length of the time window: "}
      <b>{`${sig2(span).toLocaleString("en")} years`}</b>
      {` (${fmtYM(d.a)} to ${fmtYM(Math.min(d.b, lastYr))}). ` +
        (fit
          ? "The fitted line is a power law matched to the "
          : `Fewer than ${FREQ.fitN} shown events reach ${fmtKt(Math.max(FREQ.fitMin, 0))} kt, too few to fit a line.`)}
      {fit && (
        <>
          <b>{fit.n.toLocaleString("en")}</b>
          {` shown events of ${fmtKt(fit.Emin)} kt or more: about `}
          <b>
            {`${((fit.n / span) * Math.pow(fit.Emin, fit.b)).toFixed(1)} E`}
            <sup>{`−${fit.b.toFixed(2)}`}</sup>
          </b>
          {" a year, against Brown et al.’s 3.7 E"}
          <sup>−0.90</sup>.
        </>
      )}
    </p>
  );
}

/* filled in when opened, and held still while playback runs */
function Table({ d }: { d: FreqData }) {
  const playing = useSettings((s) => s.pbPlaying);
  const [open, setOpen] = useState(false);
  const [t, setT] = useState<FreqData | null>(null);
  if (open && !playing && t !== d) setT(d);
  return (
    <details className="ftable" id="fTabWrap" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Show as a table</summary>
      <div className="ftscroll">
        <table id="fTab">
          {t && (
            <>
              <thead>
                <tr>
                  <th scope="col">At least</th>
                  <th scope="col">Events shown</th>
                  <th scope="col">Observed</th>
                  <th scope="col">Fitted line</th>
                  <th scope="col">Brown et al. 2002</th>
                </tr>
              </thead>
              <tbody>
                {FREQ.table.map((E) => {
                  const c = countGE(t.kts, E);
                  return (
                    <tr key={E}>
                      <th scope="row">{`${fmtKt(E)} kt`}</th>
                      <td>{c.toLocaleString("en")}</td>
                      <td>{c ? fmtEvery(c / t.span) : "–"}</td>
                      <td>{t.fit && E >= t.fit.Emin ? fmtEvery(rateOf(t, E)) : "–"}</td>
                      <td>{fmtEvery(brownRate(E))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </>
          )}
        </table>
      </div>
    </details>
  );
}

export function FreqPanel() {
  const set = useSettings((s) => s.data.set);
  const d = freqData(useSnapshot(), set);
  return (
    <>
      <Figures d={d} />
      <Note d={d} lastYr={set.last.yr} />
      <Table d={d} />
    </>
  );
}
