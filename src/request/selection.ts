import {
  type AreaClassifications,
  type AreaOwnerships,
  type OpenValue,
  type PrisonEstablishmentTypes,
  type PrisonTargetSexes,
  ResourceTypes,
} from "./names.js";

/**
 * Which resource an operation analyzes and which of its records count.
 *
 * Filter values are the API's own strings, so a value added to the catalog works without a new SDK
 * release. Values of one filter are alternatives; different filters add up.
 */
export abstract class Selection {
  abstract toJSON(): Record<string, unknown>;
}

/** The resources are chosen by the analysis itself, so there are no filters. */
export class MultiResourceSelection extends Selection {
  toJSON(): Record<string, unknown> {
    return { resource: "MULTI_RESOURCE" };
  }
}

/** The values of one filter. */
export type FilterValues<T extends string = string> = readonly T[] | ReadonlySet<T>;

/** A resource and its filters, named as in the API. */
abstract class FilteredSelection<Name extends string> extends Selection {
  readonly resource: string;
  /** The values given to each filter, without repetition. */
  readonly filters: Readonly<Record<Name, readonly string[]>>;

  protected constructor(
    resource: string,
    names: readonly Name[],
    given: { readonly [N in Name]?: FilterValues | undefined },
    filterRequired = false,
  ) {
    super();
    // A misspelled filter would otherwise select every record.
    const unknown = Object.keys(given).filter(
      (name) => !(names as readonly string[]).includes(name),
    );
    if (unknown.length > 0) {
      throw new TypeError(`${resource} has no filter ${unknown.join(", ")}: ${names.join(", ")}.`);
    }
    this.resource = resource;
    this.filters = Object.fromEntries(
      names.map((name) => [name, checkedValues(name, given[name])]),
    ) as Record<Name, readonly string[]>;
    if (filterRequired && names.every((name) => this.filters[name].length === 0)) {
      throw new RangeError(`${resource} needs at least one filter: ${names.join(", ")}.`);
    }
  }

  toJSON(): Record<string, unknown> {
    // Copies: changing the payload does not change this selection.
    const given = Object.entries<readonly string[]>(this.filters)
      .filter(([, values]) => values.length > 0)
      .map(([name, values]) => [name, [...values]] as const);
    return { resource: this.resource, ...Object.fromEntries(given) };
  }
}

function checkedValues(name: string, values: FilterValues | undefined): readonly string[] {
  if (values === undefined) return [];
  // A lone string is a collection of characters, which the API would refuse.
  if (!Array.isArray(values) && !(values instanceof Set)) {
    throw new TypeError(`${name} must be an array or a Set of strings, was ${typeof values}.`);
  }
  const entries = new Set<unknown>(values);
  for (const entry of entries) {
    if (typeof entry !== "string") {
      throw new TypeError(`${name} must have only strings, had ${String(entry)}.`);
    }
  }
  return [...entries] as string[];
}

/**
 * Classified areas. The API requires at least one filter.
 *
 * See `AreaClassifications` and `AreaOwnerships`.
 */
export class AreaSelection extends FilteredSelection<"classifications" | "ownerships"> {
  /** @throws RangeError if no filter has a value. */
  constructor(filters: {
    classifications?: FilterValues<OpenValue<typeof AreaClassifications>>;
    ownerships?: FilterValues<OpenValue<typeof AreaOwnerships>>;
  }) {
    super(ResourceTypes.AREA, ["classifications", "ownerships"], filters, true);
  }
}

/**
 * Prisons, optionally filtered.
 *
 * See `PrisonEstablishmentTypes` and `PrisonTargetSexes`.
 */
export class PrisonSelection extends FilteredSelection<"establishmentTypes" | "targetSexes"> {
  constructor(
    filters: {
      establishmentTypes?: FilterValues<OpenValue<typeof PrisonEstablishmentTypes>>;
      targetSexes?: FilterValues<OpenValue<typeof PrisonTargetSexes>>;
    } = {},
  ) {
    super(ResourceTypes.PRISON, ["establishmentTypes", "targetSexes"], filters);
  }
}

/**
 * Conservation units, optionally filtered.
 *
 * Values are spelled as in the CNUC registry (`Proteção Integral`) and match the whole text of the
 * field: a unit in more than one state only matches its complete `uf`.
 */
export class ConservationUnitSelection extends FilteredSelection<
  "ufs" | "esferas" | "grupos" | "categorias"
> {
  constructor(
    filters: {
      ufs?: FilterValues;
      esferas?: FilterValues;
      grupos?: FilterValues;
      categorias?: FilterValues;
    } = {},
  ) {
    super(ResourceTypes.CONSERVATION_UNITY_BR, ["ufs", "esferas", "grupos", "categorias"], filters);
  }
}

/**
 * ICMBio embargoes, optionally filtered.
 *
 * Values are spelled as ICMBio publishes them and match the whole text of the field. Years are text
 * (`"2023"`).
 */
export class EmbargoSelection extends FilteredSelection<
  "ufs" | "anos" | "tiposInfracao" | "origens"
> {
  constructor(
    filters: {
      ufs?: FilterValues;
      anos?: FilterValues;
      tiposInfracao?: FilterValues;
      origens?: FilterValues;
    } = {},
  ) {
    super(ResourceTypes.EMBARGOS_ICMBIO, ["ufs", "anos", "tiposInfracao", "origens"], filters);
  }
}

/**
 * Indigenous lands, optionally filtered.
 *
 * Values are spelled as FUNAI publishes them (`Regularizada`) and match the whole text of the
 * field: a land in more than one state only matches its complete `ufSigla`.
 */
export class IndigenousLandSelection extends FilteredSelection<
  "ufs" | "etnias" | "fases" | "modalidades"
> {
  constructor(
    filters: {
      ufs?: FilterValues;
      etnias?: FilterValues;
      fases?: FilterValues;
      modalidades?: FilterValues;
    } = {},
  ) {
    super(ResourceTypes.INDIGENOUS_LANDS_BR, ["ufs", "etnias", "fases", "modalidades"], filters);
  }
}

/**
 * Parcels certified in INCRA's SIGEF. The API requires at least one filter.
 *
 * `naturezas` and `situacoes` take the public text (`PARTICULAR`, `IMOVEL REGISTRADO`); `statuses`
 * and `tiposEnvio` are spelled as in the source.
 */
export class SigefSelection extends FilteredSelection<
  "naturezas" | "situacoes" | "statuses" | "tiposEnvio"
> {
  /** @throws RangeError if no filter has a value. */
  constructor(filters: {
    naturezas?: FilterValues;
    situacoes?: FilterValues;
    statuses?: FilterValues;
    tiposEnvio?: FilterValues;
  }) {
    super(ResourceTypes.SIGEF, ["naturezas", "situacoes", "statuses", "tiposEnvio"], filters, true);
  }
}
