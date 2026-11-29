import { type RefObject, useEffect, useRef } from "react";

/* calls back with the element's content box whenever it changes size */
export function useResize(
  ref: RefObject<Element | null>,
  onResize: (box: DOMRectReadOnly) => void,
) {
  const latest = useRef(onResize);
  useEffect(() => {
    latest.current = onResize;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => latest.current(entry.contentRect));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
}
