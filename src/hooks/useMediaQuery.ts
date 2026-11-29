import { useSyncExternalStore } from "react";

export const NARROW = "(max-width:600px)";
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export const matches = (query: string) =>
  typeof matchMedia === "function" && matchMedia(query).matches;

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mq = matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => matches(query),
  );
}
