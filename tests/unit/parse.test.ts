import { expect, test } from "vitest";

import { parseApi } from "../../src/lib/data.ts";
import sample from "../fixtures/fireball-api.json?raw";
import golden from "../golden/parse.json";

const errorOf = (txt: string) => {
  try {
    parseApi(txt);
    return null;
  } catch (err) {
    return (err as Error).message;
  }
};
const fields = JSON.parse(sample).fields;

test("a saved NASA API response", () => {
  expect(parseApi(sample)).toEqual(golden.sample);
});

/* the edge-case rows behind golden.edgeRows: signs, rounding, partial velocities, and rows to skip */
test("edge-case rows", () => {
  const data = [
    ["2001-02-03 04:05:06", "1.5", "0.2", "10.04", "S", "20.06", "W", null, null, null, null, null],
    ["2001-02-03 04:05:07", "1.5", "0.2", "10", "N", "20", "E", "30", "15", "1", "2", "x"],
    ["2001-02-03 04:05:08", "1.5", "0.2", "10", "N", "20", "E", "30", "15", "1", "2", "3"],
    ["2001-02-03", "1.5", "0.2", "10", "N", "20", "E", null, null, null, null, null],
    ["2001-02-03 04:05:09", "1.5", "0", "10", "N", "20", "E", null, null, null, null, null],
    ["2001-02-03 04:05:10", "1.5", "0.2", "91", "N", "20", "E", null, null, null, null, null],
    ["2001-02-03 04:05:11", "1.5", "0.2", null, null, null, null, null, null, null, null, null],
    ["1999-12-31 23:59:59", "7", "0.3", "0", "N", "0", "E", null, null, null, null, null],
  ];
  expect(parseApi(JSON.stringify({ fields, data }))).toEqual(golden.edgeRows);
});

test("error messages", () => {
  expect({
    invalidJson: errorOf("not json"),
    notApi: errorOf('{"a":1}'),
    missingFields: errorOf('{"fields":["date","lat"],"data":[]}'),
    noRows: errorOf(JSON.stringify({ fields, data: [] })),
  }).toEqual(golden.errors);
});
