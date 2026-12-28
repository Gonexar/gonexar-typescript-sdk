/** The request and the response published in the API documentation of CAR_REGULATORY_ASSESSMENT. */
import { Point, Polygon } from "../src/index.js";

export const PROPERTY = new Polygon([
  new Point({ latitude: -23.55, longitude: -46.64 }),
  new Point({ latitude: -23.55, longitude: -46.63 }),
  new Point({ latitude: -23.54, longitude: -46.63 }),
  new Point({ latitude: -23.54, longitude: -46.64 }),
]);
export const PROPERTY_RINGS =
  "((-46.64 -23.55, -46.63 -23.55, -46.63 -23.54, -46.64 -23.54, -46.64 -23.55))";

export const CONSERVATION_UNIT = {
  resource: "CONSERVATION_UNITY_BR",
  ucId: 1793,
  nomeUc: "APA DA ORLA MARÍTIMA",
  cdCnuc: "0455.33.1793",
  situacao: "Ativo",
  uf: "RIO DE JANEIRO",
  criaAno: "1988",
  criaAto: "Lei ordinária 1272 de 06-07-1988",
  haTotal: 268.3,
  matlantica: 252.81,
  doclegId: 3194,
  dtCertOg: "2011-03-15T13:30:44",
  analysis: { relation: "INTERSECTING", areaHa: 23.0, percent: 30.0 },
};
export const EMBARGO = {
  resource: "EMBARGOS_ICMBIO",
  numeroEmb: "000005",
  numeroAi: "000005-A",
  nomeUc: "FLONA do Bom Futuro",
  cnuc: "0000.00.0116",
  tipoInfra: "Das Infrações Relativas à Poluição",
  descInf1: "FAZER FUNCIONAR ESTABELECIMENTO POLUIDOR",
  descSan1: "APREENSÃO DE 2 BOMBAS DE ABASTECIMENTO",
  processo: "02070.001647/2010-31",
  data: "2009-09-20T03:00:00Z",
  municipio: "Porto Velho",
  uf: "RO",
  origem: "Papel",
  analysis: { relation: "INTERSECTING", areaHa: 12.5, percent: 16.3 },
};
export const INDIGENOUS_LAND = {
  resource: "INDIGENOUS_LANDS_BR",
  terraiCod: 101,
  terraiNom: "Acapuri de Cima",
  etniaNome: "Kokama",
  faseTi: "Regularizada",
  modalidade: "Tradicionalmente ocupada",
  faixaFron: "Não",
  municipio: "Fonte Boa",
  ufSigla: "AM",
  superficie: 18393.94,
  dataAtual: "2023-09-05",
  cr: "COORDENACAO REGIONAL DO ALTO SOLIMOES",
  analysis: { relation: "INTERSECTING", areaHa: 0, percent: 0 },
};

export function carResponse(...matches: object[]) {
  return {
    results: [{ operation: "CAR_REGULATORY_ASSESSMENT", value: { matches }, enrichments: {} }],
  };
}
