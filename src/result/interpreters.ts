import { InterpretationError } from "../error/gonexar-error.js";
import {
  isObject,
  type JsonObject,
  optBoolean,
  optNumber,
  optObject,
  optString,
} from "../internal/json-read.js";
import { OperationNames, ResourceTypes } from "../request/names.js";
import type { Interpreter, OperationResult } from "./analysis-result.js";
import { type Measurement, Resource } from "./resource.js";

/**
 * CAR_REGULATORY_ASSESSMENT: the records the property overlaps.
 *
 * In the order conservation units, ICMBio embargoes, indigenous lands; within each, the largest
 * overlap first. With no record found, `matches` is empty.
 */
export interface CarRegulatoryResult {
  readonly matches: readonly CarRegulatoryMatch[];
  readonly matchCount: number;
}

/** How the property relates to one record. */
export interface CarRegulatoryMatch {
  /** Always `INTERSECTING`: only the records the polygon touches enter the answer. */
  readonly relation: string;
  /** Area of the intersection between the property and the record, in hectares. */
  readonly areaHa: number;
  /** How much `areaHa` represents of the property's area, from 0 to 100. */
  readonly percent: number;
  readonly resource: Resource;
}

/** LOCATION_INTERSECTS: the records the point is inside of or near. */
export interface LocationIntersectsResult {
  readonly matches: readonly LocationIntersectsMatch[];
  readonly matchCount: number;
}

/** How the point relates to one record. */
export interface LocationIntersectsMatch {
  /** `INTERSECTING` when the point is inside the record, `WITHIN_RADIUS` when only near. */
  readonly relation: string;
  /** Whether `relation` is `INTERSECTING`. */
  readonly isInside: boolean;
  readonly resource: Resource;
}

/** LOCATION_PROXIMITY: the records within the threshold, not sorted by distance. */
export interface LocationProximityResult {
  readonly matches: readonly LocationProximityMatch[];
  readonly matchCount: number;
}

/** How far the point is from one record, and on which side. */
export interface LocationProximityMatch {
  /** Minimum distance from the point to the record; zero when the point is inside it. */
  readonly distanceMeters: number | null;
  /**
   * Where the point is, seen from the center of the record: `NORTH`, `NORTHEAST`...
   *
   * Null when the point is exactly on the center.
   */
  readonly side: string | null;
  readonly resource: Resource;
}

/** ROUTE_INTERSECTS: the records the route crosses or passes near. */
export interface RouteIntersectsResult {
  readonly matches: readonly RouteIntersectsMatch[];
  readonly matchCount: number;
}

/** How the route relates to one record. Geometries are WKT; lengths are in meters. */
export interface RouteIntersectsMatch {
  /** True when the route crosses the record, false when it only passes near. */
  readonly intersected: boolean | null;
  /** Minimum distance between the route and the record; zero when the route crosses it. */
  readonly distanceMeters: number | null;
  /** The point of the route closest to the record. */
  readonly closestPointWkt: string | null;
  /** The part of the route inside the record; null or empty when it does not cross. */
  readonly intersectionGeometryWkt: string | null;
  readonly intersectionLengthMeters: number | null;
  readonly routeLengthMeters: number | null;
  /** How much of the route is inside the record, from 0 to 100. */
  readonly percentRouteInside: number | null;
  /** Direction of the route at the closest point, in degrees clockwise from north. */
  readonly bearingAtClosestPoint: number | null;
  readonly resource: Resource;
}

interface MatchesResult<M> {
  readonly matches: readonly M[];
  readonly matchCount: number;
}

/** An interpreter of `{matches: [...]}` that reads each match with `readMatch`. */
function matchesInterpreter<M>(
  operation: string,
  readMatch: (item: JsonObject, where: string, result: OperationResult) => M,
): Interpreter<MatchesResult<M>> {
  return {
    operation,
    interpret(result) {
      const items = isObject(result.value) ? result.value["matches"] : null;
      if (!Array.isArray(items)) {
        throw new InterpretationError(`${operation} value has no matches list.`);
      }
      const matches = items.map((item: unknown, index) => {
        const where = `${operation} match ${index}`;
        if (!isObject(item)) throw new InterpretationError(`${where} is not an object.`);
        return readMatch(item, where, result);
      });
      return { matches, matchCount: matches.length };
    },
  };
}

/** The record's fields come on the match itself, next to `resource` and `analysis`. */
function carRegulatoryMatch(item: JsonObject, where: string): CarRegulatoryMatch {
  const type = optString(item, "resource");
  if (type === null) throw new InterpretationError(`${where} has no resource.`);
  const analysis = requireAnalysis(item, where);
  const relation = optString(analysis, "relation");
  const areaHa = optNumber(analysis, "areaHa");
  const percent = optNumber(analysis, "percent");
  if (relation === null || areaHa === null || percent === null) {
    throw new InterpretationError(`${where} needs relation, areaHa and percent.`);
  }
  const fields = Object.fromEntries(
    Object.entries(item).filter(([key]) => key !== "resource" && key !== "analysis"),
  );
  return { relation, areaHa, percent, resource: new Resource(type, fields) };
}

/** Shared reading of `{matches: [{analysis, entity}]}` and of the enrichments. */
function geographicInterpreter<M>(
  operation: string,
  readMatch: (analysis: JsonObject, resource: Resource, where: string) => M,
): Interpreter<MatchesResult<M>> {
  return matchesInterpreter(operation, (item, where, { enrichments }) => {
    const analysis = requireAnalysis(item, where);
    const entity = optObject(item, "entity");
    const resourceId = entity && optString(entity, "resourceId");
    if (entity === null || resourceId === null) {
      throw new InterpretationError(`${where} has no entity with a resourceId.`);
    }
    const resource = new Resource(
      resourceType(entity),
      entity,
      resourceId,
      measurementsOf(enrichments, resourceId),
    );
    return readMatch(analysis, resource, where);
  });
}

function requireAnalysis(item: JsonObject, where: string): JsonObject {
  const analysis = optObject(item, "analysis");
  if (analysis === null) throw new InterpretationError(`${where} has no analysis.`);
  return analysis;
}

/**
 * A field every record of the resource has and that tells it from the ones after it: embargoes also
 * have nomeUc, so they come before conservation units.
 */
const IDENTIFYING_FIELDS = [
  ["classification", ResourceTypes.AREA],
  ["establishmentType", ResourceTypes.PRISON],
  ["numeroEmb", ResourceTypes.EMBARGOS_ICMBIO],
  ["nomeUc", ResourceTypes.CONSERVATION_UNITY_BR],
  ["terraiNom", ResourceTypes.INDIGENOUS_LANDS_BR],
  ["nomeArea", ResourceTypes.SIGEF],
] as const;

function resourceType(entity: JsonObject): string {
  const found = IDENTIFYING_FIELDS.find(([field]) => Object.hasOwn(entity, field));
  return found?.[1] ?? ResourceTypes.UNKNOWN;
}

/** Each enrichment is `{unit, values: {resourceId: number}}`. */
function measurementsOf(
  enrichments: JsonObject,
  resourceId: string,
): Readonly<Record<string, Measurement>> {
  return Object.fromEntries(
    Object.entries(enrichments).flatMap(([name, enrichment]) => {
      if (!isObject(enrichment)) return [];
      const value = optNumber(optObject(enrichment, "values") ?? {}, resourceId);
      return value === null ? [] : [[name, { value, unit: optString(enrichment, "unit") }]];
    }),
  );
}

/**
 * The interpreters of the analyses the SDK supports.
 *
 * Fields the API adds later are ignored here and stay readable in `OperationResult.value` and
 * `Resource.fields`.
 */
export const Interpreters: {
  readonly CAR_REGULATORY_ASSESSMENT: Interpreter<CarRegulatoryResult>;
  readonly LOCATION_INTERSECTS: Interpreter<LocationIntersectsResult>;
  readonly LOCATION_PROXIMITY: Interpreter<LocationProximityResult>;
  readonly ROUTE_INTERSECTS: Interpreter<RouteIntersectsResult>;
} = {
  CAR_REGULATORY_ASSESSMENT: matchesInterpreter(
    OperationNames.CAR_REGULATORY_ASSESSMENT,
    carRegulatoryMatch,
  ),
  LOCATION_INTERSECTS: geographicInterpreter(
    OperationNames.LOCATION_INTERSECTS,
    (analysis, resource, where) => {
      const relation = optString(analysis, "relation");
      if (relation === null) throw new InterpretationError(`${where} has no relation.`);
      return { relation, isInside: relation === "INTERSECTING", resource };
    },
  ),
  LOCATION_PROXIMITY: geographicInterpreter(
    OperationNames.LOCATION_PROXIMITY,
    (analysis, resource) => ({
      distanceMeters: optNumber(analysis, "distanceMeters"),
      side: optString(analysis, "side"),
      resource,
    }),
  ),
  ROUTE_INTERSECTS: geographicInterpreter(
    OperationNames.ROUTE_INTERSECTS,
    (analysis, resource) => ({
      intersected: optBoolean(analysis, "intersected"),
      distanceMeters: optNumber(analysis, "distanceMeters"),
      closestPointWkt: optString(analysis, "closestPointWkt"),
      intersectionGeometryWkt: optString(analysis, "intersectionGeometryWkt"),
      intersectionLengthMeters: optNumber(analysis, "intersectionLengthMeters"),
      routeLengthMeters: optNumber(analysis, "routeLengthMeters"),
      percentRouteInside: optNumber(analysis, "percentRouteInside"),
      bearingAtClosestPoint: optNumber(analysis, "bearingAtClosestPoint"),
      resource,
    }),
  ),
};
