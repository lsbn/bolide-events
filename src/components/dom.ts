/* memoising DOM setters for nodes the views update imperatively: skip writes when the value hasn't changed */
const attrs = new WeakMap<Element, Record<string, string>>();
const styles = new WeakMap<Element, Record<string, string>>();
const memo = (map: WeakMap<Element, Record<string, string>>, el: Element) => {
  let m = map.get(el);
  if (!m) map.set(el, (m = {}));
  return m;
};
export const setA = (el: Element, k: string, v: string) => {
  const m = memo(attrs, el);
  if (m[k] !== v) {
    m[k] = v;
    el.setAttribute(k, v);
  }
};
export const setS = (el: HTMLElement | SVGElement, k: "display" | "opacity", v: string) => {
  const m = memo(styles, el);
  if (m[k] !== v) {
    m[k] = v;
    el.style[k] = v;
  }
};
export const setDisabled = (el: HTMLButtonElement | null, v: boolean) => {
  if (el && el.disabled !== v) el.disabled = v;
};
export const NS = "http://www.w3.org/2000/svg";
/* the viewBox point under a screen point */
export const vbPoint = (
  svg: SVGSVGElement,
  cx: number,
  cy: number,
  fallback: { x: number; y: number },
) => {
  const m = svg.getScreenCTM();
  if (!m) return fallback;
  const q = new DOMPoint(cx, cy).matrixTransform(m.inverse());
  return { x: q.x, y: q.y };
};
