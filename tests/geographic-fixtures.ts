/** Answers of the location and route analyses, in the format the API documentation publishes. */

export const AREA_ID = "3f6a9c1e-2b4d-4e8f-9a7c-5d1e0b2f4a68";
export const POLYGON = {
  type: "MultiPolygon",
  coordinates: [
    [
      [
        [-46.6405, -23.55],
        [-46.6375, -23.55],
        [-46.6375, -23.548],
      ],
    ],
  ],
};

function entity<T extends object>(resourceId: string, title: string, fields: T) {
  return {
    resourceId,
    labels: { pt: title },
    title,
    abstractText: null,
    polygon: null as object | null,
    metadata: null,
    ...fields,
  };
}

export const AREA = entity(AREA_ID, "Quartel Central", {
  classification: "MILITARY",
  ownership: "FEDERAL_GOVERNMENT",
  accessLevel: "RESTRICTED",
  riskLevel: "HIGH",
  polygon: POLYGON,
});
export const PRISON = entity("1f2e3d4c-5b6a-4789-8a9b-0c1d2e3f4a5b", "Penitenciária", {
  officialCode: "SP-01",
  establishmentType: "CLOSED_REGIME",
  targetSex: "MALE",
});
export const CONSERVATION_UNIT = entity("00000000-0000-4000-8000-000000000001", "PARNA do Jaú", {
  ucId: 1,
  cdCnuc: null,
  nomeUc: "PARNA do Jaú",
  grupo: "Proteção Integral",
});
export const EMBARGO = entity("00000000-0000-4000-8000-000000000002", "000005", {
  numeroEmb: "000005",
  nomeUc: "FLONA do Bom Futuro",
  ano: "2009",
});
export const INDIGENOUS_LAND = entity("00000000-0000-4000-8000-000000000003", "Yanomami", {
  terraiCod: 1,
  terraiNom: "Yanomami",
});
export const SIGEF_FIELDS = {
  status: "CERTIFICADA",
  rt: "ABC",
  dataAprov: "2020-01-02T03:00:00Z",
  dataSubmi: "2020-01-01T03:00:00Z",
  parcelaCo: "d1c2",
  situacaoI: "IMOVEL REGISTRADO",
  registroC: "1234",
  registroM: "5678",
  dataRegis: null,
  transcrica: null,
  natureza: "PARTICULAR",
  codigoImo: "9500",
  municipio: 3550308,
  ufId: 35,
  areaHecta: 12.5,
  nomeArea: "Fazenda Boa Vista",
  tipoEnvio: "WEB",
};
export const SIGEF = entity(
  "00000000-0000-4000-8000-000000000004",
  "Fazenda Boa Vista",
  SIGEF_FIELDS,
);

export function match(entity: unknown, analysis: object = {}) {
  return { analysis, entity };
}

export function value(...matches: unknown[]) {
  return { matches, matchCount: matches.length };
}
