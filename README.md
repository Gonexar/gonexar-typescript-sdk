# Gonexar TypeScript SDK

O SDK facilita a integração da sua aplicação TypeScript ou JavaScript com a API de análise geoespacial do Gonexar. Ele cuida da autenticação, monta as requisições, converte as respostas em objetos tipados e transforma cada falha em um erro próprio.

Análises disponíveis nesta versão **beta**:

- [`CAR_REGULATORY_ASSESSMENT`](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/analises.md#car_regulatory_assessment)
- [`LOCATION_INTERSECTS`](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/analises.md#location_intersects)
- [`LOCATION_PROXIMITY`](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/analises.md#location_proximity)
- [`ROUTE_INTERSECTS`](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/analises.md#route_intersects)

As análises são um **apoio à decisão**: mostram o que foi encontrado e não aprovam nem reprovam nada. A decisão é sempre do cliente.

## Conteúdo

| Guia | O que cobre |
|---|---|
| [Integração](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/integracao.md) | Da instalação à produção: Express, NestJS, GeoJSON, novas tentativas e testes |
| [Análises](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/analises.md) | Exemplos de cada análise: código, requisição, resposta e leitura do resultado |
| [Configuração](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/configuracao.md) | `GonexarConfig`, a API key, o tempo das chamadas e os logs |
| [Erros](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/erros.md) | Cada `GonexarError`, novas tentativas e testes sem chamar a API |
| [Publicação](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/PUBLISHING.md) | Versões, pacotes e npm (para quem mantém o SDK) |
| [Processo de release](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/docs/release-process.md) | Como abrir, validar e lançar uma versão (para quem mantém o SDK) |
| [CHANGELOG](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/CHANGELOG.md) | O que mudou em cada versão |

## Requisitos

- Node.js 22.12 ou mais novo. O pacote é ESM, não tem dependências e também carrega com `require("gonexar")`.
- Uma API key do Gonexar. Toda chamada à API usa essa chave, e cada chamada bem-sucedida conta no contrato do dono dela.

**Use o SDK no servidor, nunca no navegador.** Quem abre a página consegue extrair a chave, e a API só aceita chamadas de navegador vindas dos sites do Gonexar.

## Instalação

```bash
npm install --save-exact gonexar
```

Enquanto o SDK for beta, uma versão `0.x` nova pode mudar a API pública. Por isso, fixe a versão exata, como no comando acima.

## Início rápido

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

// Uma vez, quando a aplicação inicia. Nada é enviado à API aqui.
Gonexar.initialize(new GonexarConfig({ apiKey: process.env.GONEXAR_API_KEY ?? "" }));

const imovel = new Polygon([
  new Point({ latitude: -23.55, longitude: -46.64 }),
  new Point({ latitude: -23.55, longitude: -46.63 }),
  new Point({ latitude: -23.54, longitude: -46.63 }),
  new Point({ latitude: -23.54, longitude: -46.64 }),
]);

const result = await Gonexar.analyze(
  new AnalysisRequest(Operations.carRegulatoryAssessment(imovel)),
);

const car = result
  .resultOf(OperationNames.CAR_REGULATORY_ASSESSMENT)
  ?.interpret(Interpreters.CAR_REGULATORY_ASSESSMENT);
if (car === undefined) throw new Error("A resposta não traz a análise.");

for (const { resource, areaHa, percent } of car.matches) {
  console.log(`${resource.type}: ${areaHa} ha (${percent}% do imóvel)`);
}
```

## O que ainda não está no beta

- O monitoramento e os eventos de entrada e saída.

## Princípios

São os mesmos dos SDKs Android e Python:

- **Declarativo.** Você descreve a requisição. O SDK executa e devolve o resultado bruto, que você lê com um `Interpreter`.
- **Os nomes são os da API.** Operações e recursos são strings, com constantes de conveniência (`OperationNames`, `ResourceTypes`, `AreaClassifications`...). Um valor novo do catálogo pode ser usado antes de o SDK listá-lo.
- **Nada é decidido por você.** O SDK não repete chamadas nem guarda resultados.

## Desenvolvimento

```bash
npm ci
npm run lint
npm run typecheck
npm run coverage
npm run build
```

## Licença

O SDK é distribuído sob a [Apache License 2.0](https://github.com/Gonexar/gonexar-typescript-sdk/blob/master/LICENSE).
