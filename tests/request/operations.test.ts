import { describe, expect, test } from "vitest";
import {
  AnalysisRequest,
  AreaClassifications,
  AreaSelection,
  ConservationUnitSelection,
  DETECTION_DISTANCES_METERS,
  EmbargoSelection,
  Enrichment,
  EnrichmentNames,
  IndigenousLandSelection,
  MeasurementUnits,
  MultiPolygon,
  MultiResourceSelection,
  Operation,
  Operations,
  Point,
  PrisonSelection,
  ResultConfiguration,
  Route,
  type Selection,
  SigefSelection,
} from "../../src/index.js";
import { PROPERTY, PROPERTY_RINGS } from "../car-fixtures.js";

const POINT = new Point({ latitude: -23.5489, longitude: -46.6388 });
const ROUTE = Route.of([
  new Point({ latitude: -23.549, longitude: -46.642 }),
  new Point({ latitude: -23.549, longitude: -46.636 }),
]);
const selection = new PrisonSelection();

describe("Operations", () => {
  test("carRegulatoryAssessment matches the catalog", () => {
    expect(Operations.carRegulatoryAssessment(new MultiPolygon([PROPERTY])).toJSON()).toEqual({
      name: "CAR_REGULATORY_ASSESSMENT",
      input: { geometry: `MULTIPOLYGON(${PROPERTY_RINGS})` },
      selection: { resource: "MULTI_RESOURCE" },
    });
  });

  test.each([POINT, "POLYGON((0 0, 0 1, 1 1, 0 0))", null])(
    "carRegulatoryAssessment accepts only polygons",
    (geometry) => {
      expect(() => Operations.carRegulatoryAssessment(geometry as never)).toThrow(
        /Polygon or a MultiPolygon/,
      );
    },
  );

  test("locationIntersects with every option", () => {
    const operation = Operations.locationIntersects({
      location: POINT,
      radiusDetection: 200,
      selection: new AreaSelection({ classifications: [AreaClassifications.MILITARY] }),
      configuration: new ResultConfiguration({ includeGeometry: true }),
      enrichments: [new Enrichment(EnrichmentNames.AREA, MeasurementUnits.SQUARE_METER)],
    });
    expect(operation.toJSON()).toEqual({
      name: "LOCATION_INTERSECTS",
      input: { geometry: "POINT(-46.6388 -23.5489)", radiusDetection: 200 },
      selection: { resource: "AREA", classifications: ["MILITARY"] },
      configuration: { includeGeometry: true, includeMetadata: false },
      enrichments: [{ name: "AREA", parameters: { unit: "SQUARE_METER" } }],
    });
  });

  test("locationProximity", () => {
    const operation = Operations.locationProximity({ location: POINT, threshold: 500, selection });
    expect(operation.toJSON()).toEqual({
      name: "LOCATION_PROXIMITY",
      input: { geometry: "POINT(-46.6388 -23.5489)", threshold: 500 },
      selection: { resource: "PRISON" },
    });
  });

  test("routeIntersects", () => {
    const operation = Operations.routeIntersects({
      route: ROUTE,
      radiusDetection: 50,
      selection: new ConservationUnitSelection(),
    });
    expect(operation.toJSON()).toEqual({
      name: "ROUTE_INTERSECTS",
      input: {
        geometry: "MULTILINESTRING((-46.642 -23.549, -46.636 -23.549))",
        radiusDetection: 50,
      },
      selection: { resource: "CONSERVATION_UNITY_BR" },
    });
  });

  test.each([0, 49, 75, 501, 1000, -50, "100", null])("distance %j is refused", (given) => {
    expect(DETECTION_DISTANCES_METERS).toEqual([50, 100, 150, 200, 250, 300, 350, 400, 450, 500]);
    const meters = given as number;
    expect(() =>
      Operations.locationIntersects({ location: POINT, radiusDetection: meters, selection }),
    ).toThrow(/radiusDetection must be 50 to 500/);
    expect(() =>
      Operations.locationProximity({ location: POINT, threshold: meters, selection }),
    ).toThrow(/threshold must be 50 to 500/);
    expect(() =>
      Operations.routeIntersects({ route: ROUTE, radiusDetection: meters, selection }),
    ).toThrow(/radiusDetection must be 50 to 500/);
  });

  test("the wrong geometry is refused", () => {
    const location = ROUTE as never;
    expect(() =>
      Operations.locationIntersects({ location, radiusDetection: 50, selection }),
    ).toThrow(/location must be a Point, was Route/);
    expect(() => Operations.locationProximity({ location, threshold: 50, selection })).toThrow(
      /location must be a Point, was Route/,
    );
    expect(() =>
      Operations.routeIntersects({ route: POINT as never, radiusDetection: 50, selection }),
    ).toThrow(/route must be a Route, was Point/);
  });

  test.each([new MultiResourceSelection(), { resource: "PRISON" }, null])(
    "a selection that does not name one resource is refused",
    (wrong) => {
      expect(() =>
        Operations.locationIntersects({
          location: POINT,
          radiusDetection: 50,
          selection: wrong as Selection,
        }),
      ).toThrow(/selection must name one resource/);
    },
  );
});

describe("selections", () => {
  test.each<[Selection, object]>([
    [
      new AreaSelection({ classifications: ["MILITARY"], ownerships: ["PRIVATE"] }),
      { resource: "AREA", classifications: ["MILITARY"], ownerships: ["PRIVATE"] },
    ],
    [
      new PrisonSelection({ establishmentTypes: ["CLOSED_REGIME"], targetSexes: ["MALE"] }),
      { resource: "PRISON", establishmentTypes: ["CLOSED_REGIME"], targetSexes: ["MALE"] },
    ],
    [
      new ConservationUnitSelection({
        ufs: ["MG"],
        esferas: ["Federal"],
        grupos: ["Uso Sustentável"],
        categorias: ["Floresta"],
      }),
      {
        resource: "CONSERVATION_UNITY_BR",
        ufs: ["MG"],
        esferas: ["Federal"],
        grupos: ["Uso Sustentável"],
        categorias: ["Floresta"],
      },
    ],
    [
      new EmbargoSelection({
        ufs: ["PA"],
        anos: ["2023"],
        tiposInfracao: ["Flora"],
        origens: ["Papel"],
      }),
      {
        resource: "EMBARGOS_ICMBIO",
        ufs: ["PA"],
        anos: ["2023"],
        tiposInfracao: ["Flora"],
        origens: ["Papel"],
      },
    ],
    [
      new IndigenousLandSelection({
        ufs: ["MT"],
        etnias: ["Kokama"],
        fases: ["Regularizada"],
        modalidades: ["Reserva"],
      }),
      {
        resource: "INDIGENOUS_LANDS_BR",
        ufs: ["MT"],
        etnias: ["Kokama"],
        fases: ["Regularizada"],
        modalidades: ["Reserva"],
      },
    ],
    [
      new SigefSelection({
        naturezas: ["PARTICULAR"],
        situacoes: ["IMOVEL REGISTRADO"],
        statuses: ["CERTIFICADA"],
        tiposEnvio: ["WEB"],
      }),
      {
        resource: "SIGEF",
        naturezas: ["PARTICULAR"],
        situacoes: ["IMOVEL REGISTRADO"],
        statuses: ["CERTIFICADA"],
        tiposEnvio: ["WEB"],
      },
    ],
  ])("%o uses the names of the catalog", (given, expected) => {
    expect(given.toJSON()).toEqual(expected);
  });

  test("the filter the catalog requires", () => {
    expect(() => new AreaSelection({})).toThrow(/needs at least one filter/);
    expect(() => new SigefSelection({ naturezas: [] })).toThrow(/needs at least one filter/);
  });

  test("a lone string is not a filter", () => {
    expect(() => new AreaSelection({ classifications: "MILITARY" as never })).toThrow(
      /classifications must be an array or a Set/,
    );
  });

  test.each([[[2023]], [[null]], [[undefined]], [new Set([2023])]])(
    "filter values %o that are not strings are refused",
    (values) => {
      expect(() => new EmbargoSelection({ anos: values as never })).toThrow(
        /anos must have only strings/,
      );
    },
  );

  test("changing the payload does not change the selection", () => {
    const sigef = new SigefSelection({ naturezas: ["PARTICULAR"] });
    (sigef.toJSON()["naturezas"] as string[]).length = 0;
    expect(sigef.toJSON()).toEqual({ resource: "SIGEF", naturezas: ["PARTICULAR"] });
  });

  test("a misspelled filter is refused instead of selecting everything", () => {
    const filters = { targetSex: ["MALE"] } as object;
    expect(() => new PrisonSelection(filters)).toThrow(/PRISON has no filter targetSex/);
  });

  test("a selection keeps its own values without repetition", () => {
    const values = ["MILITARY", "FOREST", "MILITARY"];
    const area = new AreaSelection({ classifications: values, ownerships: new Set(["PRIVATE"]) });
    values.length = 0;
    expect(area.filters).toEqual({
      classifications: ["MILITARY", "FOREST"],
      ownerships: ["PRIVATE"],
    });
  });
});

describe("Operation", () => {
  test("a request needs an operation", () => {
    expect(() => new AnalysisRequest()).toThrow(/at least one operation/);
  });

  test("a custom operation is sent as given", () => {
    const operation = new Operation({
      name: "NEW_ANALYSIS",
      input: { geometry: "POINT(0 0)" },
      selection: { resource: "NEW" },
      configuration: new ResultConfiguration(),
      enrichments: [new Enrichment("AREA", "SQUARE_METER"), new Enrichment("PERIMETER")],
    });
    expect(operation.toJSON()).toEqual({
      name: "NEW_ANALYSIS",
      input: { geometry: "POINT(0 0)" },
      selection: { resource: "NEW" },
      configuration: { includeGeometry: false, includeMetadata: false },
      enrichments: [{ name: "AREA", parameters: { unit: "SQUARE_METER" } }, { name: "PERIMETER" }],
    });
    expect(new Operation({ name: "X", input: {} }).toJSON()).toEqual({ name: "X", input: {} });
  });

  test("neither the caller's objects nor the payload change the operation", () => {
    const input = { values: [1] };
    const operation = new Operation({ name: "X", input, selection: { filters: ["A"] } });
    input.values.push(2);
    const payload = operation.toJSON() as { input: { values: number[] } };
    payload.input.values.push(3);
    expect(operation.toJSON()).toEqual({
      name: "X",
      input: { values: [1] },
      selection: { filters: ["A"] },
    });
  });

  test("blank names and numbers JSON cannot carry are refused", () => {
    expect(() => new Operation({ name: " ", input: {} })).toThrow(/Operation name/);
    expect(() => new Enrichment("")).toThrow(/Enrichment name/);
    expect(() => new Operation({ name: "X", input: { radius: NaN } })).toThrow(/radius must be/);
  });
});
