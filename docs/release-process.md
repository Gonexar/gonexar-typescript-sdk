# Processo de release

Mesmo processo dos SDKs Android (`gonexar-android-sdk`) e Python (`gonexar-python-sdk`), da API (`geo-sentinel-api`), do gateway e do site. A única entrada manual é o nome da branch `release/X.Y.Z`. A versão do SDK (`version` em `package.json`), a tag `vX.Y.Z` e a GitHub Release saem dela.

## Fluxo

1. Feature e correção: PR para `developer`. Cada merge gera o pacote `X.Y.Z-dev.N` como artefato do workflow.
2. **Abrir a release:** criar `release/X.Y.Z` a partir de `developer` (botão de branch do GitHub ou `git push origin developer:refs/heads/release/X.Y.Z`).
   - O workflow **Release prepare** valida `X.Y.Z` (formato, sem tag, maior que a última `v*`) e grava a versão em `package.json`, `package-lock.json` e `src/internal/version.ts` com um commit `chore(release): versao X.Y.Z` na própria branch.
   - Se a `developer` já está em `X.Y.Z`, o workflow não grava nem valida nada; uma versão já lançada só é recusada no `version-check` do PR para `master`.
   - Nome inválido ou versão repetida: o workflow falha e nada é gravado. Apague a branch e crie outra com o nome certo.
   - Espere o workflow terminar antes de abrir o PR para `master`: o commit dele é feito com o `GITHUB_TOKEN`, que não dispara os checks do PR.
3. Correções da release: PR para `release/X.Y.Z` (os testes rodam nesses PRs). Atualize o `CHANGELOG.md` aqui, na seção da versão.
4. **PR `release/X.Y.Z` -> `master`.** O job `version-check` reprova o PR se a versão não for nova, não for maior que a última tag ou não bater com o nome da branch.
5. **Merge em `master`:** o workflow **Publish SDK** testa, gera o pacote, publica no npm (quando habilitado; veja [Publicação](PUBLISHING.md)), cria a tag `vX.Y.Z` no commit do merge e a GitHub Release com notas geradas, com o pacote anexado. Por fim, se o npm estiver habilitado, registra a versão na API, para aprovação no admin do site. Re-executar é seguro.
6. Back-merge: PR `release/X.Y.Z` -> `developer`.

Nunca edite a versão à mão: ela vem do nome da branch.

## Peças

- `scripts/ci/release.sh prepare|check|publish`: a mesma implementação dos outros repositórios.
- `.github/workflows/ci.yml`: lint, tipos e testes (Node.js 22.12, 24 e 26) nos PRs para `developer` e `release/**`; `version-check` nos PRs para `master`.
- `.github/workflows/release-prepare.yml`: push em `release/**`.
- `.github/workflows/publish.yml`: pacote, npm, tag, GitHub Release e registro no site.
- Para bloquear o merge de verdade, marque os checks como obrigatórios na proteção de `developer` e `master`.
