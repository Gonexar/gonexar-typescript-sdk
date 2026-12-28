import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "reports/"] },
  js.configs.recommended,
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // Operations is a namespace of builders, as in the other Gonexar SDKs.
      "@typescript-eslint/no-extraneous-class": "off",
    },
  },
  {
    files: ["tests/**/*.ts"],
    rules: {
      // Tests read known positions and hand wrong types to the SDK on purpose.
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/no-unsafe-never": "off",
      "@typescript-eslint/no-misused-spread": "off",
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { console: "readonly", URL: "readonly" } },
  },
);
