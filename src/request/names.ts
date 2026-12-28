/**
 * The API's own names, as plain strings.
 *
 * The public surface does not depend on a closed enum, so a value the catalog adds can be sent
 * before the SDK lists it here.
 */

/** The listed values, which editors suggest, or any other string. */
export type OpenValue<T extends Record<string, string>> = T[keyof T] | (string & {});

/** Operations the SDK has builders and interpreters for. */
export const OperationNames = {
  CAR_REGULATORY_ASSESSMENT: "CAR_REGULATORY_ASSESSMENT",
  LOCATION_INTERSECTS: "LOCATION_INTERSECTS",
  LOCATION_PROXIMITY: "LOCATION_PROXIMITY",
  ROUTE_INTERSECTS: "ROUTE_INTERSECTS",
} as const;

/** Resources a match can come from (`Resource.type`). */
export const ResourceTypes = {
  AREA: "AREA",
  CONSERVATION_UNITY_BR: "CONSERVATION_UNITY_BR",
  EMBARGOS_ICMBIO: "EMBARGOS_ICMBIO",
  INDIGENOUS_LANDS_BR: "INDIGENOUS_LANDS_BR",
  PRISON: "PRISON",
  SIGEF: "SIGEF",
  /** Not an API name: a record of a resource this version of the SDK does not recognize. */
  UNKNOWN: "UNKNOWN",
} as const;

/** Enrichments of the location and route analyses (`Enrichment.name`). */
export const EnrichmentNames = {
  AREA: "AREA",
  PERIMETER: "PERIMETER",
} as const;

/** Units of an enrichment: AREA takes the square ones, PERIMETER the linear ones. */
export const MeasurementUnits = {
  METER: "METER",
  KILOMETER: "KILOMETER",
  SQUARE_METER: "SQUARE_METER",
  SQUARE_KILOMETER: "SQUARE_KILOMETER",
} as const;

/** Values of the `classifications` filter of `AreaSelection`. */
export const AreaClassifications = {
  MILITARY: "MILITARY",
  LAW_ENFORCEMENT: "LAW_ENFORCEMENT",
  CORRECTIONAL_FACILITY: "CORRECTIONAL_FACILITY",
  CRITICAL_INFRASTRUCTURE: "CRITICAL_INFRASTRUCTURE",
  SECURITY_FACILITY: "SECURITY_FACILITY",
  ENVIRONMENTAL_PROTECTION: "ENVIRONMENTAL_PROTECTION",
  CONSERVATION: "CONSERVATION",
  FOREST: "FOREST",
  WATER_PROTECTION: "WATER_PROTECTION",
  TRANSPORT_INFRASTRUCTURE: "TRANSPORT_INFRASTRUCTURE",
  ENERGY_INFRASTRUCTURE: "ENERGY_INFRASTRUCTURE",
  TELECOMMUNICATION_INFRASTRUCTURE: "TELECOMMUNICATION_INFRASTRUCTURE",
  WATER_INFRASTRUCTURE: "WATER_INFRASTRUCTURE",
  RESIDENTIAL: "RESIDENTIAL",
  COMMERCIAL: "COMMERCIAL",
  INDUSTRIAL: "INDUSTRIAL",
  INSTITUTIONAL: "INSTITUTIONAL",
  RURAL: "RURAL",
  HEALTHCARE: "HEALTHCARE",
  EDUCATIONAL: "EDUCATIONAL",
  CULTURAL: "CULTURAL",
  RECREATIONAL: "RECREATIONAL",
  DISASTER_AFFECTED: "DISASTER_AFFECTED",
  HAZARDOUS_MATERIAL: "HAZARDOUS_MATERIAL",
  CONSTRUCTION: "CONSTRUCTION",
  GENERAL: "GENERAL",
  UNCLASSIFIED: "UNCLASSIFIED",
} as const;

/** Values of the `ownerships` filter of `AreaSelection`. */
export const AreaOwnerships = {
  FEDERAL_GOVERNMENT: "FEDERAL_GOVERNMENT",
  STATE_GOVERNMENT: "STATE_GOVERNMENT",
  MUNICIPAL_GOVERNMENT: "MUNICIPAL_GOVERNMENT",
  OTHER_PUBLIC_ENTITY: "OTHER_PUBLIC_ENTITY",
  PRIVATE: "PRIVATE",
  COMMUNITY: "COMMUNITY",
  PUBLIC_PRIVATE: "PUBLIC_PRIVATE",
  NON_GOVERNMENTAL_ORGANIZATION: "NON_GOVERNMENTAL_ORGANIZATION",
  INTERNATIONAL_ORGANIZATION: "INTERNATIONAL_ORGANIZATION",
  SHARED: "SHARED",
  UNCLASSIFIED: "UNCLASSIFIED",
  UNKNOWN: "UNKNOWN",
} as const;

/** Values of the `establishmentTypes` filter of `PrisonSelection`. */
export const PrisonEstablishmentTypes = {
  PROVISIONAL_DETENTION: "PROVISIONAL_DETENTION",
  CLOSED_REGIME: "CLOSED_REGIME",
  SEMI_OPEN_REGIME: "SEMI_OPEN_REGIME",
  OPEN_REGIME: "OPEN_REGIME",
  SECURITY_MEASURE: "SECURITY_MEASURE",
  MULTIPLE_REGIMES: "MULTIPLE_REGIMES",
  CRIMINOLOGICAL_EXAMINATION: "CRIMINOLOGICAL_EXAMINATION",
  PATRONAGE: "PATRONAGE",
  OTHER: "OTHER",
} as const;

/** Values of the `targetSexes` filter of `PrisonSelection`. */
export const PrisonTargetSexes = {
  MALE: "MALE",
  FEMALE: "FEMALE",
  MIXED: "MIXED",
} as const;
