# Análises

Uma análise é uma chamada à API com uma ou mais operações. A API roda todas ou nenhuma: se uma operação falha, a requisição inteira falha.

```ts
Gonexar.analyze(request: AnalysisRequest, clientRequestId?: string): Promise<AnalysisResult>
```

Se a chamada falha, `analyze` rejeita com um [`GonexarError`](erros.md). O `clientRequestId` é opcional e serve para achar a chamada nos seus logs: de 1 a 128 caracteres ASCII, sem espaços. Um valor fora disso lança `RangeError`, antes de qualquer chamada.

| Análise | Pergunta que responde |
|---|---|
| [`CAR_REGULATORY_ASSESSMENT`](#car_regulatory_assessment) | Este imóvel tem incidência ou restrição territorial? |
| [`LOCATION_INTERSECTS`](#location_intersects) | Este ponto está dentro de algum registro? |
| [`LOCATION_PROXIMITY`](#location_proximity) | O que está perto deste ponto? |
| [`ROUTE_INTERSECTS`](#route_intersects) | Este trajeto passa por onde? |

O exemplo de cada análise é um programa completo: defina a variável de ambiente `GONEXAR_API_KEY`, junte o trecho que monta a requisição (etapa 1) com o que lê o resultado (etapa 3) e rode. Em uma aplicação, chame `Gonexar.initialize` uma vez só, quando ela inicia. Cada execução chama a API e conta no contrato da chave.

## `CAR_REGULATORY_ASSESSMENT`

### O que é?

Responde à pergunta **"este imóvel tem incidência ou restrição territorial?"**. Você envia o polígono do imóvel e a API o cruza com três bases, em uma única operação:

| `resource.type` | Base | Visão tipada |
|---|---|---|
| `CONSERVATION_UNITY_BR` | Unidades de conservação | `asConservationUnit()` |
| `EMBARGOS_ICMBIO` | Embargos do ICMBio | `asEmbargo()` |
| `INDIGENOUS_LANDS_BR` | Terras indígenas | `asIndigenousLand()` |

As bases são escolhidas pela própria análise, então não há seleção nem filtro para informar. A interseção é exata, sem faixa de aproximação: um registro vizinho que o polígono não toca não aparece. A resposta nunca traz geometria nem metadados.

Use na triagem de imóveis em análises de crédito, na verificação de embargos e no apoio à conformidade socioambiental.

### 1. Monte e envie a requisição

As coordenadas estão em graus WGS 84. O SDK fecha sozinho um anel cujo último ponto não repete o primeiro.

```ts
import {
  AnalysisRequest,
  Gonexar,
  GonexarConfig,
  Interpreters,
  OperationNames,
  Operations,
  Point,
  Polygon,
} from "gonexar";

Gonexar.initialize(new GonexarConfig({ apiKey: process.env.GONEXAR_API_KEY ?? "" }));

const imovel = new Polygon([
  new Point({ latitude: -23.55, longitude: -46.64 }),
  new Point({ latitude: -23.55, longitude: -46.63 }),
  new Point({ latitude: -23.54, longitude: -46.63 }),
  new Point({ latitude: -23.54, longitude: -46.64 }),
]);

const request = new AnalysisRequest(Operations.carRegulatoryAssessment(imovel));
const result = await Gonexar.analyze(request, "proposta-42");
```

O SDK envia à API:

```json
{
  "operations": [
    {
      "name": "CAR_REGULATORY_ASSESSMENT",
      "input": {
        "geometry": "POLYGON((-46.64 -23.55, -46.63 -23.55, -46.63 -23.54, -46.64 -23.54, -46.64 -23.55))"
      },
      "selection": { "resource": "MULTI_RESOURCE" }
    }
  ]
}
```

Para um imóvel com áreas internas excluídas, use `new Polygon(exterior, [interno1, interno2])`. Para um imóvel em partes separadas, use `new MultiPolygon([parte1, parte2])`.

Se o imóvel já está em GeoJSON, lembre que lá a longitude vem primeiro:

```ts
import { MultiPolygon, Point, Polygon } from "gonexar";

type Anel = [longitude: number, latitude: number][];
type GeoJson =
  | { type: "Polygon"; coordinates: Anel[] }
  | { type: "MultiPolygon"; coordinates: Anel[][] };

function poligono(aneis: Anel[]): Polygon {
  const [exterior = [], ...holes] = aneis.map((anel) =>
    anel.map(([longitude, latitude]) => new Point({ latitude, longitude })),
  );
  return new Polygon(exterior, holes);
}

function doGeoJson(geometry: GeoJson): Polygon | MultiPolygon {
  return geometry.type === "MultiPolygon"
    ? new MultiPolygon(geometry.coordinates.map(poligono))
    : poligono(geometry.coordinates);
}
```

### 2. O que volta

Os campos do registro vêm no próprio match, ao lado de `resource` e `analysis`. O exemplo abaixo tem um registro e omite alguns campos dele:

```json
{
  "results": [
    {
      "operation": "CAR_REGULATORY_ASSESSMENT",
      "value": {
        "matches": [
          {
            "resource": "CONSERVATION_UNITY_BR",
            "ucId": 1793,
            "nomeUc": "APA DA ORLA MARÍTIMA",
            "cdCnuc": "0455.33.1793",
            "situacao": "Ativo",
            "analysis": { "relation": "INTERSECTING", "areaHa": 23.0, "percent": 30.0 }
          }
        ]
      },
      "enrichments": {}
    }
  ]
}
```

Os registros vêm na ordem unidades de conservação, embargos e terras indígenas. Dentro de cada base, a maior sobreposição vem primeiro. Sem nenhum registro, `matches` vem vazio.

### 3. Leia o resultado tipado

```ts
const car = result
  .resultOf(OperationNames.CAR_REGULATORY_ASSESSMENT)
  ?.interpret(Interpreters.CAR_REGULATORY_ASSESSMENT);

for (const { resource, areaHa, percent } of car?.matches ?? []) {
  const sobreposicao = `${areaHa} ha (${percent}%)`;
  const unidade = resource.asConservationUnit();
  const embargo = resource.asEmbargo();
  const terra = resource.asIndigenousLand();
  if (unidade) console.log(`Unidade de conservação ${unidade.nomeUc}: ${sobreposicao}`);
  if (embargo) console.log(`Embargo ${embargo.numeroEmb} de ${embargo.data}: ${sobreposicao}`);
  if (terra) console.log(`Terra indígena ${terra.terraiNom}: ${sobreposicao}`);
}
```

| Campo do match | O que é |
|---|---|
| `relation` | Sempre `INTERSECTING`. |
| `areaHa` | A área da interseção entre o imóvel e o registro, em hectares. |
| `percent` | Quanto `areaHa` representa da área do imóvel, de 0 a 100. |
| `resource` | O registro: `type`, `fields` (todos os campos, como a API enviou) e as visões tipadas. |

Cada visão devolve `null` quando o registro é de outra base. Os nomes dos campos são os da API, e todos podem vir `null`. Datas são as strings da API.

Os percentuais de registros diferentes podem se sobrepor entre si. Por isso, a soma deles não é a parte do imóvel com restrição.

## Análises de ponto e de rota

| Builder | Pergunta | Distância |
|---|---|---|
| `Operations.locationIntersects({ location, radiusDetection, selection })` | Quais registros contêm o ponto ou estão a até `radiusDetection` metros dele | 50 a 500 m, de 50 em 50 |
| `Operations.locationProximity({ location, threshold, selection })` | Quais registros estão a até `threshold` metros do ponto, a que distância e de que lado | 50 a 500 m, de 50 em 50 |
| `Operations.routeIntersects({ route, radiusDetection, selection })` | Quais registros a rota cruza ou dos quais passa a até `radiusDetection` metros | 50 a 500 m, de 50 em 50 |

As distâncias aceitas estão em `DETECTION_DISTANCES_METERS`. Qualquer outra lança `RangeError`, antes de qualquer chamada. O plano da chave pode limitar mais; nesse caso, a API responde com `PlanRestrictionError`.

### Seleção: qual recurso consultar

Cada operação consulta um recurso. Para consultar mais de um, envie uma operação para cada na mesma requisição.

| Seleção | Recurso | Filtros |
|---|---|---|
| `AreaSelection` | `AREA` | `classifications`, `ownerships`. **Pelo menos um é obrigatório.** |
| `PrisonSelection` | `PRISON` | `establishmentTypes`, `targetSexes` |
| `ConservationUnitSelection` | `CONSERVATION_UNITY_BR` | `ufs`, `esferas`, `grupos`, `categorias` |
| `EmbargoSelection` | `EMBARGOS_ICMBIO` | `ufs`, `anos`, `tiposInfracao`, `origens` |
| `IndigenousLandSelection` | `INDIGENOUS_LANDS_BR` | `ufs`, `etnias`, `fases`, `modalidades` |
| `SigefSelection` | `SIGEF` | `naturezas`, `situacoes`, `statuses`, `tiposEnvio`. **Pelo menos um é obrigatório.** |

```ts
import {
  AreaClassifications,
  AreaOwnerships,
  AreaSelection,
  ConservationUnitSelection,
  SigefSelection,
} from "gonexar";

new AreaSelection({
  classifications: [AreaClassifications.MILITARY, AreaClassifications.CRITICAL_INFRASTRUCTURE],
  ownerships: [AreaOwnerships.FEDERAL_GOVERNMENT],
});
new ConservationUnitSelection({ grupos: ["Proteção Integral"] });
new SigefSelection({ naturezas: ["PARTICULAR"] });
```

Dentro de um filtro, basta o registro ter um dos valores. Entre filtros diferentes, ele precisa atender a todos.

Áreas e presídios têm valores fixos, com constantes em `AreaClassifications`, `AreaOwnerships`, `PrisonEstablishmentTypes` e `PrisonTargetSexes`. Nos outros recursos, os valores são os textos da fonte oficial, comparados por inteiro: `ufs: ["AM"]` não encontra uma terra que também está em outro estado.

### Opções

- `configuration` escolhe se cada registro traz o polígono (GeoJSON) e os metadados. Sem ela, a API envia os dois, e a resposta fica maior. `new ResultConfiguration()` tira os dois, e `new ResultConfiguration({ includeGeometry: true })` traz só o polígono.
- `enrichments: [new Enrichment(EnrichmentNames.AREA, MeasurementUnits.SQUARE_KILOMETER)]` calcula uma medida de cada registro, que chega em `resource.measurements`. `AREA` usa unidades quadradas e `PERIMETER`, lineares.

### O registro encontrado

As três análises devolvem `matches`, e cada match tem as medidas da análise e um `resource`:

| Campo | O que é |
|---|---|
| `type` | O recurso (`ResourceTypes`). A API não o informa nestas análises, então o SDK o reconhece pelos campos do registro. Vem `UNKNOWN` quando o recurso é novo para o SDK. |
| `resourceId` | A identidade do registro. |
| `title` | O nome do registro. |
| `fields` | Todos os campos, como a API enviou, inclusive `polygon` e `metadata`, a não ser que a `configuration` os tire. |
| `measurements` | Os enrichments calculados, por nome: `{ value, unit }`. |

As visões tipadas são `asArea()`, `asPrison()`, `asConservationUnit()`, `asEmbargo()`, `asIndigenousLand()` e `asSigefParcel()`. Cada uma devolve `null` quando o registro é de outro recurso. Um campo que não está na visão, como `grupo` de uma unidade de conservação, está em `fields`.

Nos exemplos das três análises há duas áreas militares fictícias: o Quartel Central, onde o ponto está, e o Depósito Militar Norte, cerca de 377 m ao norte do ponto.

## `LOCATION_INTERSECTS`

### O que é?

Responde à pergunta **"este ponto está dentro?"**. Use para saber em que áreas, terras indígenas ou unidades de conservação um endereço, um equipamento ou uma ocorrência está.

### 1. Monte e envie a requisição

```ts
import {
  AnalysisRequest,
  AreaClassifications,
  AreaSelection,
  Gonexar,
  GonexarConfig,
  Interpreters,
  OperationNames,
  Operations,
  Point,
} from "gonexar";

Gonexar.initialize(new GonexarConfig({ apiKey: process.env.GONEXAR_API_KEY ?? "" }));

const ponto = new Point({ latitude: -23.5489, longitude: -46.6388 });
const militares = new AreaSelection({ classifications: [AreaClassifications.MILITARY] });

const request = new AnalysisRequest(
  Operations.locationIntersects({ location: ponto, radiusDetection: 400, selection: militares }),
);
const result = await Gonexar.analyze(request);
```

O SDK envia à API:

```json
{
  "operations": [
    {
      "name": "LOCATION_INTERSECTS",
      "input": {
        "geometry": "POINT(-46.6388 -23.5489)",
        "radiusDetection": 400
      },
      "selection": { "resource": "AREA", "classifications": ["MILITARY"] }
    }
  ]
}
```

### 2. O que volta

A API responde (alguns campos dos registros foram omitidos):

```json
{
  "results": [
    {
      "operation": "LOCATION_INTERSECTS",
      "value": {
        "matches": [
          {
            "analysis": { "relation": "INTERSECTING" },
            "entity": {
              "resourceId": "3f6a9c1e-2b4d-4e8f-9a7c-5d1e0b2f4a68",
              "title": "Quartel Central",
              "classification": "MILITARY",
              "ownership": "FEDERAL_GOVERNMENT"
            }
          },
          {
            "analysis": { "relation": "WITHIN_RADIUS" },
            "entity": {
              "resourceId": "8b1d4f72-6c3e-4a95-b0d7-2e9f5a1c7b34",
              "title": "Depósito Militar Norte",
              "classification": "MILITARY",
              "ownership": "FEDERAL_GOVERNMENT"
            }
          }
        ],
        "matchCount": 2
      },
      "enrichments": {}
    }
  ]
}
```

### 3. Leia o resultado tipado

```ts
const dentro = result
  .resultOf(OperationNames.LOCATION_INTERSECTS)
  ?.interpret(Interpreters.LOCATION_INTERSECTS);

for (const { resource, isInside } of dentro?.matches ?? []) {
  console.log(`${resource.title}: ${isInside ? "dentro" : "perto"}`);
}
// Quartel Central: dentro
// Depósito Militar Norte: perto
```

`relation` é `INTERSECTING` quando o ponto está dentro do registro e `WITHIN_RADIUS` quando só o raio o alcança. O raio decide quem aparece na resposta, não se o ponto está dentro. Para saber a distância, use `LOCATION_PROXIMITY`.

## `LOCATION_PROXIMITY`

### O que é?

Responde à pergunta **"o que está perto deste ponto?"**. Use para conhecer o entorno de um local, com a distância até cada registro.

### 1. Monte e envie a requisição

```ts
import {
  AnalysisRequest,
  AreaClassifications,
  AreaSelection,
  Gonexar,
  GonexarConfig,
  Interpreters,
  OperationNames,
  Operations,
  Point,
} from "gonexar";

Gonexar.initialize(new GonexarConfig({ apiKey: process.env.GONEXAR_API_KEY ?? "" }));

const ponto = new Point({ latitude: -23.5489, longitude: -46.6388 });
const militares = new AreaSelection({ classifications: [AreaClassifications.MILITARY] });

const request = new AnalysisRequest(
  Operations.locationProximity({ location: ponto, threshold: 500, selection: militares }),
);
const result = await Gonexar.analyze(request);
```

O SDK envia à API:

```json
{
  "operations": [
    {
      "name": "LOCATION_PROXIMITY",
      "input": {
        "geometry": "POINT(-46.6388 -23.5489)",
        "threshold": 500
      },
      "selection": { "resource": "AREA", "classifications": ["MILITARY"] }
    }
  ]
}
```

### 2. O que volta

A API responde (alguns campos dos registros foram omitidos):

```json
{
  "results": [
    {
      "operation": "LOCATION_PROXIMITY",
      "value": {
        "matches": [
          {
            "analysis": { "distanceMeters": 0.0, "side": "NORTHEAST" },
            "entity": {
              "resourceId": "3f6a9c1e-2b4d-4e8f-9a7c-5d1e0b2f4a68",
              "title": "Quartel Central",
              "classification": "MILITARY",
              "ownership": "FEDERAL_GOVERNMENT"
            }
          },
          {
            "analysis": { "distanceMeters": 376.6, "side": "SOUTH" },
            "entity": {
              "resourceId": "8b1d4f72-6c3e-4a95-b0d7-2e9f5a1c7b34",
              "title": "Depósito Militar Norte",
              "classification": "MILITARY",
              "ownership": "FEDERAL_GOVERNMENT"
            }
          }
        ],
        "matchCount": 2
      },
      "enrichments": {}
    }
  ]
}
```

### 3. Leia o resultado tipado

A lista não vem ordenada por distância. O exemplo ordena do mais perto para o mais longe:

```ts
const perto = result
  .resultOf(OperationNames.LOCATION_PROXIMITY)
  ?.interpret(Interpreters.LOCATION_PROXIMITY);

const matches = (perto?.matches ?? []).toSorted(
  (a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity),
);
for (const { resource, distanceMeters, side } of matches) {
  console.log(`${resource.title}: ${distanceMeters} m, lado ${side}`);
}
// Quartel Central: 0 m, lado NORTHEAST
// Depósito Militar Norte: 376.6 m, lado SOUTH
```

| Campo do match | O que é |
|---|---|
| `distanceMeters` | A distância mínima até o registro. É `0` quando o ponto está dentro dele. |
| `side` | Onde o ponto está, visto do centro do registro, em oito rumos (`NORTH`, `NORTHEAST`... `NORTHWEST`). Vem `null` quando o ponto está exatamente no centro. |

## `ROUTE_INTERSECTS`

### O que é?

Responde à pergunta **"este trajeto passa por onde?"**. Use para saber que registros uma rota planejada ou já percorrida cruza, e quanto dela está dentro de cada um.

### 1. Monte e envie a requisição

A rota é uma `Route`: `Route.of(pontos)` para uma linha só ou `new Route([linha1, linha2])` para várias.

```ts
import {
  AnalysisRequest,
  AreaClassifications,
  AreaSelection,
  Gonexar,
  GonexarConfig,
  Interpreters,
  OperationNames,
  Operations,
  Point,
  Route,
} from "gonexar";

Gonexar.initialize(new GonexarConfig({ apiKey: process.env.GONEXAR_API_KEY ?? "" }));

const rota = Route.of([
  new Point({ latitude: -23.549, longitude: -46.642 }),
  new Point({ latitude: -23.549, longitude: -46.636 }),
]);
const militares = new AreaSelection({ classifications: [AreaClassifications.MILITARY] });

const request = new AnalysisRequest(
  Operations.routeIntersects({ route: rota, radiusDetection: 400, selection: militares }),
);
const result = await Gonexar.analyze(request);
```

O SDK envia à API:

```json
{
  "operations": [
    {
      "name": "ROUTE_INTERSECTS",
      "input": {
        "geometry": "MULTILINESTRING((-46.642 -23.549, -46.636 -23.549))",
        "radiusDetection": 400
      },
      "selection": { "resource": "AREA", "classifications": ["MILITARY"] }
    }
  ]
}
```

### 2. O que volta

A API responde (alguns campos dos registros foram omitidos):

```json
{
  "results": [
    {
      "operation": "ROUTE_INTERSECTS",
      "value": {
        "matches": [
          {
            "analysis": {
              "intersected": true,
              "distanceMeters": 0.0,
              "closestPointWkt": "POINT(-46.6405 -23.549)",
              "intersectionGeometryWkt": "LINESTRING(-46.6405 -23.549, -46.6375 -23.549)",
              "intersectionLengthMeters": 306.3,
              "routeLengthMeters": 612.6,
              "percentRouteInside": 50.0,
              "bearingAtClosestPoint": 90.0
            },
            "entity": {
              "resourceId": "3f6a9c1e-2b4d-4e8f-9a7c-5d1e0b2f4a68",
              "title": "Quartel Central",
              "classification": "MILITARY",
              "ownership": "FEDERAL_GOVERNMENT"
            }
          },
          {
            "analysis": {
              "intersected": false,
              "distanceMeters": 387.6,
              "intersectionLengthMeters": 0.0,
              "routeLengthMeters": 612.6,
              "percentRouteInside": 0.0,
              "bearingAtClosestPoint": 90.0
            },
            "entity": {
              "resourceId": "8b1d4f72-6c3e-4a95-b0d7-2e9f5a1c7b34",
              "title": "Depósito Militar Norte",
              "classification": "MILITARY",
              "ownership": "FEDERAL_GOVERNMENT"
            }
          }
        ],
        "matchCount": 2
      },
      "enrichments": {}
    }
  ]
}
```

### 3. Leia o resultado tipado

```ts
const trajeto = result
  .resultOf(OperationNames.ROUTE_INTERSECTS)
  ?.interpret(Interpreters.ROUTE_INTERSECTS);

for (const match of trajeto?.matches ?? []) {
  const medida = match.intersected
    ? `${match.percentRouteInside}% da rota`
    : `passa a ${match.distanceMeters} m`;
  console.log(`${match.resource.title}: ${medida}`);
}
// Quartel Central: 50% da rota
// Depósito Militar Norte: passa a 387.6 m
```

| Campo do match | O que é |
|---|---|
| `intersected` | `true` quando a rota cruza o registro, `false` quando só passa perto. |
| `distanceMeters` | A distância mínima entre a rota e o registro. Zero quando ela cruza. |
| `closestPointWkt` | O ponto da rota mais próximo do registro, em WKT. |
| `intersectionGeometryWkt` | O trecho da rota dentro do registro, em WKT. Vem vazio ou `null` quando ela não cruza. |
| `intersectionLengthMeters` | A extensão desse trecho. |
| `routeLengthMeters` | A extensão total da rota. |
| `percentRouteInside` | Quanto da rota está dentro do registro, de 0 a 100. |
| `bearingAtClosestPoint` | A direção da rota no ponto mais próximo, em graus a partir do norte (90 é leste). |

A análise avalia o trajeto informado. Ela não sugere desvio nem decide se a rota pode ser feita.

## Mais exemplos

Os trechos desta seção continuam o exemplo da `LOCATION_INTERSECTS`: usam os mesmos imports, o mesmo `ponto` e a mesma seleção.

### Vários recursos em uma requisição

Envie uma operação para cada recurso. Os resultados voltam na ordem enviada. `resultOf` devolve só a primeira operação com aquele nome, então percorra `results`:

```ts
import { ConservationUnitSelection, EmbargoSelection, IndigenousLandSelection } from "gonexar";

const selecoes = [
  new ConservationUnitSelection(),
  new EmbargoSelection(),
  new IndigenousLandSelection(),
];
const varios = await Gonexar.analyze(
  new AnalysisRequest(
    ...selecoes.map((selection) =>
      Operations.locationIntersects({ location: ponto, radiusDetection: 500, selection }),
    ),
  ),
);

for (const operacao of varios.results) {
  for (const { resource } of operacao.interpret(Interpreters.LOCATION_INTERSECTS).matches) {
    console.log(`${resource.type}: ${resource.title}`);
  }
}
```

### Geometria e medidas de cada registro

```ts
import { Enrichment, EnrichmentNames, MeasurementUnits, ResultConfiguration } from "gonexar";

const comMedidas = await Gonexar.analyze(
  new AnalysisRequest(
    Operations.locationIntersects({
      location: ponto,
      radiusDetection: 400,
      selection: militares,
      configuration: new ResultConfiguration({ includeGeometry: true }),
      enrichments: [new Enrichment(EnrichmentNames.AREA, MeasurementUnits.SQUARE_KILOMETER)],
    }),
  ),
);

const medidos = comMedidas
  .resultOf(OperationNames.LOCATION_INTERSECTS)
  ?.interpret(Interpreters.LOCATION_INTERSECTS);
for (const { resource } of medidos?.matches ?? []) {
  const poligono = resource.fields["polygon"]; // GeoJSON
  const area = resource.measurements[EnrichmentNames.AREA];
  console.log(resource.title, area?.value, area?.unit, poligono);
}
```

## O resultado bruto

`AnalysisResult` traz um `OperationResult` por operação, na ordem enviada, e o `requestId` que a API deu à chamada (informe-o ao suporte).

`OperationResult.value` é a resposta como a API enviou. Um campo novo da API chega à sua aplicação sem uma versão nova do SDK. Usar um interpretador de outra operação lança `InterpretationError`.

## Operação sem builder

`Operation` pode ser montada à mão, por exemplo quando a geometria já está em WKT. Os campos são enviados como estão:

```ts
import { MultiResourceSelection, Operation, OperationNames } from "gonexar";

const wkt = "POLYGON((-46.64 -23.55, -46.63 -23.55, -46.63 -23.54, -46.64 -23.55))";
const operation = new Operation({
  name: OperationNames.CAR_REGULATORY_ASSESSMENT,
  input: { geometry: wkt },
  selection: new MultiResourceSelection().toJSON(),
});
```

Você também pode escrever um `Interpreter` próprio para qualquer operação.
