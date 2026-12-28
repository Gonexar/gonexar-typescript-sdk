import { expect, test } from "vitest";
import { parseResponse } from "../../src/internal/response-parser.js";

test.each([
  [[], /no results list/],
  [{ results: {} }, /no results list/],
  [{ results: ["x"] }, /Result 0 is not an object/],
  [{ results: [{ value: {} }] }, /no operation name/],
  [{ results: [{ operation: "X" }] }, /\(X\) has no value/],
  [{ results: [{ operation: "X", value: {}, enrichments: ["a"] }] }, /enrichments/],
])("unexpected envelope %j is refused", (body, message) => {
  expect(() => parseResponse(JSON.stringify(body), null, null)).toThrow(message);
});

test("value and enrichments stay raw and in order", () => {
  const body = {
    results: [
      { operation: "A", value: { new: 1 }, enrichments: { AREA: { unit: "M" } } },
      { operation: "B", value: null, enrichments: null },
    ],
  };
  expect(parseResponse(JSON.stringify(body), null, null).results).toEqual([
    { operation: "A", value: { new: 1 }, enrichments: { AREA: { unit: "M" } } },
    { operation: "B", value: null, enrichments: {} },
  ]);
});
