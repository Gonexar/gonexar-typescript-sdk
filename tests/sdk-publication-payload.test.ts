import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  build,
  type Page,
  readAnalyses,
  readPage,
  readProject,
} from "../scripts/ci/sdk-publication-payload.ts";

const PAGE = readPage();
const ANALYSES = readAnalyses(readFileSync("src/request/operations.ts", "utf8"));
const PROJECT = {
  version: "0.1.0",
  minNode: "22.12",
  maxTestedNode: "26",
  commit: "496308e9b457a8ea9e9b09f6b2490ea7021dd59b",
};

describe("SDK publication payload", () => {
  test("a release points to the published package", () => {
    const payload = build(PAGE, ANALYSES, PROJECT, "2026-12-28T00:40:00Z");
    expect(payload.sdk).toMatchObject({ id: "gonexar-typescript-sdk", platform: "typescript" });
    expect(payload.publication).toMatchObject({
      repository: "NPM",
      dependency: "npm install gonexar@0.1.0",
    });
    expect(payload.release).toEqual({
      version: "0.1.0",
      channel: "BETA",
      tag: "v0.1.0",
      commit: PROJECT.commit,
      publishedAt: "2026-12-28T00:40:00Z",
      releaseUrl: "https://www.npmjs.com/package/gonexar/v/0.1.0",
    });
  });

  test("a dry run claims no publication", () => {
    const payload = build(PAGE, ANALYSES, PROJECT);
    expect(payload.publication.repository).toBe("LOCAL");
    expect(payload.release).toMatchObject({ tag: null, publishedAt: null, releaseUrl: null });
  });

  test("the compatibility comes from package.json and the CI matrix", () => {
    const { compatibility } = build(PAGE, ANALYSES, readProject());
    expect(compatibility.node.minVersion).toMatch(/^\d+\.\d+$/);
    expect(compatibility.node.maxTestedVersion).toMatch(/^\d+$/);
  });

  test("each capability describes the code", () => {
    const { capabilities } = build(PAGE, ANALYSES, PROJECT);
    expect(capabilities.map(({ implementation }) => implementation.method)).toEqual([
      "carRegulatoryAssessment",
      "locationIntersects",
      "locationProximity",
      "routeIntersects",
    ]);
    expect(capabilities[0]).toMatchObject({
      name: "CAR_REGULATORY_ASSESSMENT",
      implementation: {
        signature: "carRegulatoryAssessment(geometry: Polygon | MultiPolygon): Operation",
      },
      parameters: [{ name: "geometry", type: "Polygon | MultiPolygon", required: true }],
      returns: { type: "Operation" },
    });
    // The fields of the options object are the parameters.
    expect(capabilities[3]?.parameters).toMatchObject([
      { name: "route", type: "Route", required: true, hasDefault: false },
      { name: "radiusDetection", type: "number", required: true },
      { name: "selection", type: "Selection", required: true },
      { name: "configuration", type: "ResultConfiguration", required: false, nullable: false },
      { name: "enrichments", type: "readonly Enrichment[]", required: false, hasDefault: true },
    ]);
  });

  test("texts that do not match the code are all reported", () => {
    const page: Page = structuredClone(PAGE);
    const text = page.capabilities["carRegulatoryAssessment"]!;
    text.parameters["radius"] = { en: "Radius" };
    text.name = "UNKNOWN";
    page.capabilities["removed"] = structuredClone(text);
    delete page.capabilities["routeIntersects"];
    expect(() => build(page, ANALYSES, PROJECT)).toThrow(
      expect.objectContaining({
        errors: [
          "Operations.removed does not exist",
          "carRegulatoryAssessment describes [geometry, radius], not [geometry]",
          "UNKNOWN is not in OperationNames",
          "no texts for Operations.routeIntersects",
        ],
      }),
    );
  });

  test("every text exists in both languages", () => {
    const { messages } = PAGE.localization;
    expect(Object.keys(messages["pt-BR"]!)).toEqual(Object.keys(messages["en"]!));
    for (const { description, parameters, returns } of Object.values(PAGE.capabilities)) {
      for (const text of [description, returns, ...Object.values(parameters)]) {
        expect(Object.keys(text).sort()).toEqual(["en", "pt-BR"]);
      }
    }
  });
});
