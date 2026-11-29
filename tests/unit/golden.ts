/* the golden files were written with JSON.stringify, non-finite numbers as strings; compare through the same encoding */
export const asJson = <T>(v: T): unknown =>
  JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "number" && !isFinite(x) ? String(x) : x)));
export const num = (v: number | string) => (typeof v === "string" ? Number(v) : v);
