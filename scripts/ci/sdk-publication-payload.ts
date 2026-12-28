/**
 * Monta o payload da página do SDK no site (contrato gonexar-android-sdk-ux-payload v1.1).
 *
 * Junta quatro fontes, sem inventar valores:
 *   - src/request/operations.ts: a assinatura de cada análise de `Operations`;
 *   - package.json: a versão, o canal (0.x é BETA) e o Node.js mínimo;
 *   - .github/workflows/ci.yml: o Node.js mais novo testado;
 *   - publication/sdk-page.json (versionado): textos, traduções e links.
 *
 * Uso: node scripts/ci/sdk-publication-payload.ts OUT [INSTANTE]
 * INSTANTE é a hora do envio ao npm e só vem na release: sem ele, o payload é de um dry run.
 * Falha (exit 1) com todas as inconsistências de uma vez. Veja docs/PUBLISHING.md.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { OperationNames } from "../../src/request/names.ts";

const ROOT = new URL("../../", import.meta.url);

type Text = Record<string, string>;
export interface Page {
  payloadSchemaVersion: string;
  sdk: Record<string, unknown> & { id: string };
  api: unknown;
  capabilities: Record<
    string,
    {
      id: string;
      name: string;
      category: string;
      description: Text;
      parameters: Record<string, Text>;
      returns: Text;
    }
  >;
  localization: { messages: Record<string, Record<string, unknown>> };
  links: unknown;
}

interface Parameter {
  name: string;
  type: string;
  required: boolean;
}
interface Method {
  signature: string;
  returns: string;
  parameters: Parameter[];
}

/** Os construtores públicos de `Operations`, cada um uma análise que o SDK oferece. */
export function readAnalyses(source: string): Map<string, Method> {
  const file = ts.createSourceFile("operations.ts", source, ts.ScriptTarget.Latest, true);
  const interfaces = new Map(
    file.statements.filter(ts.isInterfaceDeclaration).map((node) => [node.name.text, node]),
  );
  const operations = file.statements
    .filter(ts.isClassDeclaration)
    .find((node) => node.name?.text === "Operations");
  if (!operations) throw new Error("operations.ts: no Operations class");

  return new Map(
    operations.members.filter(ts.isMethodDeclaration).map((method) => {
      const name = method.name.getText();
      const returns = method.type?.getText() ?? "void";
      const declared = method.parameters.map((p) => p.getText()).join(", ");
      // Um objeto de opções é documentado campo a campo.
      const parameters = method.parameters.flatMap((parameter) => {
        const options = interfaces.get(parameter.type?.getText() ?? "");
        return options
          ? options.members.filter(ts.isPropertySignature).map(readParameter)
          : [readParameter(parameter)];
      });
      return [name, { signature: `${name}(${declared}): ${returns}`, returns, parameters }];
    }),
  );
}

function readParameter(node: ts.PropertySignature | ts.ParameterDeclaration): Parameter {
  return {
    name: node.name.getText(),
    type: (node.type?.getText() ?? "unknown").replace(/ \| undefined$/, ""),
    required: node.questionToken === undefined,
  };
}

export function build(
  page: Page,
  analyses: Map<string, Method>,
  project: { version: string; minNode: string; maxTestedNode: string; commit: string },
  publishedAt: string | null = null,
) {
  const texts = page.capabilities;
  const errors: string[] = [];
  for (const method of Object.keys(texts)) {
    if (!analyses.has(method)) errors.push(`Operations.${method} does not exist`);
  }
  const capabilities = [...analyses].flatMap(([method, { signature, returns, parameters }]) => {
    const text = texts[method];
    if (!text) {
      errors.push(`no texts for Operations.${method}`);
      return [];
    }
    const described = Object.keys(text.parameters).sort().join(", ");
    const declared = parameters.map(({ name }) => name).sort();
    if (described !== declared.join(", ")) {
      errors.push(`${method} describes [${described}], not [${declared.join(", ")}]`);
    }
    if (!Object.hasOwn(OperationNames, text.name)) {
      errors.push(`${text.name} is not in OperationNames`);
    }
    return {
      id: text.id,
      name: text.name,
      description: text.description["en"],
      category: text.category,
      implementation: { class: "gonexar.Operations", method, signature },
      api: { operationId: text.name },
      parameters: parameters.map(({ name, type, required }) => ({
        name,
        type,
        nullable: type.split(" | ").includes("null"),
        required,
        hasDefault: !required,
        description: text.parameters[name]?.["en"] ?? null,
      })),
      returns: { type: returns, description: text.returns["en"] },
      localized: {
        description: text.description,
        parameters: text.parameters,
        returns: text.returns,
      },
    };
  });
  if (errors.length > 0) throw new AggregateError(errors, "publication/sdk-page.json");

  const { version, minNode, maxTestedNode, commit } = project;
  const released = publishedAt !== null;
  return {
    payloadSchemaVersion: page.payloadSchemaVersion,
    sdk: { ...page.sdk, version },
    api: page.api,
    compatibility: { node: { minVersion: minNode, maxTestedVersion: maxTestedNode } },
    publication: {
      artifactId: "gonexar",
      version,
      repository: released ? "NPM" : "LOCAL",
      dependency: `npm install gonexar@${version}`,
    },
    release: {
      version,
      channel: version.startsWith("0.") ? "BETA" : "STABLE",
      tag: released ? `v${version}` : null,
      commit,
      publishedAt,
      releaseUrl: released ? `https://www.npmjs.com/package/gonexar/v/${version}` : null,
    },
    capabilities,
    localization: page.localization,
    links: page.links,
  };
}

function read(path: string): string {
  return readFileSync(new URL(path, ROOT), "utf8");
}

export function readPage(): Page {
  return JSON.parse(read("publication/sdk-page.json")) as Page;
}

export function readProject() {
  const { version, engines } = JSON.parse(read("package.json")) as {
    version: string;
    engines: { node: string };
  };
  const matrix = /node-version: \[(.+)\]/.exec(read(".github/workflows/ci.yml"))?.[1] ?? "";
  const maxTestedNode = matrix.match(/[\d.]+/g)?.at(-1);
  if (!maxTestedNode) throw new Error("ci.yml: no node-version matrix");
  const commit =
    process.env["GITHUB_SHA"] ??
    execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  return { version, minNode: engines.node.replace(">=", ""), maxTestedNode, commit };
}

if (import.meta.main) {
  const [out, publishedAt] = process.argv.slice(2);
  if (!out) throw new Error("uso: sdk-publication-payload.ts OUT [INSTANTE]");
  try {
    const analyses = readAnalyses(read("src/request/operations.ts"));
    const payload = build(readPage(), analyses, readProject(), publishedAt);
    writeFileSync(out, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(
      `${out}: ${payload.sdk.id} ${payload.release.version} (${payload.release.channel})`,
    );
  } catch (error) {
    if (!(error instanceof AggregateError)) throw error;
    for (const message of error.errors) console.error(`::error::${error.message}: ${message}`);
    process.exitCode = 1;
  }
}
