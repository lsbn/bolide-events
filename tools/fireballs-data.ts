import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

const ID = "virtual:fireballs";
const RESOLVED = "\0" + ID;
const DATE_RE = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;

/** why a row doesn't have the shape the app expects, or null when it does */
function rowProblem(row: unknown): string | null {
  if (!Array.isArray(row)) return "is not an array";
  if (row.length !== 5 && row.length !== 9) return `has ${row.length} fields, expected 5 or 9`;
  if (typeof row[0] !== "string" || !DATE_RE.test(row[0]))
    return 'date is not "YYYY-MM-DD HH:MM:SS"';
  if (!row.slice(1, 5).every(Number.isFinite)) return "lat, lon or an energy is not a number";
  if (!row.slice(5).every((v) => v === null || Number.isFinite(v)))
    return "altitude or velocity is not a number or null";
  return null;
}

export function parseRows(text: string, file: string): unknown[] {
  let rows: unknown;
  try {
    rows = JSON.parse(text);
  } catch (err) {
    throw new Error(`${file}: not valid JSON (${(err as Error).message})`, { cause: err });
  }
  if (!Array.isArray(rows) || !rows.length)
    throw new Error(`${file}: expected a non-empty JSON array`);
  rows.forEach((row, i) => {
    const problem = rowProblem(row);
    if (problem) throw new Error(`${file}: row ${i} ${problem}: ${JSON.stringify(row)}`);
  });
  return rows;
}

/** serves the events file as `virtual:fireballs`, checked at build time; DATA=other.json picks another file */
export function fireballsData(file = process.env.DATA ?? "data/fireballs.json"): Plugin {
  const path = resolve(file);
  return {
    name: "fireballs-data",
    resolveId: (id) => (id === ID ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null;
      this.addWatchFile(path);
      const rows = parseRows(readFileSync(path, "utf8"), file);
      this.info(`${rows.length} events from ${file}`);
      return `export default ${JSON.stringify(rows)};`;
    },
  };
}
