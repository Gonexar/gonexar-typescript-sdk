# Guia de integração do SDK TypeScript do Gonexar

O SDK facilita a integração da sua aplicação TypeScript ou JavaScript com a API do Gonexar. Este guia usa a `CAR_REGULATORY_ASSESSMENT` como exemplo: a aplicação envia o polígono de um imóvel rural e recebe cada unidade de conservação, embargo do ICMBio e terra indígena que ele toca, com a área sobreposta em hectares e o percentual do imóvel.

**A análise é um apoio à decisão.** Ela mostra os registros encontrados, mas não aprova nem reprova um imóvel. A decisão, e a responsabilidade por ela, é sempre do cliente.

Este guia vale para a versão 0.1.0, que é beta: uma versão `0.x` nova pode mudar a API pública. As análises de ponto e de rota seguem os mesmos passos e têm exemplos completos em [Análises](analises.md#análises-de-ponto-e-de-rota).

## Antes de começar

- **Node.js 22.12 ou mais novo.** O SDK não tem dependências.
- **Uma API key do Gonexar**, com um plano que permita a `CAR_REGULATORY_ASSESSMENT`. Cada análise bem-sucedida conta no contrato do dono da chave.
- **Saída HTTPS para `api.gonexar.com`** no servidor em que a aplicação roda.
- **O polígono do imóvel em WGS 84** (EPSG:4326), em graus. Converta antes se ele estiver em outro sistema de coordenadas.

Use o SDK no servidor, nunca no navegador, porque quem abre a página consegue extrair a chave. Um front-end em React, por exemplo, chama o seu servidor, e o seu servidor chama o Gonexar.

### Quem faz o quê

| O SDK faz | A sua aplicação faz |
|---|---|
| Monta e envia a requisição | Decide quando consultar e qual imóvel |
| Transforma a resposta em objetos tipados | Grava o resultado e o apresenta a quem decide |
| Transforma cada falha em um erro próprio | Decide se tenta de novo e o que mostrar |

O SDK não repete chamadas nem guarda resultados. A referência completa está em [Configuração](configuracao.md), [Análises](analises.md) e [Erros](erros.md).

## Instalar e fazer a primeira análise

### 1. Instale o pacote

```bash
npm install --save-exact gonexar@0.1.0
```

O `--save-exact` fixa a versão no `package.json`, para que o deploy instale sempre a mesma.

### 2. Defina a chave

Guarde a chave em uma variável de ambiente ou em um cofre de segredos, nunca no código-fonte.

Linux e macOS:

```bash
export GONEXAR_API_KEY="sua-chave"
```

Windows (PowerShell):

```powershell
$env:GONEXAR_API_KEY="sua-chave"
```

### 3. Rode uma análise

Salve como `primeira-analise.mjs` e execute com `node primeira-analise.mjs`:

```js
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

// Uma área dentro do Parque Nacional do Jaú (AM)
const imovel = new Polygon([
  new Point({ latitude: -2.3, longitude: -63.05 }),
  new Point({ latitude: -2.3, longitude: -63.04 }),
  new Point({ latitude: -2.29, longitude: -63.04 }),
  new Point({ latitude: -2.29, longitude: -63.05 }),
]);

const result = await Gonexar.analyze(
  new AnalysisRequest(Operations.carRegulatoryAssessment(imovel)),
);

const car = result
  .resultOf(OperationNames.CAR_REGULATORY_ASSESSMENT)
  ?.interpret(Interpreters.CAR_REGULATORY_ASSESSMENT);
if (car === undefined) throw new Error("A resposta não traz a análise.");

for (const { resource, areaHa, percent } of car.matches) {
  console.log(`${resource.type}: ${areaHa.toFixed(2)} ha (${percent.toFixed(2)}% do imóvel)`);
}
```

A saída deve trazer uma linha `CONSERVATION_UNITY_BR` com cerca de 123 ha e 100% do imóvel. Se aparecer um erro, veja a seção [Tratar falhas](#tratar-falhas).

## Incorporar na aplicação

Concentre o uso do SDK em um módulo seu. O resto da aplicação conhece só os seus tipos, e uma versão nova do SDK afeta poucos arquivos.

Os exemplos a partir daqui são em TypeScript e importam os arquivos vizinhos com a extensão `.js`, como pede o `"module": "nodenext"` do `tsconfig.json`.

### O módulo de avaliação

Este é o `regulatorio.ts`, usado em todos os exemplos seguintes:

```ts
import {
  AnalysisRequest,
  type CarRegulatoryMatch,
  Gonexar,
  InterpretationError,
  Interpreters,
  type MultiPolygon,
  OperationNames,
  Operations,
  type Polygon,
} from "gonexar";

export interface Incidencia {
  base: string;
  nome: string | null;
  codigo: string | null;
  areaHa: number;
  percentual: number;
}

export interface Avaliacao {
  requestId: string | null;
  incidencias: Incidencia[];
  resposta: unknown;
}

/** Consulta o Gonexar uma vez. `referencia` identifica a chamada, por exemplo "proposta-42". */
export async function avaliarImovel(
  imovel: Polygon | MultiPolygon,
  referencia: string,
): Promise<Avaliacao> {
  const request = new AnalysisRequest(Operations.carRegulatoryAssessment(imovel));
  const result = await Gonexar.analyze(request, referencia);

  const car = result.resultOf(OperationNames.CAR_REGULATORY_ASSESSMENT);
  if (car === null) {
    throw new InterpretationError("A resposta não traz a CAR_REGULATORY_ASSESSMENT.");
  }
  const { matches } = car.interpret(Interpreters.CAR_REGULATORY_ASSESSMENT);
  return {
    requestId: result.requestId,
    incidencias: matches.map(incidencia),
    resposta: car.value,
  };
}

function incidencia({ resource, areaHa, percent }: CarRegulatoryMatch): Incidencia {
  const unidade = resource.asConservationUnit();
  const embargo = resource.asEmbargo();
  const terra = resource.asIndigenousLand();
  return {
    base: resource.type,
    nome: unidade?.nomeUc ?? embargo?.nomeUc ?? terra?.terraiNom ?? null,
    codigo: unidade?.cdCnuc ?? embargo?.numeroEmb ?? terra?.terraiCod?.toString() ?? null,
    areaHa,
    percentual: percent,
  };
}
```

A `referencia` vai no header `X-Client-Request-Id` e serve para achar a chamada nos seus logs. Ela aceita de 1 a 128 caracteres ASCII, sem espaços nem acentos.

### Onde inicializar

Chame `Gonexar.initialize` uma vez por processo, quando a aplicação inicia. Ele não chama a API, então uma chave inválida só aparece na primeira análise.

| Aplicação | Onde chamar `initialize` |
|---|---|
| Script ou job | No começo do programa |
| Express | Antes do `app.listen` |
| NestJS | No `onModuleInit` do módulo que usa o SDK |
| Consumidor de fila | No começo do processo consumidor |
| `cluster` ou `worker_threads` | Dentro de cada worker |

Depois disso, `Gonexar` pode atender várias chamadas ao mesmo tempo.

### Express

Este exemplo usa o Express 5:

```ts
import express from "express";
import { Gonexar, GonexarConfig, GonexarError, InvalidRequestError } from "gonexar";

import { doGeoJson } from "./geometria.js";
import { avaliarImovel } from "./regulatorio.js";

Gonexar.initialize(new GonexarConfig({ apiKey: process.env.GONEXAR_API_KEY ?? "" }));

const app = express();
app.use(express.json({ limit: "1mb" }));

app.post("/imoveis/:id/avaliacao", async (req, res) => {
  const { id } = req.params;
  if (!/^\d{1,18}$/.test(id)) {
    res.status(400).json({ erro: "Identificador de imóvel inválido." });
    return;
  }

  let imovel;
  try {
    imovel = doGeoJson(req.body);
  } catch {
    res.status(422).json({ erro: "Geometria do imóvel inválida." });
    return;
  }

  try {
    res.json(await avaliarImovel(imovel, `imovel-${id}`));
  } catch (error) {
    if (error instanceof InvalidRequestError) {
      res.status(422).json({ erro: "O Gonexar recusou a geometria do imóvel." });
    } else if (error instanceof GonexarError) {
      console.error(error.name, error.errorCode, error.httpStatus);
      res.status(503).json({ erro: "Avaliação indisponível no momento." });
    } else {
      throw error;
    }
  }
});

app.listen(3000);
```

O módulo `geometria` está na seção [Enviar o imóvel](#enviar-o-imóvel). O limite de `1mb` existe porque o padrão do Express, de 100 KB, pode ser pouco para um imóvel com muitos vértices.

### NestJS

Este exemplo usa o NestJS 11. O módulo inicializa o SDK e o controller faz a avaliação:

```ts
import {
  Body,
  Controller,
  HttpCode,
  Logger,
  Module,
  type OnModuleInit,
  Param,
  ParseIntPipe,
  Post,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Gonexar, GonexarConfig, GonexarError, InvalidRequestError } from "gonexar";

import { doGeoJson } from "./geometria.js";
import { type Avaliacao, avaliarImovel } from "./regulatorio.js";

@Controller("imoveis")
export class ImoveisController {
  private readonly logger = new Logger(ImoveisController.name);

  @Post(":id/avaliacao")
  @HttpCode(200)
  async avaliar(
    @Param("id", ParseIntPipe) id: number,
    @Body() geometry: unknown,
  ): Promise<Avaliacao> {
    const imovel = this.lerImovel(geometry);
    try {
      return await avaliarImovel(imovel, `imovel-${id}`);
    } catch (error) {
      if (error instanceof InvalidRequestError) {
        throw new UnprocessableEntityException("O Gonexar recusou a geometria do imóvel.");
      }
      if (error instanceof GonexarError) {
        this.logger.error(`${error.name} ${error.errorCode} ${error.httpStatus}`);
        throw new ServiceUnavailableException("Avaliação indisponível no momento.");
      }
      throw error;
    }
  }

  private lerImovel(geometry: unknown) {
    try {
      return doGeoJson(geometry);
    } catch {
      throw new UnprocessableEntityException("Geometria do imóvel inválida.");
    }
  }
}

@Module({ controllers: [ImoveisController] })
export class ImoveisModule implements OnModuleInit {
  onModuleInit() {
    Gonexar.initialize(new GonexarConfig({ apiKey: process.env.GONEXAR_API_KEY ?? "" }));
  }
}
```

Adicione o `ImoveisModule` aos `imports` do seu `AppModule`. O NestJS usa o mesmo limite de 100 KB do Express; para aumentá-lo, crie a aplicação como `NestExpressApplication` e chame `app.useBodyParser("json", { limit: "1mb" })` no `main.ts`.

### Filas

Uma fila, como BullMQ ou SQS, é a melhor escolha quando o usuário não precisa da resposta na mesma tela: a análise não prende a requisição web, e uma falha temporária pode ser repetida depois.

## Enviar o imóvel

O imóvel é um `Polygon` ou um `MultiPolygon`. O SDK fecha sozinho um anel cujo último ponto não repete o primeiro.

| Situação | Como montar |
|---|---|
| Imóvel em uma parte | `new Polygon(pontos)` |
| Imóvel com áreas internas excluídas | `new Polygon(exterior, [interno])` |
| Imóvel em partes separadas | `new MultiPolygon([parte1, parte2])` |

### A partir de GeoJSON

Este é o `geometria.ts`. No GeoJSON, a longitude vem antes da latitude; trocar as duas é o erro mais comum.

```ts
import { MultiPolygon, Point, Polygon } from "gonexar";

type Anel = [longitude: number, latitude: number][];
type GeoJson =
  { type: "Polygon"; coordinates: Anel[] } | { type: "MultiPolygon"; coordinates: Anel[][] };

/** Aceita um valor de fora da aplicação: lança TypeError ou RangeError se ele não for um imóvel. */
export function doGeoJson(geometry: unknown): Polygon | MultiPolygon {
  const imovel = geometry as GeoJson;
  switch (imovel.type) {
    case "Polygon":
      return poligono(imovel.coordinates);
    case "MultiPolygon":
      return new MultiPolygon(imovel.coordinates.map(poligono));
    default:
      throw new TypeError("O imóvel deve ser um Polygon ou um MultiPolygon.");
  }
}

function poligono(aneis: Anel[]): Polygon {
  // No GeoJSON, a longitude vem primeiro.
  const [exterior = [], ...internos] = aneis.map((anel) =>
    anel.map(([longitude, latitude]) => new Point({ latitude, longitude })),
  );
  return new Polygon(exterior, internos);
}
```

A função recebe só a geometria. Se você tem uma `Feature`, passe `feature.geometry`.

### A partir do PostGIS

Peça a geometria já em GeoJSON e em WGS 84, e converta com a mesma função:

```sql
SELECT ST_AsGeoJSON(ST_Transform(geom, 4326)) AS geometry FROM imoveis WHERE id = $1
```

```ts
const imovel = doGeoJson(JSON.parse(linha.geometry));
```

## Ler e guardar o resultado

Cada `match` é um registro que o imóvel toca. A interseção é exata: um registro vizinho que o polígono não toca não aparece.

| Campo do match | O que é |
|---|---|
| `relation` | Sempre `INTERSECTING` |
| `areaHa` | Área da interseção, em hectares |
| `percent` | Quanto essa área representa do imóvel, de 0 a 100 |
| `resource` | O registro encontrado: `type`, `fields` e as visões tipadas |

A visão tipada depende da base de onde o registro veio:

| `resource.type` | Base | Visão tipada | Campos principais |
|---|---|---|---|
| `CONSERVATION_UNITY_BR` | Unidades de conservação | `asConservationUnit()` | `nomeUc`, `cdCnuc`, `situacao`, `uf` |
| `EMBARGOS_ICMBIO` | Embargos do ICMBio | `asEmbargo()` | `numeroEmb`, `data`, `processo`, `municipio` |
| `INDIGENOUS_LANDS_BR` | Terras indígenas | `asIndigenousLand()` | `terraiNom`, `etniaNome`, `faseTi`, `ufSigla` |

Qualquer campo das visões pode vir `null`. As datas são textos, como a API as envia. `resource.fields` traz todos os campos do registro.

### Cuidados ao usar o resultado

- **Não some os percentuais.** Registros diferentes podem cobrir a mesma área do imóvel.
- **Lista vazia quer dizer que nenhuma das três bases foi tocada.** Outras restrições, como embargos do IBAMA, não são consultadas.
- **Um registro não é uma reprovação.** Apresente as incidências a uma pessoa responsável, que decide com base nelas e em outras informações. Não use o resultado para aprovar ou recusar automaticamente.
- **Aceite um `resource.type` desconhecido.** A API pode passar a consultar outra base; o `regulatorio.ts` já o mantém na lista.

### O que gravar

Grave junto à proposta ou ao imóvel:

- a data da consulta e a geometria enviada;
- o `requestId`, que o suporte do Gonexar usa para achar a chamada;
- as incidências, para quem vai decidir;
- a `resposta` completa, para auditoria.

Reaproveite esse resultado enquanto a geometria não mudar e a sua política de validade permitir. Assim você evita pagar duas vezes pela mesma análise.

## Tratar falhas

Toda chamada à API que falha rejeita com um `GonexarError`, com `message`, `errorCode` e `httpStatus`. Só três tipos valem uma nova tentativa automática:

| Erro | Causa | Nova tentativa? | O que fazer |
|---|---|---|---|
| `NetworkError` | Sem conexão, tempo esgotado ou falha de TLS | Sim | Tentar de novo, com intervalo |
| `RateLimitedError` | Limite de chamadas atingido (HTTP 429) | Sim | Esperar `retryAfterSeconds`, quando vier |
| `ServerError` | Falha na API (HTTP 5xx) | Sim | Tentar de novo, com intervalo |
| `InvalidRequestError` | Requisição recusada, como uma geometria inválida | Não | Corrigir o imóvel |
| `InvalidApiKeyError` | Chave errada, bloqueada ou revogada | Não | Alertar a equipe e trocar a chave |
| `PlanRestrictionError` | O plano está inativo ou não permite a chamada | Não | Alertar o responsável pelo contrato |
| `InterpretationError` | Resposta em formato inesperado | Não | Registrar e verificar se há versão nova do SDK |

Valores errados no seu código não são `GonexarError`: uma coordenada fora do intervalo ou uma `referencia` com espaço lança `RangeError`, antes de qualquer chamada.

### Novas tentativas

Este é o `tentativas.ts`:

```ts
import { setTimeout as esperar } from "node:timers/promises";
import {
  type MultiPolygon,
  NetworkError,
  type Polygon,
  RateLimitedError,
  ServerError,
} from "gonexar";

import { type Avaliacao, avaliarImovel } from "./regulatorio.js";

export async function avaliarComNovasTentativas(
  imovel: Polygon | MultiPolygon,
  referencia: string,
  tentativas = 3,
): Promise<Avaliacao> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await avaliarImovel(imovel, referencia);
    } catch (error) {
      const temporario =
        error instanceof NetworkError ||
        error instanceof RateLimitedError ||
        error instanceof ServerError;
      if (!temporario || tentativa >= tentativas) throw error;
      const pedida = error instanceof RateLimitedError ? error.retryAfterSeconds : null;
      await esperar((pedida ?? 2 ** tentativa) * 1000);
    }
  }
}
```

Um tempo esgotado não garante que a API deixou de processar a chamada. Por isso, uma nova tentativa pode contar como outra análise no contrato. Mantenha poucas tentativas.

Dentro de uma requisição web, faça uma tentativa só e deixe as outras para uma fila.

### Tempo de espera

O padrão é de 15 segundos para a chamada inteira, da conexão ao último byte da resposta. Para mudar:

```ts
Gonexar.initialize(new GonexarConfig({ apiKey: chave, timeoutMs: 30_000 }));
```

### Muitos imóveis de uma vez

Envie poucas chamadas simultâneas e aumente aos poucos, observando o `RateLimitedError`. Um `Promise.all` com todos os imóveis enviaria tudo de uma vez; este `lote.ts` limita quantos vão juntos:

```ts
import {
  GonexarError,
  InvalidApiKeyError,
  type MultiPolygon,
  PlanRestrictionError,
  type Polygon,
} from "gonexar";

import type { Avaliacao } from "./regulatorio.js";
import { avaliarComNovasTentativas } from "./tentativas.js";

/** `imoveis` associa a referência de cada imóvel à geometria dele. */
export async function avaliarLote(
  imoveis: Map<string, Polygon | MultiPolygon>,
  gravar: (referencia: string, resultado: Avaliacao | GonexarError) => Promise<void>,
  simultaneas = 4,
): Promise<void> {
  if (!Number.isInteger(simultaneas) || simultaneas < 1) {
    throw new RangeError("simultaneas deve ser um inteiro a partir de 1.");
  }
  const pendentes = [...imoveis];

  async function trabalhar() {
    for (let item = pendentes.shift(); item; item = pendentes.shift()) {
      const [referencia, imovel] = item;
      const resultado = await avaliarComNovasTentativas(imovel, referencia).catch(
        (error: unknown) => {
          // Com a chave ou o plano recusado, as próximas falhariam igual.
          const paraTudo =
            error instanceof InvalidApiKeyError || error instanceof PlanRestrictionError;
          if (error instanceof GonexarError && !paraTudo) return error;
          throw error;
        },
      );
      await gravar(referencia, resultado);
    }
  }

  function parar(error: unknown): never {
    pendentes.length = 0; // depois de uma falha, nenhum imóvel novo é enviado
    throw error;
  }

  // Espera também as chamadas em andamento, para que sejam gravadas antes de o erro sair daqui.
  const trabalhos = Array.from({ length: simultaneas }, () => trabalhar().catch(parar));
  const fins = await Promise.allSettled(trabalhos);
  const falha = fins.find((fim) => fim.status === "rejected");
  if (falha) throw falha.reason;
}
```

A função chama `gravar` com a avaliação ou o erro de cada imóvel assim que ele termina. Grave cada resultado na hora, para não repetir as análises prontas se o lote parar no meio. As chamadas que já estavam em andamento quando o lote parou ainda terminam e são gravadas, e só então a função lança o erro.

## Testar sem chamar a API

Nos testes automáticos, substitua `Gonexar.analyze`. Assim eles rodam sem chave, sem rede e sem consumir o contrato. Com o Vitest:

```ts
import { AnalysisResult, Gonexar, NetworkError, OperationResult, Point, Polygon } from "gonexar";
import { afterEach, expect, test, vi } from "vitest";

import { avaliarImovel } from "./regulatorio.js";

const IMOVEL = new Polygon([
  new Point({ latitude: -23.55, longitude: -46.64 }),
  new Point({ latitude: -23.55, longitude: -46.63 }),
  new Point({ latitude: -23.54, longitude: -46.63 }),
]);

function resposta(...matches: object[]): AnalysisResult {
  const operacao = new OperationResult("CAR_REGULATORY_ASSESSMENT", { matches });
  return new AnalysisResult("req-1", null, [operacao]);
}

afterEach(() => {
  vi.restoreAllMocks();
});

test("imóvel com embargo", async () => {
  const embargo = {
    resource: "EMBARGOS_ICMBIO",
    numeroEmb: "000005",
    nomeUc: "FLONA do Bom Futuro",
    analysis: { relation: "INTERSECTING", areaHa: 12.5, percent: 16.3 },
  };
  vi.spyOn(Gonexar, "analyze").mockResolvedValue(resposta(embargo));

  const { incidencias } = await avaliarImovel(IMOVEL, "teste");

  expect(incidencias).toMatchObject([{ codigo: "000005", percentual: 16.3 }]);
});

test("imóvel sem incidência", async () => {
  vi.spyOn(Gonexar, "analyze").mockResolvedValue(resposta());

  expect((await avaliarImovel(IMOVEL, "teste")).incidencias).toEqual([]);
});

test("falha de rede chega a quem chamou", async () => {
  vi.spyOn(Gonexar, "analyze").mockRejectedValue(new NetworkError("sem rede"));

  await expect(avaliarImovel(IMOVEL, "teste")).rejects.toBeInstanceOf(NetworkError);
});
```

Antes de publicar, rode também algumas análises reais com imóveis que a sua equipe já conhece.

## Registrar e depurar

Para ver o tráfego do SDK, escolha um nível de log:

```ts
Gonexar.initialize(new GonexarConfig({ apiKey: chave, httpLogLevel: HttpLogLevel.BASIC }));
```

| Nível | O que registra |
|---|---|
| `NONE` | Nada. É o padrão. |
| `BASIC` | Endereço e status de cada chamada |
| `HEADERS` | O mesmo, mais os headers |
| `BODY` | O mesmo, mais as coordenadas enviadas e as respostas |

As linhas saem no `console.info`; para enviá-las ao logger da sua aplicação, use o [`httpLogger`](configuracao.md#logs). A chave sai sempre mascarada. Evite `BODY` em produção, porque ele grava os dados do imóvel.

Ao falar com o suporte do Gonexar, informe o `requestId`. Se a chamada falhou, informe o horário, a `referencia`, o `errorCode` e o `httpStatus`.

## Antes de ir para produção

- [ ] A chave está em um cofre de segredos ou variável de ambiente, e é diferente da usada em desenvolvimento.
- [ ] Nenhum código que vai para o navegador importa o `gonexar`.
- [ ] A versão do `gonexar` está fixada no `package.json`, e o deploy usa `npm ci`.
- [ ] `Gonexar.initialize` roda uma vez em cada processo.
- [ ] As coordenadas estão em WGS 84, com latitude e longitude na ordem certa.
- [ ] As novas tentativas cobrem só `NetworkError`, `RateLimitedError` e `ServerError`.
- [ ] `InvalidApiKeyError` e `PlanRestrictionError` geram um alerta para a equipe.
- [ ] O resultado é gravado com a data, a geometria e o `requestId`.
- [ ] Uma pessoa responsável vê as incidências e toma a decisão, inclusive quando a análise estiver indisponível.
- [ ] O consumo previsto cabe no plano contratado.

Para trocar a chave, gere a nova, atualize o segredo, reinicie a aplicação e só então revogue a antiga.
