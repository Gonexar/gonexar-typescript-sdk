/** A geometry the SDK sends to the API as WKT. Coordinates are WGS 84 degrees. */
export abstract class Geometry {
  /** The geometry in WKT, longitude first, as the API reads it. */
  abstract toWkt(): string;
}

/** A single position. In WKT, `POINT(longitude latitude)`. */
export class Point extends Geometry {
  readonly latitude: number;
  readonly longitude: number;

  /** @throws RangeError if a coordinate is outside the globe. */
  constructor({ latitude, longitude }: { latitude: number; longitude: number }) {
    super();
    this.latitude = checkedDegrees("Latitude", latitude, 90);
    this.longitude = checkedDegrees("Longitude", longitude, 180);
  }

  toWkt(): string {
    return `POINT(${coordinates(this)})`;
  }
}

/**
 * A polygon: an exterior ring and, optionally, the holes inside it.
 *
 * Each ring needs at least three different points. A ring whose last point is not the first one is
 * closed automatically.
 */
export class Polygon extends Geometry {
  readonly exterior: readonly Point[];
  readonly holes: readonly (readonly Point[])[];

  /** @throws RangeError if a ring has fewer than three different points. */
  constructor(exterior: readonly Point[], holes: readonly (readonly Point[])[] = []) {
    super();
    this.exterior = closedRing(exterior);
    this.holes = holes.map(closedRing);
  }

  toWkt(): string {
    return `POLYGON${rings(this)}`;
  }
}

/** One or more polygons analyzed as a single geometry, such as a property split in parts. */
export class MultiPolygon extends Geometry {
  readonly polygons: readonly Polygon[];

  /** @throws RangeError if there is no polygon. */
  constructor(polygons: readonly Polygon[]) {
    super();
    if (polygons.length === 0) throw new RangeError("A multipolygon needs at least one polygon.");
    this.polygons = [...polygons];
  }

  toWkt(): string {
    return `MULTIPOLYGON(${this.polygons.map(rings).join(", ")})`;
  }
}

/**
 * A route made of one or more lines, each with at least two different points.
 *
 * Sent as `MULTILINESTRING(...)`, the only route geometry ROUTE_INTERSECTS accepts.
 */
export class Route extends Geometry {
  readonly lines: readonly (readonly Point[])[];

  /** @throws RangeError if there is no line, or one without two different points. */
  constructor(lines: readonly (readonly Point[])[]) {
    super();
    if (lines.length === 0) throw new RangeError("A route needs at least one line.");
    if (lines.some((line) => differentPoints(line) < 2)) {
      throw new RangeError("Every line of a route needs at least two different points.");
    }
    this.lines = lines.map((line) => [...line]);
  }

  /** A route made of a single line through `points`. */
  static of(points: readonly Point[]): Route {
    return new Route([points]);
  }

  toWkt(): string {
    return `MULTILINESTRING(${this.lines.map(pointList).join(", ")})`;
  }
}

function checkedDegrees(name: string, value: number, limit: number): number {
  // The type is checked too: "-23.5" from a form would pass the comparison.
  if (typeof value !== "number" || !(Math.abs(value) <= limit)) {
    throw new RangeError(`${name} must be between -${limit} and ${limit}, was ${String(value)}.`);
  }
  return value;
}

function closedRing(points: readonly Point[]): readonly Point[] {
  const [first] = points;
  const last = points.at(-1);
  if (first === undefined || last === undefined || differentPoints(points) < 3) {
    throw new RangeError("Every ring of a polygon needs at least three different points.");
  }
  return coordinates(first) === coordinates(last) ? [...points] : [...points, first];
}

/** Compared as they are sent, so points that only differ past the 7th decimal count as one. */
function differentPoints(points: readonly Point[]): number {
  return new Set(points.map(coordinates)).size;
}

function rings(polygon: Polygon): string {
  return `(${[polygon.exterior, ...polygon.holes].map(pointList).join(", ")})`;
}

function pointList(points: readonly Point[]): string {
  return `(${points.map(coordinates).join(", ")})`;
}

function coordinates(point: Point): string {
  return `${format(point.longitude)} ${format(point.latitude)}`;
}

/** Plain decimal notation: `String(number)` switches to exponents for small values. */
function format(value: number): string {
  const text = value.toFixed(7).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
}
