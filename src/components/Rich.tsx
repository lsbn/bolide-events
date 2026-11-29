import type { Rich as RichText } from "../lib/format.ts";

export function Rich({ text }: { text: RichText }) {
  return text.map((p, k) => (typeof p === "string" ? p : <b key={k}>{p.b}</b>));
}
