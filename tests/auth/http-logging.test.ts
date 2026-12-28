import { expect, test, vi } from "vitest";
import {
  AnalysisRequest,
  Gonexar,
  GonexarConfig,
  HttpLogLevel,
  Operations,
} from "../../src/index.js";
import { carResponse, PROPERTY } from "../car-fixtures.js";

async function logged(httpLogLevel: HttpLogLevel): Promise<string[]> {
  const lines: string[] = [];
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json(carResponse())));
  Gonexar.initialize(
    new GonexarConfig({
      apiKey: "secret-key",
      httpLogLevel,
      httpLogger: (line) => {
        lines.push(line);
      },
    }),
  );
  await Gonexar.analyze(new AnalysisRequest(Operations.carRegulatoryAssessment(PROPERTY)));
  expect(lines.join("\n")).not.toContain("secret-key");
  return lines;
}

test("NONE logs nothing", async () => {
  expect(await logged(HttpLogLevel.NONE)).toEqual([]);
});

test("BASIC logs only the lines", async () => {
  expect(await logged(HttpLogLevel.BASIC)).toEqual([
    "--> POST https://api.gonexar.com/v1/analysis",
    "<-- 200 https://api.gonexar.com/v1/analysis",
  ]);
});

test("HEADERS redacts the key and leaves bodies out", async () => {
  const lines = await logged(HttpLogLevel.HEADERS);
  expect(lines).toContain("x-api-key: ██");
  expect(lines.join("\n")).not.toContain("POLYGON");
});

test("BODY logs both bodies", async () => {
  const lines = await logged(HttpLogLevel.BODY);
  expect(lines).toContain("x-api-key: ██");
  expect(lines.join("\n")).toContain("POLYGON");
  expect(lines.join("\n")).toContain('"matches"');
});
