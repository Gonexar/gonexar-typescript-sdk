import type { JsonObject } from "../internal/json-read.js";
import type { EnrichmentNames, MeasurementUnits, OpenValue } from "./names.js";

/**
 * What the client asks the API to analyze in one call.
 *
 * The API runs every operation or none: a failing operation fails the whole request.
 */
export class AnalysisRequest {
  readonly operations: readonly Operation[];

  /** @throws RangeError if there is no operation. */
  constructor(...operations: Operation[]) {
    if (operations.length === 0) {
      throw new RangeError("An analysis request needs at least one operation.");
    }
    this.operations = operations;
  }

  toJSON(): Record<string, unknown> {
    return { operations: this.operations.map((operation) => operation.toJSON()) };
  }
}

export interface OperationOptions {
  /** The operation as the catalog names it (see `OperationNames`). */
  name: string;
  /** Sent as given. */
  input: JsonObject;
  /** Sent as given. */
  selection?: JsonObject | undefined;
  configuration?: ResultConfiguration | undefined;
  enrichments?: readonly Enrichment[] | undefined;
}

/**
 * One operation of a request, in the API's own terms.
 *
 * `input` and `selection` are sent as given, so an operation the SDK has no builder for can still
 * be sent. The builders in `Operations` fill these fields for the analyses the SDK supports.
 */
export class Operation {
  readonly name: string;
  readonly input: JsonObject;
  readonly selection: JsonObject | null;
  readonly configuration: ResultConfiguration | null;
  readonly enrichments: readonly Enrichment[];

  /** @throws RangeError if the name is blank or a number is not finite. */
  constructor({ name, input, selection, configuration, enrichments = [] }: OperationOptions) {
    if (!name.trim()) throw new RangeError("Operation name must not be blank.");
    this.name = name;
    // Copies: changing the caller's objects afterwards does not change this operation.
    this.input = jsonCopy(input);
    this.selection = selection === undefined ? null : jsonCopy(selection);
    this.configuration = configuration ?? null;
    this.enrichments = [...enrichments];
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      input: jsonCopy(this.input),
      ...(this.selection && { selection: jsonCopy(this.selection) }),
      ...(this.configuration && { configuration: this.configuration.toJSON() }),
      ...(this.enrichments.length > 0 && {
        enrichments: this.enrichments.map((enrichment) => enrichment.toJSON()),
      }),
    };
  }
}

/** JSON.stringify would silently send NaN and Infinity as null. */
function jsonCopy(value: JsonObject): JsonObject {
  const text = JSON.stringify(value, (key, item: unknown) => {
    if (typeof item === "number" && !Number.isFinite(item)) {
      throw new RangeError(`${key} must be a finite number, was ${item}.`);
    }
    return item;
  });
  return JSON.parse(text) as JsonObject;
}

/**
 * What each match carries besides its identity, in the operations that support it.
 *
 * Each option left out here is false. An operation without a configuration gets both from the API.
 *
 * CAR_REGULATORY_ASSESSMENT accepts it but never returns geometry or metadata.
 */
export class ResultConfiguration {
  readonly includeGeometry: boolean;
  readonly includeMetadata: boolean;

  constructor({
    includeGeometry = false,
    includeMetadata = false,
  }: { includeGeometry?: boolean; includeMetadata?: boolean } = {}) {
    this.includeGeometry = includeGeometry;
    this.includeMetadata = includeMetadata;
  }

  toJSON(): Record<string, unknown> {
    return { includeGeometry: this.includeGeometry, includeMetadata: this.includeMetadata };
  }
}

/**
 * A measurement the API adds to each match, in the operations that support it.
 *
 * Without a `unit`, the API uses its default. CAR_REGULATORY_ASSESSMENT supports no enrichment.
 */
export class Enrichment {
  readonly name: string;
  readonly unit: string | null;

  /** @throws RangeError if the name is blank. */
  constructor(
    name: OpenValue<typeof EnrichmentNames>,
    unit: OpenValue<typeof MeasurementUnits> | null = null,
  ) {
    if (!name.trim()) throw new RangeError("Enrichment name must not be blank.");
    this.name = name;
    this.unit = unit;
  }

  toJSON(): Record<string, unknown> {
    return { name: this.name, ...(this.unit !== null && { parameters: { unit: this.unit } }) };
  }
}
