import js from "@eslint/js";
import ts from "typescript-eslint";
export default ts.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "test-results/**",
      "playwright-report/**",
      ".release-tools/**",
      ".cache/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["scripts/*.mjs"],
    languageOptions: { globals: { fetch: "readonly", Request:"readonly", AbortSignal: "readonly" } },
  },
  ...ts.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_" },
      ],
    },
  },
);
