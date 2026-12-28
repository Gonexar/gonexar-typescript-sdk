import {
  type JsonObject,
  optInteger,
  optNumber,
  optObject,
  optString,
  stringMap,
} from "../internal/json-read.js";
import { ResourceTypes } from "../request/names.js";

/** A measured value of a record, such as its area. */
export interface Measurement {
  readonly value: number;
  /** The unit of `value` (see `MeasurementUnits`). */
  readonly unit: string | null;
}

/**
 * The record a match is about.
 *
 * `fields` holds the whole record as the API sent it; the `as...` methods read it into typed views.
 */
export class Resource {
  /**
   * The resource the record came from (see `ResourceTypes`).
   *
   * CAR_REGULATORY_ASSESSMENT names it. The location and route analyses do not, so the SDK
   * recognizes it by the record's fields, and it is `UNKNOWN` when it cannot.
   */
  readonly type: string;
  readonly fields: JsonObject;
  /** The record's stable id. CAR_REGULATORY_ASSESSMENT does not send it. */
  readonly resourceId: string | null;
  /** The enrichments computed for this record, by name (`AREA`, `PERIMETER`). */
  readonly measurements: Readonly<Record<string, Measurement | undefined>>;

  constructor(
    type: string,
    fields: JsonObject,
    resourceId: string | null = null,
    measurements: Readonly<Record<string, Measurement | undefined>> = {},
  ) {
    this.type = type;
    this.fields = fields;
    this.resourceId = resourceId;
    this.measurements = measurements;
  }

  /** The record's name, when the analysis sends one. */
  get title(): string | null {
    return optString(this.fields, "title");
  }

  /** This record as an area, or null if it is another kind of resource. */
  asArea(): Area | null {
    if (this.type !== ResourceTypes.AREA) return null;
    const { fields } = this;
    return {
      title: this.title,
      abstractText: optString(fields, "abstractText"),
      labels: stringMap(fields, "labels"),
      classification: optString(fields, "classification"),
      ownership: optString(fields, "ownership"),
      accessLevel: optString(fields, "accessLevel"),
      riskLevel: optString(fields, "riskLevel"),
      polygon: optObject(fields, "polygon"),
      metadata: optObject(fields, "metadata"),
    };
  }

  /** This record as a prison, or null if it is another kind of resource. */
  asPrison(): Prison | null {
    if (this.type !== ResourceTypes.PRISON) return null;
    const { fields } = this;
    return {
      title: this.title,
      abstractText: optString(fields, "abstractText"),
      labels: stringMap(fields, "labels"),
      officialCode: optString(fields, "officialCode"),
      establishmentType: optString(fields, "establishmentType"),
      targetSex: optString(fields, "targetSex"),
      polygon: optObject(fields, "polygon"),
      metadata: optObject(fields, "metadata"),
    };
  }

  /** This record as a conservation unit, or null if it is another kind of resource. */
  asConservationUnit(): ConservationUnit | null {
    if (this.type !== ResourceTypes.CONSERVATION_UNITY_BR) return null;
    const { fields } = this;
    return {
      ucId: optInteger(fields, "ucId"),
      nomeUc: optString(fields, "nomeUc"),
      cdCnuc: optString(fields, "cdCnuc"),
      situacao: optString(fields, "situacao"),
      uf: optString(fields, "uf"),
      criaAno: optString(fields, "criaAno"),
      criaAto: optString(fields, "criaAto"),
      haTotal: optNumber(fields, "haTotal"),
      matlantica: optNumber(fields, "matlantica"),
      doclegId: optInteger(fields, "doclegId"),
      dtCertOg: optString(fields, "dtCertOg"),
    };
  }

  /** This record as an ICMBio embargo, or null if it is another kind of resource. */
  asEmbargo(): Embargo | null {
    if (this.type !== ResourceTypes.EMBARGOS_ICMBIO) return null;
    const { fields } = this;
    return {
      numeroEmb: optString(fields, "numeroEmb"),
      numeroAi: optString(fields, "numeroAi"),
      nomeUc: optString(fields, "nomeUc"),
      cnuc: optString(fields, "cnuc"),
      tipoInfra: optString(fields, "tipoInfra"),
      descInf1: optString(fields, "descInf1"),
      descSan1: optString(fields, "descSan1"),
      processo: optString(fields, "processo"),
      data: optString(fields, "data"),
      municipio: optString(fields, "municipio"),
      uf: optString(fields, "uf"),
      origem: optString(fields, "origem"),
    };
  }

  /** This record as an indigenous land, or null if it is another kind of resource. */
  asIndigenousLand(): IndigenousLand | null {
    if (this.type !== ResourceTypes.INDIGENOUS_LANDS_BR) return null;
    const { fields } = this;
    return {
      terraiCod: optInteger(fields, "terraiCod"),
      terraiNom: optString(fields, "terraiNom"),
      etniaNome: optString(fields, "etniaNome"),
      faseTi: optString(fields, "faseTi"),
      modalidade: optString(fields, "modalidade"),
      faixaFron: optString(fields, "faixaFron"),
      municipio: optString(fields, "municipio"),
      ufSigla: optString(fields, "ufSigla"),
      superficie: optNumber(fields, "superficie"),
      dataAtual: optString(fields, "dataAtual"),
      cr: optString(fields, "cr"),
    };
  }

  /** This record as a SIGEF parcel, or null if it is another kind of resource. */
  asSigefParcel(): SigefParcel | null {
    if (this.type !== ResourceTypes.SIGEF) return null;
    const { fields } = this;
    return {
      status: optString(fields, "status"),
      rt: optString(fields, "rt"),
      dataAprov: optString(fields, "dataAprov"),
      dataSubmi: optString(fields, "dataSubmi"),
      parcelaCo: optString(fields, "parcelaCo"),
      situacaoI: optString(fields, "situacaoI"),
      registroC: optString(fields, "registroC"),
      registroM: optString(fields, "registroM"),
      dataRegis: optString(fields, "dataRegis"),
      transcrica: optString(fields, "transcrica"),
      natureza: optString(fields, "natureza"),
      codigoImo: optString(fields, "codigoImo"),
      municipio: optInteger(fields, "municipio"),
      ufId: optInteger(fields, "ufId"),
      areaHecta: optNumber(fields, "areaHecta"),
      nomeArea: optString(fields, "nomeArea"),
      tipoEnvio: optString(fields, "tipoEnvio"),
    };
  }
}

// The views keep the source's own field names: they are the names in the official registries and in
// the API documentation. Dates are the API's strings.

/** A Brazilian conservation unit (`CONSERVATION_UNITY_BR`). */
export interface ConservationUnit {
  readonly ucId: number | null;
  readonly nomeUc: string | null;
  readonly cdCnuc: string | null;
  readonly situacao: string | null;
  readonly uf: string | null;
  readonly criaAno: string | null;
  readonly criaAto: string | null;
  readonly haTotal: number | null;
  readonly matlantica: number | null;
  readonly doclegId: number | null;
  readonly dtCertOg: string | null;
}

/** An ICMBio environmental embargo (`EMBARGOS_ICMBIO`). */
export interface Embargo {
  readonly numeroEmb: string | null;
  readonly numeroAi: string | null;
  readonly nomeUc: string | null;
  readonly cnuc: string | null;
  readonly tipoInfra: string | null;
  readonly descInf1: string | null;
  readonly descSan1: string | null;
  readonly processo: string | null;
  readonly data: string | null;
  readonly municipio: string | null;
  readonly uf: string | null;
  readonly origem: string | null;
}

/** A Brazilian indigenous land (`INDIGENOUS_LANDS_BR`). */
export interface IndigenousLand {
  readonly terraiCod: number | null;
  readonly terraiNom: string | null;
  readonly etniaNome: string | null;
  readonly faseTi: string | null;
  readonly modalidade: string | null;
  readonly faixaFron: string | null;
  readonly municipio: string | null;
  readonly ufSigla: string | null;
  readonly superficie: number | null;
  readonly dataAtual: string | null;
  readonly cr: string | null;
}

/** A parcel certified in INCRA's SIGEF (`SIGEF`). */
export interface SigefParcel {
  readonly status: string | null;
  readonly rt: string | null;
  readonly dataAprov: string | null;
  readonly dataSubmi: string | null;
  readonly parcelaCo: string | null;
  readonly situacaoI: string | null;
  readonly registroC: string | null;
  readonly registroM: string | null;
  readonly dataRegis: string | null;
  readonly transcrica: string | null;
  readonly natureza: string | null;
  readonly codigoImo: string | null;
  readonly municipio: number | null;
  readonly ufId: number | null;
  readonly areaHecta: number | null;
  readonly nomeArea: string | null;
  readonly tipoEnvio: string | null;
}

/**
 * A classified area (`AREA`). Enumerated fields are the API's strings (`MILITARY`...).
 *
 * `polygon` (GeoJSON) and `metadata` come only when the request's configuration asked for them.
 */
export interface Area {
  readonly title: string | null;
  readonly abstractText: string | null;
  readonly labels: Readonly<Record<string, string>>;
  readonly classification: string | null;
  readonly ownership: string | null;
  readonly accessLevel: string | null;
  readonly riskLevel: string | null;
  readonly polygon: JsonObject | null;
  readonly metadata: JsonObject | null;
}

/**
 * A prison (`PRISON`). Enumerated fields are the API's strings (`CLOSED_REGIME`...).
 *
 * `polygon` (GeoJSON) and `metadata` come only when the request's configuration asked for them.
 */
export interface Prison {
  readonly title: string | null;
  readonly abstractText: string | null;
  readonly labels: Readonly<Record<string, string>>;
  readonly officialCode: string | null;
  readonly establishmentType: string | null;
  readonly targetSex: string | null;
  readonly polygon: JsonObject | null;
  readonly metadata: JsonObject | null;
}
