#!/usr/bin/env bash
# Instala o pacote em um projeto vazio e confere que ele carrega com import e com require, e que os
# tipos compilam sem nenhuma outra dependencia.
#
#   smoke-test.sh PACOTE.tgz VERSAO
set -euo pipefail

package="$(realpath "$1")"
version="$2"
tsc="$(dirname "$(realpath "$0")")/../../node_modules/.bin/tsc"
project="$(mktemp -d)"
trap 'rm -rf "$project"' EXIT
cd "$project"

echo '{ "private": true }' > package.json
npm install --silent --no-audit --no-fund "$package"
export VERSION="$version"
node --input-type=module -e '
  import { Gonexar, VERSION } from "gonexar";
  if (VERSION !== process.env.VERSION || Gonexar.isInitialized) throw new Error(VERSION);'
node --input-type=commonjs -e '
  const { VERSION } = require("gonexar");
  if (VERSION !== process.env.VERSION) throw new Error(VERSION);'

cat > check.mts <<'TS'
import { Gonexar, GonexarConfig, Interpreters, type AnalysisResult } from "gonexar";
Gonexar.initialize(new GonexarConfig({ apiKey: "key" }));
export const areas = (result: AnalysisResult): number[] =>
  result.results.flatMap((r) =>
    r.interpret(Interpreters.CAR_REGULATORY_ASSESSMENT).matches.map((m) => m.areaHa),
  );
TS
for module in "nodenext nodenext" "esnext bundler"; do
  read -r kind resolution <<< "$module"
  "$tsc" --noEmit --strict --target es2022 --lib es2022 \
    --module "$kind" --moduleResolution "$resolution" check.mts
done
echo "gonexar@$version: import, require e tipos ok"
