import { describe, expect, test } from "vitest";
import { type Interpreter, Interpreters, OperationResult, type Resource } from "../../src/index.js";
import * as car from "../car-fixtures.js";
import {
  AREA,
  AREA_ID,
  CONSERVATION_UNIT,
  EMBARGO,
  INDIGENOUS_LAND,
  match,
  POLYGON,
  PRISON,
  SIGEF,
  SIGEF_FIELDS,
  value,
} from "../geographic-fixtures.js";

function views(resource: Resource): Record<string, object | null> {
  return {
    AREA: resource.asArea(),
    PRISON: resource.asPrison(),
    CONSERVATION_UNITY_BR: resource.asConservationUnit(),
    EMBARGOS_ICMBIO: resource.asEmbargo(),
    INDIGENOUS_LANDS_BR: resource.asIndigenousLand(),
    SIGEF: resource.asSigefParcel(),
  };
}

/** The only view available, with the type it belongs to. */
function onlyView(resource: Resource): [string, object | null][] {
  return Object.entries(views(resource)).filter(([, view]) => view !== null);
}

function without(record: object, ...keys: string[]): object {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !keys.includes(key)));
}

describe("CAR_REGULATORY_ASSESSMENT", () => {
  const interpret = (answer: unknown) =>
    new OperationResult("CAR_REGULATORY_ASSESSMENT", answer).interpret(
      Interpreters.CAR_REGULATORY_ASSESSMENT,
    );

  test("reads each match in the order the API sent", () => {
    const matches = [car.CONSERVATION_UNIT, car.EMBARGO, car.INDIGENOUS_LAND];
    const result = interpret({ matches });
    expect(result.matchCount).toBe(3);
    expect(result.matches.map(({ resource }) => resource.type)).toEqual(
      matches.map(({ resource }) => resource),
    );
    expect(result.matches[1]).toMatchObject(car.EMBARGO.analysis);
  });

  test.each([car.CONSERVATION_UNIT, car.EMBARGO, car.INDIGENOUS_LAND])(
    "the typed view of $resource carries every field of its own resource only",
    (record) => {
      const { resource } = interpret({ matches: [record] }).matches[0]!;
      const fields = without(record, "resource", "analysis");
      expect(resource.fields).toEqual(fields);
      expect(resource.resourceId).toBeNull();
      expect(onlyView(resource)).toEqual([[record.resource, fields]]);
    },
  );

  test("null, missing and new fields do not break the reading", () => {
    const record = {
      resource: "INDIGENOUS_LANDS_BR",
      terraiNom: null,
      superficie: "mistyped",
      newField: 1,
      analysis: { relation: "INTERSECTING", areaHa: 1, percent: 2, new: true },
    };
    const { resource } = interpret({ matches: [record] }).matches[0]!;
    expect(resource.asIndigenousLand()).toMatchObject({
      terraiNom: null,
      superficie: null,
      terraiCod: null,
    });
    expect(resource.fields["newField"]).toBe(1);
  });

  test("a number JavaScript cannot hold reads as missing", () => {
    const huge: unknown = JSON.parse(`1${"0".repeat(400)}`);
    const { resource } = interpret({ matches: [{ ...car.CONSERVATION_UNIT, haTotal: huge }] })
      .matches[0]!;
    expect(resource.asConservationUnit()?.haTotal).toBeNull();
    const analysis = { ...car.CONSERVATION_UNIT.analysis, areaHa: huge };
    expect(() => interpret({ matches: [{ ...car.CONSERVATION_UNIT, analysis }] })).toThrow(/needs/);
  });

  test("a resource the SDK does not know stays readable in fields", () => {
    const { resource } = interpret({ matches: [{ ...car.EMBARGO, resource: "NEW" }] }).matches[0]!;
    expect(resource.type).toBe("NEW");
    expect(onlyView(resource)).toEqual([]);
    expect(resource.fields["numeroEmb"]).toBe("000005");
  });

  test.each([
    [null, /no matches list/],
    [{}, /no matches list/],
    [{ matches: ["x"] }, /match 0 is not an object/],
    [{ matches: [{ analysis: {} }] }, /no resource/],
    [{ matches: [{ resource: "X" }] }, /no analysis/],
    [{ matches: [{ resource: "X", analysis: { relation: "INTERSECTING" } }] }, /needs/],
  ])("unexpected shape %j is refused", (answer, message) => {
    expect(() => interpret(answer)).toThrow(message);
  });
});

describe("location and route analyses", () => {
  const all: Interpreter<{ matches: readonly unknown[]; matchCount: number }>[] = [
    Interpreters.LOCATION_INTERSECTS,
    Interpreters.LOCATION_PROXIMITY,
    Interpreters.ROUTE_INTERSECTS,
  ];

  function resourceOf(entity: object, enrichments = {}): Resource {
    const answer = value(match(entity, { relation: "INTERSECTING" }));
    return new OperationResult("LOCATION_INTERSECTS", answer, enrichments).interpret(
      Interpreters.LOCATION_INTERSECTS,
    ).matches[0]!.resource;
  }

  test("LOCATION_INTERSECTS", () => {
    const answer = value(
      match(AREA, { relation: "INTERSECTING" }),
      match(PRISON, { relation: "WITHIN_RADIUS" }),
    );
    const result = new OperationResult("LOCATION_INTERSECTS", answer).interpret(
      Interpreters.LOCATION_INTERSECTS,
    );
    expect(result.matchCount).toBe(2);
    expect(result.matches).toMatchObject([
      { relation: "INTERSECTING", isInside: true },
      { relation: "WITHIN_RADIUS", isInside: false },
    ]);
  });

  test("LOCATION_PROXIMITY", () => {
    // The API omits a side it cannot tell: the point is exactly on the record's center.
    const answer = value(
      match(AREA, { distanceMeters: 0 }),
      match(PRISON, { distanceMeters: 376.6, side: "SOUTH" }),
    );
    const result = new OperationResult("LOCATION_PROXIMITY", answer).interpret(
      Interpreters.LOCATION_PROXIMITY,
    );
    expect(result.matches).toMatchObject([
      { distanceMeters: 0, side: null },
      { distanceMeters: 376.6, side: "SOUTH" },
    ]);
  });

  test("ROUTE_INTERSECTS", () => {
    const crossed = {
      intersected: true,
      distanceMeters: 0,
      closestPointWkt: "POINT(-46.6405 -23.549)",
      intersectionGeometryWkt: "LINESTRING(-46.6405 -23.549, -46.6375 -23.549)",
      intersectionLengthMeters: 306.3,
      routeLengthMeters: 612.6,
      percentRouteInside: 50,
      bearingAtClosestPoint: 90,
    };
    const near = { intersected: false, distanceMeters: 387.6, intersectionGeometryWkt: null };
    const answer = value(match(AREA, { ...crossed, newField: 1 }), match(PRISON, near));
    const { matches } = new OperationResult("ROUTE_INTERSECTS", answer).interpret(
      Interpreters.ROUTE_INTERSECTS,
    );
    expect(matches).toHaveLength(2);
    expect(without(matches[0]!, "resource")).toEqual(crossed);
    expect(matches[1]).toMatchObject({ ...near, percentRouteInside: null });
  });

  test.each([
    ["AREA", AREA],
    ["PRISON", PRISON],
    ["CONSERVATION_UNITY_BR", CONSERVATION_UNIT],
    ["EMBARGOS_ICMBIO", EMBARGO],
    ["INDIGENOUS_LANDS_BR", INDIGENOUS_LAND],
    ["SIGEF", SIGEF],
  ])("%s is recognized and has only its own view", (type, entity) => {
    const resource = resourceOf(entity);
    expect(resource).toMatchObject({ type, resourceId: entity.resourceId, title: entity.title });
    expect(resource.fields).toEqual(entity);
    expect(onlyView(resource).map(([name]) => name)).toEqual([type]);
  });

  test("a record the SDK does not recognize stays readable", () => {
    const resource = resourceOf({ resourceId: "id", title: "GRU", icao: "SBGR" });
    expect(resource).toMatchObject({ type: "UNKNOWN", title: "GRU", fields: { icao: "SBGR" } });
    expect(onlyView(resource)).toEqual([]);
  });

  test("area, prison and SIGEF views", () => {
    expect(resourceOf(AREA).asArea()).toEqual({ ...without(AREA, "resourceId"), polygon: POLYGON });
    expect(resourceOf(PRISON).asPrison()).toEqual(without(PRISON, "resourceId"));
    expect(resourceOf(SIGEF).asSigefParcel()).toEqual(SIGEF_FIELDS);
  });

  test("labels keep only text", () => {
    expect(resourceOf({ ...AREA, labels: { pt: "a", en: 1 } }).asArea()?.labels).toEqual({
      pt: "a",
    });
    expect(resourceOf({ ...AREA, labels: null }).asArea()?.labels).toEqual({});
  });

  test("enrichments reach the record they measure", () => {
    const enrichments = {
      AREA: { unit: "SQUARE_METER", values: { [AREA_ID]: 1250.5, other: 1 } },
      PERIMETER: { unit: "METER", values: { other: 2 } },
      NO_VALUES: {},
      FUTURE: "another shape",
    };
    expect(resourceOf(AREA, enrichments).measurements).toEqual({
      AREA: { value: 1250.5, unit: "SQUARE_METER" },
    });
    expect(resourceOf(AREA).measurements).toEqual({});
  });

  test.each(all)("$operation: nothing found is an empty result", (interpreter) => {
    const result = new OperationResult(interpreter.operation, value()).interpret(interpreter);
    expect(result).toEqual({ matches: [], matchCount: 0 });
  });

  describe.each(all)("$operation", (interpreter) => {
    test.each([
      [null, /no matches list/],
      [{}, /no matches list/],
      [value("x"), /match 0 is not an object/],
      [value({ entity: AREA }), /no analysis/],
      [value(match(null)), /no entity with a resourceId/],
      [value(match({ title: "x" })), /no entity with a resourceId/],
    ])("unexpected shape %j is refused", (answer, message) => {
      expect(() =>
        new OperationResult(interpreter.operation, answer).interpret(interpreter),
      ).toThrow(message);
    });
  });

  test("LOCATION_INTERSECTS needs the relation", () => {
    const result = new OperationResult("LOCATION_INTERSECTS", value(match(AREA)));
    expect(() => result.interpret(Interpreters.LOCATION_INTERSECTS)).toThrow(/no relation/);
  });
});

describe("Interpreter", () => {
  test("the interpreter of another operation is refused", () => {
    const result = new OperationResult("OTHER", { matches: [] });
    expect(() => result.interpret(Interpreters.CAR_REGULATORY_ASSESSMENT)).toThrow(
      /cannot read a OTHER result/,
    );
  });

  test("a client can write its own", () => {
    const count: Interpreter<number> = {
      operation: "OTHER",
      interpret: (result) => (result.value as unknown[]).length,
    };
    expect(new OperationResult("OTHER", [1, 2]).interpret(count)).toBe(2);
  });
});
