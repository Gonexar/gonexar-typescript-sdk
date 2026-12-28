#!/usr/bin/env bash
# Processo de release padronizado (API, gateway, site, SDK Android e SDK Python): o nome da branch release/X.Y.Z e a
# unica entrada manual. A versao do projeto, a tag vX.Y.Z e a GitHub Release saem dela.
#
#   release.sh prepare  Push em release/X.Y.Z: valida X.Y.Z (nova, maior que a ultima tag) e grava
#                       essa versao no arquivo do projeto (sdk.version em gradle.properties,
#                       build.gradle.kts, package.json ou pyproject.toml),
#                       com um commit na propria branch. No-op se ja estiver gravada.
#   release.sh check    PR para master: a versao do arquivo precisa ser nova e maior que a ultima
#                       tag; vindo de release/X.Y.Z, precisa ser exatamente X.Y.Z.
#   release.sh publish  Push em master: cria a tag vX.Y.Z no commit do merge e a GitHub Release,
#                       com notas geradas desde a tag anterior. Idempotente em re-execucao.
#
# So le tags pelo remoto (git ls-remote), entao funciona com o checkout raso padrao.
set -euo pipefail

mode="${1:-}"
# Sem zeros a esquerda: o SemVer os proibe e o build normalizaria 01.2.3 para 1.2.3.
SEMVER='^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'

# O SDK Android guarda a versao em gradle.properties (sdk.version) e tem um build.gradle.kts raiz
# sem `version =`, por isso este caso vem primeiro.
if [ -f gradle.properties ] && grep -qE '^sdk\.version[[:space:]]*=' gradle.properties; then
  version_file=gradle.properties
  read_version() { sed -nE 's/^sdk\.version[[:space:]]*=[[:space:]]*([^[:space:]]+).*/\1/p' gradle.properties | head -n1; }
  write_version() { sed -i -E "0,/^sdk\.version[[:space:]]*=/s/^sdk\.version[[:space:]]*=.*/sdk.version=$1/" gradle.properties; }
elif [ -f build.gradle.kts ]; then
  version_file=build.gradle.kts
  read_version() { sed -nE 's/^version[[:space:]]*=[[:space:]]*"([^"]+)".*/\1/p' build.gradle.kts | head -n1; }
  write_version() { sed -i -E "0,/^version[[:space:]]*=/s/^version[[:space:]]*=[[:space:]]*\"[^\"]*\"/version = \"$1\"/" build.gradle.kts; }
elif [ -f package.json ]; then
  version_file=package.json
  read_version() { node -p 'require("./package.json").version'; }
  # Atualiza package.json e package-lock.json juntos, sem criar tag nem commit.
  write_version() { npm version "$1" --no-git-tag-version --allow-same-version >/dev/null; }
elif [ -f pyproject.toml ]; then
  version_file=pyproject.toml
  read_version() { sed -nE 's/^version[[:space:]]*=[[:space:]]*"([^"]+)".*/\1/p' pyproject.toml | head -n1; }
  write_version() { sed -i -E "0,/^version[[:space:]]*=/s/^version[[:space:]]*=[[:space:]]*\"[^\"]*\"/version = \"$1\"/" pyproject.toml; }
else
  echo "::error::nenhum arquivo de versao (gradle.properties com sdk.version, build.gradle.kts, package.json ou pyproject.toml)"
  exit 1
fi

# Commit apontado pela tag (resolve tag anotada para o commit), vazio se nao existe.
tag_commit() {
  local peeled
  peeled="$(git ls-remote origin "refs/tags/$1^{}" | cut -f1)"
  if [ -n "$peeled" ]; then echo "$peeled"; else git ls-remote origin "refs/tags/$1" | cut -f1; fi
}

# Falha na consulta interrompe o script (set -e); consulta sem tags e um resultado valido.
remote_tags="$(git ls-remote --tags --refs origin 'v*')"
latest="$(printf '%s\n' "$remote_tags" | sed -n 's#.*refs/tags/v##p' \
  | grep -E "$SEMVER" | sort -V | tail -n1 || true)"

newer_than_latest() {
  [ -z "$latest" ] || { [ "$latest" != "$1" ] && [ "$(printf '%s\n%s\n' "$latest" "$1" | sort -V | tail -n1)" = "$1" ]; }
}

# Versao nova: formato X.Y.Z, sem tag ainda e maior que a ultima release.
require_new_version() {
  local v="$1" where="$2"
  if ! [[ "$v" =~ $SEMVER ]]; then
    echo "::error::${where}: a versao deve ser X.Y.Z, encontrado: '${v}'"
    exit 1
  fi
  if [ -n "$(tag_commit "v$v")" ]; then
    echo "::error::${where}: a versao ${v} ja foi lancada (v${v}). Use uma versao nova."
    exit 1
  fi
  if ! newer_than_latest "$v"; then
    echo "::error::${where}: a versao ${v} nao e maior que a ultima release (v${latest})."
    exit 1
  fi
}

summary() { echo "$1" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"; }

case "$mode" in
  prepare)
    branch="${GITHUB_REF_NAME:?GITHUB_REF_NAME ausente}"
    case "$branch" in
      release/*) version="${branch#release/}" ;;
      *) echo "::error::prepare so roda em release/X.Y.Z (branch: ${branch})"; exit 1 ;;
    esac
    # Arquivo ja na versao da branch: no-op antes de validar, para um push posterior em uma release
    # ja lancada (tag existente) nao ficar vermelho. So valida quando vai gravar.
    current="$(read_version)"
    if [ "$current" = "$version" ]; then
      summary "${version_file} ja esta em ${version}; nada a fazer."
      exit 0
    fi
    require_new_version "$version" "branch ${branch}"
    write_version "$version"
    if [ "$(read_version)" != "$version" ]; then
      echo "::error file=${version_file}::nao consegui gravar a versao ${version}"
      exit 1
    fi
    git config user.name "github-actions[bot]"
    git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
    git commit -am "chore(release): versao ${version}"
    # Commits feitos com o GITHUB_TOKEN nao disparam outro workflow, entao nao ha laco.
    git push origin "HEAD:refs/heads/${branch}"
    summary "Versao ${current} -> ${version} gravada em ${version_file} na ${branch}."
    ;;
  check)
    version="$(read_version)"
    require_new_version "$version" "$version_file"
    head_ref="${GITHUB_HEAD_REF:-}"
    if [[ "$head_ref" == release/* ]] && [ "${head_ref#release/}" != "$version" ]; then
      echo "::error file=${version_file}::A branch ${head_ref} pede ${head_ref#release/}, mas ${version_file} esta em ${version}. Rode o workflow Release prepare na branch."
      exit 1
    fi
    summary "Versao ${version} ok (ultima release: ${latest:+v}${latest:-nenhuma}). Ao entrar em master, o CI cria v${version}."
    ;;
  publish)
    : "${GITHUB_SHA:?GITHUB_SHA ausente}"
    version="$(read_version)"
    if ! [[ "$version" =~ $SEMVER ]]; then
      echo "::error file=${version_file}::a versao deve ser X.Y.Z, encontrado: '${version}'"
      exit 1
    fi
    tag="v${version}"
    existing="$(tag_commit "$tag")"
    if [ -n "$existing" ] && [ "$existing" != "$GITHUB_SHA" ]; then
      echo "::error file=${version_file}::${tag} ja aponta para ${existing}, mas master recebeu ${GITHUB_SHA} com a mesma versao. Abra a proxima release/X.Y.Z."
      exit 1
    fi
    if gh release view "$tag" >/dev/null 2>&1; then
      summary "Release ${tag} ja existe; nada a fazer."
      exit 0
    fi
    # A tag e escrita antes da release: o push (sem --force) e recusado se outro processo ja criou a
    # tag em outro commit, e e um no-op se ela ja aponta para GITHUB_SHA. --verify-tag impede o gh de
    # criar a tag por conta propria em outro lugar.
    git push origin "${GITHUB_SHA}:refs/tags/${tag}"
    if [ "$(tag_commit "$tag")" != "$GITHUB_SHA" ]; then
      echo "::error::${tag} nao aponta para ${GITHUB_SHA} depois do push; release nao criada."
      exit 1
    fi
    # Re-execucao de uma versao antiga nao rouba o Latest de uma versao maior ja publicada.
    latest_flag="--latest"
    newer_than_latest "$version" || [ "$latest" = "$version" ] || latest_flag="--latest=false"
    if ! gh release create "$tag" --verify-tag --title "$tag" --generate-notes "$latest_flag"; then
      # Outra execucao pode ter criado a release entre a checagem e aqui: sucesso se ela existe
      # e a tag aponta para este commit; qualquer outro caso continua falhando.
      if gh release view "$tag" >/dev/null 2>&1 && [ "$(tag_commit "$tag")" = "$GITHUB_SHA" ]; then
        summary "Release ${tag} criada por outra execucao em ${GITHUB_SHA}."
        exit 0
      fi
      exit 1
    fi
    summary "Release ${tag} criada em ${GITHUB_SHA}."
    ;;
  *)
    echo "uso: $0 prepare|check|publish" >&2
    exit 2
    ;;
esac
