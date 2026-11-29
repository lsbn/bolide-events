import { BUILT_PULLED, type Notable, notableOf } from "./constants.ts";
import { decYear, parseUTC, planar, sunUp, unitVec, type Vec3 } from "./geo.ts";
import { type Orbit, orbitOf, reliableOrbit } from "./orbits.ts";

/* [date "YYYY-MM-DD HH:MM:SS" (UTC), lat, lon, radiated energy (1e10 J), impact energy (kt),
    altitude (km), vx, vy, vz (km/s, Earth-fixed)]; the last four may be null or missing */
export type Row =
  | [ds: string, lat: number, lon: number, rE: number, kt: number]
  | [
      ds: string,
      lat: number,
      lon: number,
      rE: number,
      kt: number,
      alt: number | null,
      vx: number | null,
      vy: number | null,
      vz: number | null,
    ];
export type Meta = { custom: boolean; label: string };

/* one event and everything derived from it that doesn't depend on the view */
export type Ev = {
  i: number;
  ds: string;
  lat: number;
  lon: number;
  rE: number;
  kt: number;
  alt: number | null;
  vx: number | null;
  vy: number | null;
  vz: number | null;
  t: number;
  px: number;
  py: number;
  yr: number;
  day: boolean;
  u: Vec3;
  notable: Notable | undefined;
  orb: Orbit | null;
  rel: boolean;
};

export function makeEvent(row: Row, i: number): Ev {
  const [ds, lat, lon, rE, kt, alt = null, vx = null, vy = null, vz = null] = row;
  const t = parseUTC(ds),
    [px, py] = planar(lon, lat);
  const e: Ev = {
    i,
    ds,
    lat,
    lon,
    rE,
    kt,
    alt,
    vx,
    vy,
    vz,
    t,
    px,
    py,
    yr: decYear(t),
    day: sunUp(t, lat, lon),
    u: unitVec(lon, lat),
    notable: notableOf(ds),
    orb: null,
    rel: false,
  };
  e.orb = orbitOf(e, t);
  e.rel = reliableOrbit(e);
  return e;
}

/* the dataset and the orderings the views draw it in */
export function buildDataset(rows: Row[]) {
  const ev = rows.map(makeEvent);
  const first = ev.reduce((a, b) => (b.ds < a.ds ? b : a)),
    last = ev.reduce((a, b) => (b.ds > a.ds ? b : a)),
    big = ev.reduce((a, b) => (b.kt > a.kt ? b : a));
  /* largest first, so smaller discs sit on top and stay hoverable */
  const order = ev.map((_e, i) => i).sort((a, b) => ev[b].kt - ev[a].kt);
  return {
    ev,
    first,
    last,
    big,
    order,
    byYr: ev.map((_e, i) => i).sort((a, b) => ev[a].yr - ev[b].yr),
    /* one orbit per event with a velocity, largest first */
    orbIdx: order.filter((i) => ev[i].orb),
  };
}
export type Dataset = ReturnType<typeof buildDataset>;

/* ----- data refresh: the viewer opens NASA's API and hands the JSON back */
export const DATE_RE = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;
export const BUILTIN_META: Meta = {
  custom: false,
  label: `built-in snapshot, NASA API pulled ${BUILT_PULLED}`,
};

export function parseApi(txt: string): Row[] {
  let j: unknown;
  try {
    j = JSON.parse(txt.trim());
  } catch (err) {
    throw new Error(
      "That is not valid JSON. Make sure you saved or copied the raw response from the NASA tab.",
      { cause: err },
    );
  }
  const F = (j as { fields?: unknown } | null)?.fields,
    R = (j as { data?: unknown } | null)?.data;
  if (!Array.isArray(F) || !Array.isArray(R))
    throw new Error("This JSON does not look like a response from NASA’s fireball API.");
  const need = ["date", "lat", "lat-dir", "lon", "lon-dir", "energy", "impact-e"],
    miss = need.filter((n) => F.indexOf(n) < 0);
  if (miss.length)
    throw new Error(
      "Missing fields: " + miss.join(", ") + ". Use the link above, which asks for locations.",
    );
  const [iD, iLa, iLd, iLo, iLod, iE, iK] = need.map((n) => F.indexOf(n));
  /* optional: altitude and entry velocity, used for the origin view */
  const [iA, iX, iY, iZ] = ["alt", "vx", "vy", "vz"].map((n) => F.indexOf(n));
  const opt = (r: unknown[], ix: number) => {
    if (ix < 0 || r[ix] == null) return null;
    const v = parseFloat(r[ix] as string);
    return Number.isFinite(v) ? v : null;
  };
  const rows: Row[] = [];
  for (const r of R as unknown[][]) {
    const ds = String(r[iD]),
      la = parseFloat(r[iLa] as string),
      lo = parseFloat(r[iLo] as string),
      rE = parseFloat(r[iE] as string),
      kt = parseFloat(r[iK] as string);
    if (
      !DATE_RE.test(ds) ||
      ![la, lo, rE, kt].every(Number.isFinite) ||
      la > 90 ||
      lo > 180 ||
      kt <= 0
    )
      continue;
    const vel = [opt(r, iX), opt(r, iY), opt(r, iZ)],
      hasV = vel.every((v) => v != null);
    rows.push([
      ds,
      Math.round(la * (r[iLd] === "S" ? -1 : 1) * 10) / 10,
      Math.round(lo * (r[iLod] === "W" ? -1 : 1) * 10) / 10,
      rE,
      kt,
      opt(r, iA),
      ...((hasV ? vel : [null, null, null]) as [number | null, number | null, number | null]),
    ]);
  }
  if (!rows.length) throw new Error("No usable events were found in this file.");
  return rows.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
export const latestOf = (rows: Row[]) => rows.reduce((m, r) => (r[0] > m ? r[0] : m), "");

/* the shape a stored refresh must have to be used */
export const isRows = (rows: unknown): rows is Row[] =>
  Array.isArray(rows) &&
  rows.length >= 1 &&
  rows.every(
    (r) =>
      Array.isArray(r) &&
      (r.length === 5 || r.length === 9) &&
      DATE_RE.test(r[0]) &&
      r.slice(1, 5).every(Number.isFinite) &&
      r.slice(5).every((v) => v == null || Number.isFinite(v)),
  );

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/* a refresh saved in this browser wins if it is at least as recent as the built-in data */
export function loadStored(
  store: Store,
  key: string,
  builtin: Row[],
): { rows: Row[]; meta: Meta } | null {
  try {
    const s = JSON.parse(store.getItem(key) || "null");
    if (s && isRows(s.rows) && latestOf(s.rows) >= latestOf(builtin))
      return {
        rows: s.rows,
        meta: {
          custom: true,
          label: `refreshed by you from the NASA API on ${String(s.loaded).replace(/[<>&"']/g, "")} (kept in this browser)`,
        },
      };
  } catch (_err) {
    /* unreadable or blocked storage: use the built-in data */
  }
  return null;
}
/* whether the browser kept it */
export function storeRows(store: Store, key: string, rows: Row[], loaded: string) {
  try {
    store.setItem(key, JSON.stringify({ rows, loaded }));
    return true;
  } catch (_err) {
    return false;
  }
}
