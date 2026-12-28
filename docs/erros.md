# Erros

Toda chamada à API que falha rejeita com um `GonexarError`. Quando a falha veio da API, `httpStatus` traz o status HTTP e `errorCode` traz o código dela (`KEY-004`, `BUS-102`, `PLAN_NOT_ACTIVE`, `INVALID_GEOMETRY`...), quando ela informa um.

| Erro | Quando | Repetir resolve? |
|---|---|---|
| `InvalidApiKeyError` | A API recusou a chave (`KEY-*`, HTTP 401, ou 403 com chave revogada). | Não. Corrija a chave. |
| `PlanRestrictionError` | O plano do dono da chave não permite a chamada (`BUS-*`, `PLAN_NOT_ACTIVE`, `*_LIMIT`). | Não, até o plano mudar. |
| `InvalidRequestError` | A requisição foi recusada como inválida (outras respostas 4xx). `fields` lista os campos apontados, quando a API informa. | Não. Corrija a requisição. |
| `RateLimitedError` | O limite de chamadas da API foi atingido (HTTP 429). Um 429 com código de plano, como `*_LIMIT`, é um `PlanRestrictionError`. `retryAfterSeconds` traz a espera pedida no header `Retry-After`, quando veio em segundos. | Sim, mais tarde. |
| `ServerError` | A API falhou (HTTP 5xx). | Sim, mais tarde. |
| `NetworkError` | Nenhuma resposta completa chegou: sem conexão, tempo esgotado ou falha de TLS. O erro original está em `cause`. | Sim. |
| `InterpretationError` | Uma resposta chegou, mas sem o formato esperado, ou o interpretador é de outra operação. | Não, sem uma correção na aplicação ou no SDK. |

Erros de programação não são `GonexarError`:

- `RangeError` vem de um valor inválido: API key em branco, coordenada fora do intervalo, anel com menos de três pontos diferentes, rota com menos de dois, distância fora da lista aceita, `AreaSelection` ou `SigefSelection` sem filtro, requisição vazia ou `clientRequestId` inválido.
- `TypeError` vem de uma geometria de outro tipo, de uma seleção que não indica um recurso, de um filtro que não existe ou de um filtro passado como texto solto em vez de lista. Em TypeScript, o compilador já aponta quase todos.
- `Error` vem do SDK sem `initialize`.

## Novas tentativas

O SDK não repete chamadas sozinho. Só `NetworkError`, `RateLimitedError` e `ServerError` valem uma nova tentativa:

```ts
import { setTimeout as esperar } from "node:timers/promises";
import {
  type AnalysisRequest,
  type AnalysisResult,
  Gonexar,
  NetworkError,
  RateLimitedError,
  ServerError,
} from "gonexar";

async function analisarComNovasTentativas(
  request: AnalysisRequest,
  tentativas = 3,
): Promise<AnalysisResult> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await Gonexar.analyze(request);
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

## Testar sem chamar a API

Nos testes automáticos, substitua `Gonexar.analyze`. Assim eles rodam sem chave, sem rede e sem consumir o contrato. Com o Vitest:

```ts
import { vi } from "vitest";
import { AnalysisResult, Gonexar, OperationResult } from "gonexar";

const embargo = {
  resource: "EMBARGOS_ICMBIO",
  numeroEmb: "000005",
  analysis: { relation: "INTERSECTING", areaHa: 12.5, percent: 16.3 },
};
const operacao = new OperationResult("CAR_REGULATORY_ASSESSMENT", { matches: [embargo] });
vi.spyOn(Gonexar, "analyze").mockResolvedValue(new AnalysisResult("req-1", null, [operacao]));
```

Ao falar com o suporte do Gonexar, informe o `requestId` do resultado. Se a chamada falhou, informe o horário, o `clientRequestId`, o `errorCode` e o `httpStatus`.
