import { expect, test } from "vitest";
import { AnalysisRequest, Gonexar, Operations } from "../src/index.js";
import { PROPERTY } from "./car-fixtures.js";

// Alone in its file: each test file loads its own copy of the SDK, never initialized here.
test("using the SDK before initialize fails", async () => {
  expect(Gonexar.isInitialized).toBe(false);
  expect(() => Gonexar.config).toThrow(/not initialized/);
  const request = new AnalysisRequest(Operations.carRegulatoryAssessment(PROPERTY));
  await expect(Gonexar.analyze(request)).rejects.toThrow(/not initialized/);
});
