import { describe, expect, test } from "vitest";
import { MultiPolygon, Point, Polygon, Route } from "../../src/index.js";
import { PROPERTY, PROPERTY_RINGS } from "../car-fixtures.js";

const at = (latitude: number, longitude: number) => new Point({ latitude, longitude });

describe("geometry", () => {
  test.each([
    [90.1, 0],
    [-90.1, 0],
    [0, 180.1],
    [0, -180.1],
    [NaN, 0],
    ["-23.5" as unknown as number, 0],
  ])("point %s, %s is refused", (latitude, longitude) => {
    expect(() => at(latitude, longitude)).toThrow(/must be between/);
  });

  test("WKT is longitude first, in plain decimals", () => {
    expect(at(-23.5505, -46.6333).toWkt()).toBe("POINT(-46.6333 -23.5505)");
    expect(at(0.00001, -0.00000001).toWkt()).toBe("POINT(0 0.00001)");
    expect(at(10, 100).toWkt()).toBe("POINT(100 10)");
    expect(at(-90, 180).toWkt()).toBe("POINT(180 -90)");
  });

  test("a polygon closes an open ring and keeps a closed one", () => {
    expect(PROPERTY.toWkt()).toBe(`POLYGON${PROPERTY_RINGS}`);
    expect(new Polygon(PROPERTY.exterior)).toEqual(PROPERTY);
  });

  test("polygon with a hole", () => {
    const outer = [at(0, 0), at(0, 9), at(9, 9)];
    const hole = [at(2, 3), at(2, 4), at(3, 4)];
    expect(new Polygon(outer, [hole]).toWkt()).toBe(
      "POLYGON((0 0, 9 0, 9 9, 0 0), (3 2, 4 2, 4 3, 3 2))",
    );
  });

  test.each([
    [[]],
    [[at(0, 0), at(0, 1)]],
    [[at(0, 0), at(0, 1), at(0, 0)]],
    [[at(0, 0), at(0, 1), at(0, 1.00000001)]],
  ])("a ring without three different points is refused", (ring) => {
    expect(() => new Polygon(ring)).toThrow(/three different points/);
    expect(() => new Polygon(PROPERTY.exterior, [ring])).toThrow(/three different points/);
  });

  test("multipolygon", () => {
    expect(new MultiPolygon([PROPERTY, PROPERTY]).toWkt()).toBe(
      `MULTIPOLYGON(${PROPERTY_RINGS}, ${PROPERTY_RINGS})`,
    );
    expect(() => new MultiPolygon([])).toThrow(/at least one polygon/);
  });

  test("a geometry does not follow changes to the list given", () => {
    const points = [...PROPERTY.exterior];
    const polygon = new Polygon(points);
    points.length = 0;
    expect(polygon).toEqual(PROPERTY);
  });

  test("route", () => {
    const line = [at(0, 1), at(2, 3)];
    expect(Route.of(line).toWkt()).toBe("MULTILINESTRING((1 0, 3 2))");
    const route = new Route([line, [at(4, 5), at(6, 7)]]);
    line.length = 0;
    expect(route.toWkt()).toBe("MULTILINESTRING((1 0, 3 2), (5 4, 7 6))");
  });

  test("a route without a real line is refused", () => {
    expect(() => new Route([])).toThrow(/at least one line/);
    for (const points of [[], [at(0, 0)], [at(0, 0), at(0, 0.00000001)]]) {
      expect(() => Route.of(points)).toThrow(/two different points/);
    }
  });
});
