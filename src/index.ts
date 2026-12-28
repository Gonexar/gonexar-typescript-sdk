/**
 * Gonexar SDK for TypeScript and JavaScript.
 *
 * Call `Gonexar.initialize` once, then `Gonexar.analyze` for each analysis.
 */

export { GonexarConfig, type GonexarConfigOptions } from "./config.js";
export {
  GonexarError,
  type GonexarErrorDetails,
  InterpretationError,
  InvalidApiKeyError,
  InvalidRequestError,
  NetworkError,
  PlanRestrictionError,
  RateLimitedError,
  ServerError,
} from "./error/gonexar-error.js";
export { Gonexar } from "./gonexar.js";
export { HttpLogLevel } from "./http-log-level.js";
export type { JsonObject } from "./internal/json-read.js";
export { VERSION } from "./internal/version.js";
export {
  AnalysisRequest,
  Enrichment,
  Operation,
  type OperationOptions,
  ResultConfiguration,
} from "./request/analysis-request.js";
export { Geometry, MultiPolygon, Point, Polygon, Route } from "./request/geometry.js";
export {
  AreaClassifications,
  AreaOwnerships,
  EnrichmentNames,
  MeasurementUnits,
  type OpenValue,
  OperationNames,
  PrisonEstablishmentTypes,
  PrisonTargetSexes,
  ResourceTypes,
} from "./request/names.js";
export {
  DETECTION_DISTANCES_METERS,
  type LocationIntersectsOptions,
  type LocationProximityOptions,
  Operations,
  type RouteIntersectsOptions,
} from "./request/operations.js";
export {
  AreaSelection,
  ConservationUnitSelection,
  EmbargoSelection,
  type FilterValues,
  IndigenousLandSelection,
  MultiResourceSelection,
  PrisonSelection,
  Selection,
  SigefSelection,
} from "./request/selection.js";
export { AnalysisResult, type Interpreter, OperationResult } from "./result/analysis-result.js";
export {
  type CarRegulatoryMatch,
  type CarRegulatoryResult,
  Interpreters,
  type LocationIntersectsMatch,
  type LocationIntersectsResult,
  type LocationProximityMatch,
  type LocationProximityResult,
  type RouteIntersectsMatch,
  type RouteIntersectsResult,
} from "./result/interpreters.js";
export {
  type Area,
  type ConservationUnit,
  type Embargo,
  type IndigenousLand,
  type Measurement,
  type Prison,
  Resource,
  type SigefParcel,
} from "./result/resource.js";
