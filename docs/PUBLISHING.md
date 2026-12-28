# Publicação

| Origem | Versão | Destino |
|---|---|---|
| Pull request | `X.Y.Z-dev.N` | Só o artefato do workflow, para conferir o pacote |
| `developer` | `X.Y.Z-dev.N` | Só o artefato do workflow |
| `master` | `X.Y.Z` | GitHub Release e, quando habilitado, npm |

## Habilitar o npm

O job `npm` usa [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/): o npm aceita o token OIDC do GitHub Actions, sem nenhum secret guardado. Ele só roda quando a variável `NPM_ENABLED` existe. Sem ela, a GitHub Release sai normalmente, e os jobs `npm` e `site` são pulados.

### Primeira versão

O npm configura o publisher na página de um pacote que já existe. Por isso, a primeira versão sai à mão, depois do merge na `master`:

1. Baixe o `.tgz` da GitHub Release e rode `npm login` e `npm publish gonexar-X.Y.Z.tgz` com um usuário do npm que tenha 2FA. O pacote fica nesse usuário, mesmo que ele faça parte de uma organização.
2. No GitHub, crie a variável de repositório `NPM_ENABLED` com o valor `true` em **Settings > Secrets and variables > Actions > Variables**. Antes do passo 1, ela faria o job `npm` tentar publicar sem permissão e falhar.
3. Em **Actions > Publish SDK > Run workflow**, escolha a `master`, antes de qualquer outro merge nela. O job `npm` confere que o pacote publicado é igual ao gerado e não publica nada, então o Trusted Publisher ainda não é necessário. O job `site` registra a versão.

### Segunda versão

Cadastre o Trusted Publisher pouco antes do merge da release na `master`. O npm descarta uma configuração nova que não publicar nada em 2 dias; se isso acontecer, apague-a e crie outra.

No npm, em **gonexar > Settings > Trusted Publisher**, escolha GitHub Actions:

- Organization or user: `Gonexar`
- Repository: `gonexar-typescript-sdk`
- Workflow filename: `publish.yml`
- Environment name: `npm` (o GitHub cria esse environment sozinho, na primeira execução do job)
- Allowed actions: marque `npm publish`

Depois da primeira publicação por ele, a configuração não expira, e as versões seguintes saem só com o merge.

Uma versão publicada no npm nunca pode ser substituída. Se a `master` receber outro conteúdo com uma versão que já está no npm, o workflow falha antes de criar a tag: lance uma versão nova. O pacote é público mesmo com o repositório privado, e os links do README para a documentação só abrem para o público se o repositório for público.

## Página no site

Cada release na `master` também registra a versão na API do Gonexar, no job `site` do `publish.yml`, depois do npm e da GitHub Release. Sem o npm habilitado, esse job é pulado. A versão entra como pendente e só aparece no site depois que alguém a aprova no admin (`/admin/sdks`).

O script `scripts/ci/sdk-publication-payload.ts` monta o que é enviado:

| Dado | Fonte |
|---|---|
| Assinatura das análises | `src/request/operations.ts` |
| Versão, canal (`0.x` é `BETA`, o resto é `STABLE`) e Node.js mínimo | `package.json` |
| Node.js mais novo testado | A matriz de testes do `ci.yml` |
| Data de publicação | npm |
| Textos, traduções e links | `publication/sdk-page.json` |

Ao criar, renomear ou remover uma análise em `Operations`, ou um parâmetro dela, atualize `publication/sdk-page.json` no mesmo PR. A CI falha se os dois não baterem.

A autenticação usa o token OIDC do GitHub Actions, sem secret. A API em produção precisa autorizar este repositório em `sdk-publication.ci.sources`, no `geo-sentinel-api`; sem isso, ela responde 403. Se o envio falhar, o pacote já está publicado: corrija e re-execute só o job `site`.

## Versões

O SDK segue o [Semantic Versioning](https://semver.org/lang/pt-BR/). Enquanto for beta, a versão é `0.x`: uma `MINOR` pode mudar a API pública, e o CHANGELOG traz o que mudar.

A API pública é o que `src/index.ts` exporta. O `exports` do `package.json` impede importar qualquer outro módulo.
