# Configuração

O SDK é configurado uma vez, com `Gonexar.initialize(config)`, quando a aplicação inicia.

```ts
import { Gonexar, GonexarConfig, HttpLogLevel } from "gonexar";

Gonexar.initialize(
  new GonexarConfig({
    apiKey: process.env.GONEXAR_API_KEY ?? "",
    timeoutMs: 15_000,
    httpLogLevel: HttpLogLevel.NONE,
  }),
);
```

## `GonexarConfig`

| Campo | Padrão | O que é |
|---|---|---|
| `apiKey` | obrigatório | A API key do Gonexar, enviada no header `X-API-KEY`. Uma chave em branco, com espaço ou com quebra de linha lança `RangeError`. |
| `timeoutMs` | `15000` | A espera máxima pela chamada inteira, em milissegundos inteiros: da conexão ao último byte da resposta. Quando estoura, a chamada falha como `NetworkError`. |
| `httpLogLevel` | `NONE` | O que é registrado: `NONE`, `BASIC`, `HEADERS` ou `BODY`. |
| `httpLogger` | `console.info` | A função que recebe cada linha de log. |

O endereço da API (`https://api.gonexar.com/v1/`) é fixo no SDK e não faz parte da configuração.

Leia a chave de uma variável de ambiente ou de um cofre de segredos, nunca do código-fonte. `console.log` e `JSON.stringify` da configuração não mostram a chave.

## O que `initialize` faz

- Não chama a API. Uma chave inválida só aparece como `InvalidApiKeyError` na primeira chamada.
- Chamar de novo troca a configuração das chamadas seguintes. As que já estão em andamento terminam com a anterior.

Antes do `initialize`, `Gonexar.analyze` e `Gonexar.config` falham com um `Error`. `Gonexar.isInitialized` diz se ele já foi chamado.

Chame `initialize` uma vez em cada processo. Workers (`cluster`, `worker_threads`) carregam a própria cópia do SDK e precisam da própria chamada.

## Logs

Para enviar os logs ao logger da sua aplicação:

```ts
Gonexar.initialize(
  new GonexarConfig({
    apiKey: process.env.GONEXAR_API_KEY ?? "",
    httpLogLevel: HttpLogLevel.BASIC,
    httpLogger: (linha) => console.error(`[gonexar] ${linha}`),
  }),
);
```

| Nível | O que registra |
|---|---|
| `NONE` | Nada. |
| `BASIC` | Endereço e status de cada chamada. |
| `HEADERS` | O mesmo, mais os headers. |
| `BODY` | O mesmo, mais as coordenadas enviadas e as respostas. |

O header `X-API-KEY` é sempre mascarado. Use `BODY` só para depurar.
