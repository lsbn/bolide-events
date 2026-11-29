import type { Wiki } from "../lib/constants.ts";
import { ORB_CLASS } from "../lib/constants.ts";
import type { Ev } from "../lib/data.ts";
import { fmtDate, fmtEvery, fmtKt, fmtLL, wikiLink } from "../lib/format.ts";
import { rad } from "../lib/math.ts";

export function WikiLink({ w }: { w: Wiki }) {
  const l = wikiLink(w);
  return (
    <a href={l.href} target="_blank" rel="noopener" hrefLang={l.hreflang ?? undefined}>
      {l.text}
    </a>
  );
}

export function EventTip({ e }: { e: Ev }) {
  return (
    <>
      <b>{`${fmtKt(e.kt)} kt`}</b> impact energy
      <br />
      <span className="m">{fmtDate(e.ds)}</span>
      <br />
      {`${fmtLL(e.lat, e.lon)} · ${e.day ? "daytime" : "night-time"}`}
      <br />
      <span className="m">{`Radiated ${(e.rE * 10).toLocaleString("en", { maximumFractionDigits: 1 })} GJ`}</span>
      {e.notable && (
        <>
          <br />
          <WikiLink w={e.notable.wiki} />
        </>
      )}
    </>
  );
}

export function TunguskaTip({ day }: { day: boolean }) {
  return (
    <>
      <b>Tunguska, 1908</b>
      <br />
      <span className="m">30 Jun 1908, about 00:14 UTC</span>
      <br />
      {`60.9°N, 101.9°E · ${day ? "daytime" : "night-time"}`}
      <br />
      Estimated 3–30 Mt, most often 10–15 Mt; drawn at 12 Mt (12,000 kt)
      <br />
      <span className="m">Before the sensor record</span>
      <br />
      <WikiLink w="Tunguska_event" />
    </>
  );
}

export function OrbitTip({ e }: { e: Ev }) {
  const o = e.orb!,
    deg = (x: number) => (x / rad).toFixed(1) + "°";
  return (
    <>
      <b>{`${fmtKt(e.kt)} kt`}</b>
      {` · ${fmtDate(e.ds)}`}
      <br />
      {ORB_CLASS[o.cls].label}
      <br />
      <span className="m">
        {o.cls === "hyp" ? (
          "Unbound orbit (eccentricity ≥ 1)"
        ) : (
          <>
            {`a ${o.a.toFixed(2)} AU · e ${o.e.toFixed(2)} · i ${deg(o.i)}`}
            <br />
            {`perihelion ${o.q.toFixed(2)} AU · aphelion ${o.Q.toFixed(2)} AU · period ${o.period!.toFixed(1)} yr`}
          </>
        )}
      </span>
      <br />
      <span className="m">{`Arrival speed ${o.vinf.toFixed(1)} km/s relative to Earth`}</span>
      {!e.rel && (
        <>
          <br />
          <span className="m">Measured before late 2017: orbit uncertain</span>
        </>
      )}
      {e.notable && (
        <>
          <br />
          <WikiLink w={e.notable.wiki} />
        </>
      )}
    </>
  );
}

/* a point on the frequency chart's curve for an event with a Wikipedia article */
export function FreqDotTip({ e, count }: { e: Ev; count: number }) {
  return (
    <>
      <EventTip e={e} />
      <br />
      <span className="m">
        {`${count.toLocaleString("en")}${count === 1 ? " (the largest shown)" : " shown events this large or larger"}`}
      </span>
    </>
  );
}

/* the frequency chart's crosshair: one row per curve */
export function CrossTip(p: {
  E: number;
  count: number;
  observed: number;
  fitted: number | null;
  fitLabel: string;
  brown: number;
}) {
  const row = (cls: string, r: number, label: string) => (
    <>
      <span className={`tk ${cls}`}></span>
      <b>{r > 0 && isFinite(r) ? fmtEvery(r) : "–"}</b> <span className="m">{label}</span>
    </>
  );
  return (
    <>
      <b>{`${fmtKt(p.E)} kt or more`}</b>
      <br />
      {row(
        "obs",
        p.observed,
        `observed (${p.count.toLocaleString("en")} event${p.count === 1 ? "" : "s"})`,
      )}
      <br />
      {p.fitted != null && (
        <>
          {row("fit", p.fitted, p.fitLabel)}
          <br />
        </>
      )}
      {row("ref", p.brown, "Brown et al. 2002")}
    </>
  );
}
