import type { Wiki } from "./constants.ts";

/* text with bold runs, rendered by the components (the old page built these as HTML) */
export type Rich = (string | { b: string })[];
export const richText = (r: Rich) => r.map((p) => (typeof p === "string" ? p : p.b)).join("");

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const n1 = (n: number) => n.toFixed(1);
export const fmtKt = (k: number) =>
  k >= 10
    ? Math.round(k).toLocaleString("en")
    : k >= 1
      ? k.toFixed(1).replace(/\.0$/, "")
      : k >= 0.1
        ? k.toFixed(2).replace(/0$/, "")
        : k.toFixed(3).replace(/0$/, "");
export const fmtDate = (ds: string) => {
  const [d, t] = ds.split(" ");
  const [y, m, dd] = d.split("-");
  return `${+dd} ${months[+m - 1]} ${y}, ${t.slice(0, 5)} UTC`;
};
export const fmtDay = (ds: string) => {
  const [y, m, dd] = ds.slice(0, 10).split("-");
  return `${+dd} ${months[+m - 1]} ${y}`;
};
export const fmtYM = (y: number) => {
  const yy = Math.floor(y),
    m = Math.min(11, Math.floor((y - yy) * 12));
  return `${months[m]} ${yy}`;
};
export const fmtLL = (la: number, lo: number) =>
  `${Math.abs(la).toFixed(1)}°${la >= 0 ? "N" : "S"}, ${Math.abs(lo).toFixed(1)}°${lo >= 0 ? "E" : "W"}`;
export const today = () => {
  const d = new Date();
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

export type WikiLink = { href: string; hreflang: string | null; text: string };
export const wikiLink = (w: Wiki): WikiLink => {
  const [l, p] = Array.isArray(w) ? w : ["en", w];
  return {
    href: `https://${l}.wikipedia.org/wiki/${p.split("#").map(encodeURIComponent).join("#")}`,
    hreflang: l === "en" ? null : l,
    text: `Wikipedia${l === "en" ? "" : ` [${l}]`}: ${(p.split("#")[1] || p).replace(/_/g, " ")} ↗`,
  };
};

export const sig2 = (y: number) =>
  y < 10 ? Math.round(y * 10) / 10 : y < 100 ? Math.round(y) : +y.toPrecision(2);
const every = (n: number, w: string) =>
  n === 1 ? `every ${w}` : `every ${n.toLocaleString("en")} ${w}s`;
/* "every 3 weeks", "every 1,300 years": a rate per year said as a waiting time */
export function fmtEvery(r: number) {
  if (!(r > 0) || !isFinite(r)) return "none";
  const yrs = 1 / r,
    days = yrs * 365.25;
  if (days < 1) {
    const n = r / 365.25;
    return `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} a day`;
  }
  if (days < 14) return every(Math.round(days), "day");
  if (days < 7 * 17) return every(Math.round(days / 7), "week");
  if (yrs < 2) {
    const mo = Math.round(yrs * 12);
    return mo === 12 ? "every year" : every(mo, "month");
  }
  return every(sig2(yrs), "year");
}
