// Runs inside `npm version` (the "version" script of package.json): the SDK sends its own version
// in the User-Agent, and reading package.json at runtime breaks when the application is bundled.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
writeFileSync(
  new URL("src/internal/version.ts", root),
  `/** Written by \`npm version\` from package.json. Do not edit. */\nexport const VERSION = "${version}";\n`,
);
