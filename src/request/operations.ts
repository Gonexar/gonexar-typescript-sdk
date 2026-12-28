import { type Enrichment, Operation, type ResultConfiguration } from "./analysis-request.js";
import { type Geometry, MultiPolygon, Point, Polygon, Route } from "./geometry.js";
import { OperationNames } from "./names.js";
import { MultiResourceSelection, Selection } from "./selection.js";

/** Distances the API accepts for `radiusDetection` and `threshold`. */
export const DETECTION_DISTANCES_METERS: readonly number[] = Object.freeze([
  50, 100, 150, 200, 250, 300, 350, 400, 450, 500,
]);

export interface LocationIntersectsOptions {
  /** Point analyzed, sent as the operation `geometry`. */
  location: Point;
  /** Detection radius in meters: 50 to 500, in steps of 50 (`DETECTION_DISTANCES_METERS`). */
  radiusDetection: number;
  /** Records included in the analysis. */
  selection: Selection;
  /** What each match brings besides the record. Default: the API's, no geometry or metadata. */
  configuration?: ResultConfiguration | undefined;
  /** Measurements computed for each record found. */
  enrichments?: readonly Enrichment[] | undefined;
}

export interface LocationProximityOptions {
  /** Point analyzed, sent as the operation `geometry`. */
  location: Point;
  /** Maximum distance in meters: 50 to 500, in steps of 50 (`DETECTION_DISTANCES_METERS`). */
  threshold: number;
  /** Records included in the analysis. */
  selection: Selection;
  /** What each match brings besides the record. Default: the API's, no geometry or metadata. */
  configuration?: ResultConfiguration | undefined;
  /** Measurements computed for each record found. */
  enrichments?: readonly Enrichment[] | undefined;
}

export interface RouteIntersectsOptions {
  /** Route analyzed, sent as the operation `geometry`. */
  route: Route;
  /** Detection radius in meters: 50 to 500, in steps of 50 (`DETECTION_DISTANCES_METERS`). */
  radiusDetection: number;
  /** Records included in the analysis. */
  selection: Selection;
  /** What each match brings besides the record. Default: the API's, no geometry or metadata. */
  configuration?: ResultConfiguration | undefined;
  /** Measurements computed for each record found. */
  enrichments?: readonly Enrichment[] | undefined;
}

/**
 * Builders for the analyses the SDK supports.
 *
 * Each one fills an `Operation` with the input the API expects and checks locally what the catalog
 * fixes, so a wrong value fails here instead of costing a request: `TypeError` for a wrong kind of
 * geometry or selection, `RangeError` for a distance out of the list.
 */
export class Operations {
  /**
   * Which conservation units, ICMBio embargoes and indigenous lands a property overlaps.
   *
   * Every match brings the record, the overlapping area in hectares and how much of the property it
   * represents. The intersection is exact, with no approximation band. The analysis chooses the
   * resources it queries, so there is no selection to give.
   *
   * @param geometry The property's polygon, sent as the operation `geometry`.
   */
  static carRegulatoryAssessment(geometry: Polygon | MultiPolygon): Operation {
    const given: unknown = geometry;
    if (!(given instanceof Polygon || given instanceof MultiPolygon)) {
      throw new TypeError(`geometry must be a Polygon or a MultiPolygon, was ${kindOf(given)}.`);
    }
    return new Operation({
      name: OperationNames.CAR_REGULATORY_ASSESSMENT,
      input: { geometry: geometry.toWkt() },
      selection: new MultiResourceSelection().toJSON(),
    });
  }

  /**
   * Which records contain a point or lie within a detection radius of it.
   *
   * Every match says whether the point is inside the record (`INTERSECTING`) or only near it
   * (`WITHIN_RADIUS`).
   */
  static locationIntersects(options: LocationIntersectsOptions): Operation {
    checkGeometry("location", options.location, Point);
    checkDistance("radiusDetection", options.radiusDetection);
    return geographicOperation(
      OperationNames.LOCATION_INTERSECTS,
      options.location,
      { radiusDetection: options.radiusDetection },
      options,
    );
  }

  /** Which records lie within a distance of a point, how far each one is and on which side. */
  static locationProximity(options: LocationProximityOptions): Operation {
    checkGeometry("location", options.location, Point);
    checkDistance("threshold", options.threshold);
    return geographicOperation(
      OperationNames.LOCATION_PROXIMITY,
      options.location,
      { threshold: options.threshold },
      options,
    );
  }

  /**
   * Which records a route crosses or passes within a detection radius of.
   *
   * Every match brings the distance to the record and how much of the route is inside it.
   */
  static routeIntersects(options: RouteIntersectsOptions): Operation {
    checkGeometry("route", options.route, Route);
    checkDistance("radiusDetection", options.radiusDetection);
    return geographicOperation(
      OperationNames.ROUTE_INTERSECTS,
      options.route,
      { radiusDetection: options.radiusDetection },
      options,
    );
  }
}

/** An operation that looks for the records of one resource around a geometry. */
function geographicOperation(
  name: string,
  geometry: Geometry,
  distance: Readonly<Record<string, number>>,
  options: {
    selection: Selection;
    configuration?: ResultConfiguration | undefined;
    enrichments?: readonly Enrichment[] | undefined;
  },
): Operation {
  const selection: unknown = options.selection;
  if (!(selection instanceof Selection) || selection instanceof MultiResourceSelection) {
    throw new TypeError(
      "selection must name one resource, such as AreaSelection or PrisonSelection, " +
        `was ${kindOf(selection)}.`,
    );
  }
  return new Operation({
    name,
    input: { geometry: geometry.toWkt(), ...distance },
    selection: selection.toJSON(),
    configuration: options.configuration,
    enrichments: options.enrichments,
  });
}

function checkGeometry(
  field: string,
  geometry: unknown,
  expected: typeof Point | typeof Route,
): void {
  if (!(geometry instanceof expected)) {
    throw new TypeError(`${field} must be a ${expected.name}, was ${kindOf(geometry)}.`);
  }
}

function checkDistance(field: string, meters: number): void {
  if (!DETECTION_DISTANCES_METERS.includes(meters)) {
    throw new RangeError(`${field} must be 50 to 500 meters, in steps of 50, was ${meters}.`);
  }
}

function kindOf(value: unknown): string {
  return typeof value === "object" && value !== null ? value.constructor.name : typeof value;
}
