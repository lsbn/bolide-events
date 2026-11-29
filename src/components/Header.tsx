import { useEffect, useState } from "react";

import { ANNOUNCE_MS } from "../lib/constants.ts";
import { fmtKt } from "../lib/format.ts";
import { useSettings } from "../state/settings.ts";
import { useSnapshot } from "../state/snapshot.ts";

function Figures() {
  const n = useSnapshot((s) => s.n),
    total = useSnapshot((s) => s.total),
    big = useSnapshot((s) => s.big);
  const count = useSettings((s) => s.data.set.ev.length);
  return (
    <ul className="figs">
      <li>
        <b id="fCount">{n.toLocaleString("en")}</b>
        <span>events shown</span>
      </li>
      <li>
        <b id="fShare">{total ? Math.round((n / total) * 100) + "%" : "–"}</b>
        <span id="fAllL">{`of all ${count.toLocaleString("en")} recorded with a location`}</span>
      </li>
      <li>
        <b id="fBig">{big ? fmtKt(big.kt) + " kt" : "none"}</b>
        <span id="fBigL">
          {big ? "largest in range, " + big.ds.slice(0, 4) : "largest in range"}
        </span>
      </li>
    </ul>
  );
}

/* the filter result, spoken after the controls have been still for a moment */
function Announcer() {
  const msg = useSnapshot((s) => s.announce);
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (msg == null) return;
    const t = setTimeout(() => setSaid(msg), ANNOUNCE_MS);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <p className="sr" id="announce" aria-live="polite">
      {said}
    </p>
  );
}

export function Header() {
  return (
    <>
      <h1>Bolide events</h1>
      <p className="dek">
        Each disc is a fireball (bolide) recorded by U.S. government sensors since 1988, the start
        of the public record. Size shows estimated impact energy; colour shows whether the Sun was
        up at that spot. Use the two sliders below the map to narrow the energy band and the time
        window, and the toggles to change disc sizing or add the 1908 Tunguska blast for scale. The
        second tab traces the objects back to their orbits around the Sun.
      </p>
      <Figures />
      <Announcer />
    </>
  );
}
